'use strict';

const crypto = require('node:crypto');

const opaqueIdPattern = /^[A-Za-z0-9_-]{16,128}$/;

class CheckoutIdempotencyError extends Error {
  constructor(message, status = 409) {
    super(message);
    this.name = 'CheckoutIdempotencyError';
    this.status = status;
  }
}

function digest(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function makeCheckoutIdempotencyClaim({ customerId, guestSessionId, key, payload }) {
  if (typeof key !== 'string' || !opaqueIdPattern.test(key)) {
    throw new CheckoutIdempotencyError('A valid checkout attempt key is required.', 400);
  }
  const scope = customerId != null
    ? `customer:${String(customerId)}`
    : typeof guestSessionId === 'string' && opaqueIdPattern.test(guestSessionId)
      ? `guest:${guestSessionId}`
      : null;
  if (!scope) throw new CheckoutIdempotencyError('A valid guest checkout session is required.', 400);
  return {
    scopeHash: digest(scope),
    keyHash: digest(key),
    payloadHash: digest(JSON.stringify(payload)),
    claimToken: crypto.randomUUID(),
  };
}

async function claimCheckout(connection, claim) {
  await connection.execute(
    'INSERT IGNORE INTO checkout_idempotency(scope_hash,key_hash,payload_hash,claim_token,order_id) VALUES(?,?,?,?,NULL)',
    [claim.scopeHash, claim.keyHash, claim.payloadHash, claim.claimToken],
  );
  const [rows] = await connection.execute(
    'SELECT payload_hash,claim_token,order_id FROM checkout_idempotency WHERE scope_hash=? AND key_hash=? FOR UPDATE',
    [claim.scopeHash, claim.keyHash],
  );
  const row = rows[0];
  if (!row) throw new CheckoutIdempotencyError('Could not reserve this checkout attempt. Please retry.', 503);
  if (row.payload_hash !== claim.payloadHash) {
    throw new CheckoutIdempotencyError('This checkout attempt key was already used with different order details. Start a new checkout attempt.');
  }
  if (row.order_id != null) {
    const orderId = Number(row.order_id);
    if (!Number.isSafeInteger(orderId) || orderId < 1) throw new CheckoutIdempotencyError('The saved checkout result is invalid. Contact support.', 503);
    return { kind: 'replay', orderId };
  }
  if (row.claim_token === claim.claimToken) return { kind: 'new' };
  // A committed incomplete claim is never treated as permission to create a
  // second order. Normal checkout writes and this claim share one transaction.
  throw new CheckoutIdempotencyError('This checkout attempt is still being finalized. Retry shortly.', 409);
}

async function completeCheckout(connection, claim, orderId) {
  const id = Number(orderId);
  if (!Number.isSafeInteger(id) || id < 1) throw new CheckoutIdempotencyError('The created order has no valid identifier.', 500);
  const [result] = await connection.execute(
    'UPDATE checkout_idempotency SET order_id=?,claim_token=NULL WHERE scope_hash=? AND key_hash=? AND payload_hash=? AND claim_token=? AND order_id IS NULL',
    [id, claim.scopeHash, claim.keyHash, claim.payloadHash, claim.claimToken],
  );
  if (Number(result?.affectedRows) === 1) return;

  // Some MySQL-compatible HTTP adapters can report an absent/zero affected-row
  // count for a successful UPDATE. Verify the durable state in this transaction
  // before deciding to roll back the order and its stock changes.
  const [rows] = await connection.execute(
    'SELECT payload_hash,claim_token,order_id FROM checkout_idempotency WHERE scope_hash=? AND key_hash=? FOR UPDATE',
    [claim.scopeHash, claim.keyHash],
  );
  const row = rows[0];
  if (row && row.payload_hash === claim.payloadHash && row.claim_token == null && Number(row.order_id) === id) return;
  throw new CheckoutIdempotencyError('Could not finalize the checkout attempt. The order was rolled back.', 500);
}

async function runIdempotentCheckout(connection, claim, createOrder, loadOrder) {
  const result = await claimCheckout(connection, claim);
  if (result.kind === 'replay') {
    const value = await loadOrder(result.orderId);
    if (value == null) throw new CheckoutIdempotencyError('The original order for this retry could not be found. No replacement order was created.', 409);
    return { replayed: true, value };
  }
  const created = await createOrder();
  await completeCheckout(connection, claim, created.orderId);
  return { replayed: false, value: created.value };
}

module.exports = {
  CheckoutIdempotencyError,
  makeCheckoutIdempotencyClaim,
  runIdempotentCheckout,
};

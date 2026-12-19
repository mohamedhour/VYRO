'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const {
  CheckoutIdempotencyError,
  makeCheckoutIdempotencyClaim,
  runIdempotentCheckout,
} = require('./checkout-idempotency.js');

class MockDatabase {
  constructor({ reportZeroAffectedRows = false, skipIdempotencyUpdate = false } = {}) {
    this.state = { claims: new Map(), stock: 5, orders: [], movements: [] };
    this.queue = Promise.resolve();
    this.reportZeroAffectedRows = reportZeroAffectedRows;
    this.skipIdempotencyUpdate = skipIdempotencyUpdate;
  }

  connection() {
    const database = this;
    let working;
    let release;
    return {
      async beginTransaction() {
        const previous = database.queue;
        database.queue = new Promise((resolve) => { release = resolve; });
        await previous;
        working = {
          claims: new Map([...database.state.claims].map(([key, value]) => [key, { ...value }])),
          stock: database.state.stock,
          orders: database.state.orders.map((value) => ({ ...value })),
          movements: database.state.movements.map((value) => ({ ...value })),
        };
      },
      async execute(sql, values) {
        const [scope, key, payloadHash, claimToken] = values;
        const composite = `${scope}:${key}`;
        if (sql.startsWith('INSERT IGNORE INTO checkout_idempotency')) {
          if (!working.claims.has(composite)) working.claims.set(composite, { payload_hash: payloadHash, claim_token: claimToken, order_id: null });
          return [{ affectedRows: working.claims.get(composite).claim_token === claimToken ? 1 : 0 }, []];
        }
        if (sql.startsWith('SELECT payload_hash,claim_token,order_id FROM checkout_idempotency')) {
          const row = working.claims.get(composite);
          return [row ? [{ ...row }] : [], []];
        }
        if (sql.startsWith('UPDATE checkout_idempotency SET order_id=')) {
          const [orderId, updateScope, updateKey, updatePayload, updateToken] = values;
          const row = working.claims.get(`${updateScope}:${updateKey}`);
          if (database.skipIdempotencyUpdate) return [{ affectedRows: 0 }, []];
          if (!row || row.payload_hash !== updatePayload || row.claim_token !== updateToken || row.order_id !== null) return [{ affectedRows: 0 }, []];
          row.order_id = orderId;
          row.claim_token = null;
          return [{ affectedRows: database.reportZeroAffectedRows ? 0 : 1 }, []];
        }
        throw new Error(`Unexpected mock SQL: ${sql}`);
      },
      recordOrder(quantity) {
        working.stock -= quantity;
        const order = { id: working.orders.length + 1, quantity };
        working.orders.push(order);
        working.movements.push({ orderId: order.id, quantity: -quantity });
        return order;
      },
      async commit() { database.state = working; release(); },
      async rollback() { release(); },
    };
  }
}

const key = 'test-checkout-key-0001';
const guestSessionId = 'test-guest-session-0001';
const payload = { fullName: 'Synthetic Guest', items: [{ productId: 'test-tee', size: 'M', quantity: 1 }] };

function claim(overrides = {}) {
  return makeCheckoutIdempotencyClaim({ guestSessionId, key, payload, ...overrides });
}

async function submit(database, idempotencyClaim, { failAfterStock = false } = {}) {
  const connection = database.connection();
  await connection.beginTransaction();
  try {
    const result = await runIdempotentCheckout(connection, idempotencyClaim, async () => {
      const order = connection.recordOrder(1);
      if (failAfterStock) throw new Error('simulated transaction failure');
      return { orderId: order.id, value: { orderId: order.id } };
    }, async (orderId) => ({ orderId }));
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  }
}

test('first checkout creates and associates one order', async () => {
  const db = new MockDatabase();
  const result = await submit(db, claim());
  assert.deepEqual(result, { replayed: false, value: { orderId: 1 } });
  assert.equal(db.state.orders.length, 1);
  assert.equal(db.state.stock, 4);
  assert.equal(db.state.movements.length, 1);
  assert.equal([...db.state.claims.values()][0].order_id, 1);
});

test('verifies the claim after a successful update when the adapter reports zero affected rows', async () => {
  const db = new MockDatabase({ reportZeroAffectedRows: true });
  const result = await submit(db, claim());
  assert.deepEqual(result, { replayed: false, value: { orderId: 1 } });
  assert.equal(db.state.orders.length, 1);
  assert.equal(db.state.stock, 4);
  assert.equal([...db.state.claims.values()][0].order_id, 1);
});

test('rolls back when the idempotency claim was not finalized', async () => {
  const db = new MockDatabase({ skipIdempotencyUpdate: true });
  await assert.rejects(
    submit(db, claim()),
    (error) => error instanceof CheckoutIdempotencyError && /order was rolled back/.test(error.message),
  );
  assert.equal(db.state.claims.size, 0);
  assert.equal(db.state.orders.length, 0);
  assert.equal(db.state.stock, 5);
  assert.equal(db.state.movements.length, 0);
});

test('same key and same payload returns the original order without another deduction', async () => {
  const db = new MockDatabase();
  const first = claim();
  await submit(db, first);
  const retry = await submit(db, claim());
  assert.deepEqual(retry, { replayed: true, value: { orderId: 1 } });
  assert.equal(db.state.orders.length, 1);
  assert.equal(db.state.stock, 4);
  assert.equal(db.state.movements.length, 1);
});

test('same key with a different payload is rejected', async () => {
  const db = new MockDatabase();
  await submit(db, claim());
  const changed = claim({ payload: { ...payload, fullName: 'Different Guest' } });
  await assert.rejects(submit(db, changed), (error) => error instanceof CheckoutIdempotencyError && error.status === 409);
  assert.equal(db.state.orders.length, 1);
  assert.equal(db.state.stock, 4);
});

test('concurrent duplicate submissions create one order and one stock movement', async () => {
  const db = new MockDatabase();
  const results = await Promise.all([submit(db, claim()), submit(db, claim())]);
  assert.equal(results.filter((result) => !result.replayed).length, 1);
  assert.equal(results.filter((result) => result.replayed).length, 1);
  assert.equal(db.state.orders.length, 1);
  assert.equal(db.state.stock, 4);
  assert.equal(db.state.movements.length, 1);
});

test('failed transaction rolls back the claim, order, movement, and stock so retry can succeed', async () => {
  const db = new MockDatabase();
  const firstClaim = claim();
  await assert.rejects(submit(db, firstClaim, { failAfterStock: true }), /simulated transaction failure/);
  assert.equal(db.state.claims.size, 0);
  assert.equal(db.state.orders.length, 0);
  assert.equal(db.state.stock, 5);
  assert.equal(db.state.movements.length, 0);
  const retry = await submit(db, claim());
  assert.deepEqual(retry, { replayed: false, value: { orderId: 1 } });
  assert.equal(db.state.stock, 4);
  assert.equal(db.state.orders.length, 1);
});

test('authenticated customer and guest scopes remain distinct', async () => {
  const guest = makeCheckoutIdempotencyClaim({ guestSessionId, key, payload });
  const customer = makeCheckoutIdempotencyClaim({ customerId: 'account-1234567890', key, payload });
  assert.notEqual(guest.scopeHash, customer.scopeHash);
  const db = new MockDatabase();
  await submit(db, guest);
  const connection = db.connection();
  await connection.beginTransaction();
  const result = await runIdempotentCheckout(connection, customer, async () => {
    const order = connection.recordOrder(1);
    return { orderId: order.id, value: { orderId: order.id } };
  }, async (orderId) => ({ orderId }));
  await connection.commit();
  assert.equal(result.replayed, false);
  assert.equal(db.state.orders.length, 2);
});

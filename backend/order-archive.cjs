'use strict'

class OrderArchiveError extends Error {
  constructor(message, status) {
    super(message)
    this.name = 'OrderArchiveError'
    this.status = status
  }
}

function parseOrderId(value) {
  const text = typeof value === 'string' ? value.trim() : ''
  if (!(typeof value === 'number' && Number.isSafeInteger(value) && value > 0)
    && !(text && /^[1-9]\d*$/.test(text) && Number.isSafeInteger(Number(text)))) {
    throw new OrderArchiveError('A valid order id is required.', 400)
  }
  return typeof value === 'number' ? value : Number(text)
}

async function withTransaction(pool, operation) {
  const connection = await pool.getConnection()
  try {
    await connection.beginTransaction()
    const result = await operation(connection)
    await connection.commit()
    return result
  } catch (error) {
    try { await connection.rollback() } catch { /* keep the original error */ }
    throw error
  } finally {
    connection.release()
  }
}

function archiveCancelledOrder(pool, rawId) {
  const id = parseOrderId(rawId)
  return withTransaction(pool, async (connection) => {
    const [rows] = await connection.execute(
      'SELECT id,status,archived_at FROM orders WHERE id=? FOR UPDATE',
      [id],
    )
    const order = rows[0]
    if (!order) throw new OrderArchiveError('Order not found.', 404)
    if (order.status !== 'cancelled') {
      throw new OrderArchiveError('Only cancelled orders can be archived.', 409)
    }
    if (order.archived_at) return { alreadyArchived: true, archivedAt: order.archived_at }

    await connection.execute(
      "UPDATE orders SET archived_at=CURRENT_TIMESTAMP WHERE id=? AND status='cancelled' AND archived_at IS NULL",
      [id],
    )
    const [updated] = await connection.execute('SELECT archived_at FROM orders WHERE id=?', [id])
    return { alreadyArchived: false, archivedAt: updated[0]?.archived_at ?? null }
  })
}

function restoreArchivedOrder(pool, rawId) {
  const id = parseOrderId(rawId)
  return withTransaction(pool, async (connection) => {
    const [rows] = await connection.execute(
      'SELECT id,status,archived_at FROM orders WHERE id=? FOR UPDATE',
      [id],
    )
    const order = rows[0]
    if (!order) throw new OrderArchiveError('Order not found.', 404)
    if (order.status !== 'cancelled') {
      throw new OrderArchiveError('Only cancelled orders can be restored from archive.', 409)
    }
    if (!order.archived_at) throw new OrderArchiveError('This order is not archived.', 409)

    await connection.execute(
      "UPDATE orders SET archived_at=NULL WHERE id=? AND status='cancelled' AND archived_at IS NOT NULL",
      [id],
    )
    return { restored: true }
  })
}

module.exports = { OrderArchiveError, archiveCancelledOrder, restoreArchivedOrder }

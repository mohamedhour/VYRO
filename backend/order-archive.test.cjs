'use strict'

const assert = require('node:assert/strict')
const test = require('node:test')
const { archiveCancelledOrder, OrderArchiveError, restoreArchivedOrder } = require('./order-archive.cjs')

function createPool(initialOrder) {
  const order = initialOrder ? { ...initialOrder } : null
  const statements = []
  const connection = {
    async beginTransaction() { statements.push('BEGIN') },
    async commit() { statements.push('COMMIT') },
    async rollback() { statements.push('ROLLBACK') },
    release() { statements.push('RELEASE') },
    async execute(sql) {
      statements.push(sql)
      if (sql.startsWith('SELECT id,status,archived_at')) return [[order], []]
      if (sql.startsWith('UPDATE orders SET archived_at=CURRENT_TIMESTAMP')) {
        if (order && order.status === 'cancelled' && !order.archived_at) order.archived_at = '2026-12-17 12:00:00'
        return [{ affectedRows: 1 }, []]
      }
      if (sql === 'SELECT archived_at FROM orders WHERE id=?') return [[{ archived_at: order?.archived_at }], []]
      if (sql.startsWith('UPDATE orders SET archived_at=NULL')) {
        if (order && order.status === 'cancelled' && order.archived_at) order.archived_at = null
        return [{ affectedRows: 1 }, []]
      }
      throw new Error(`Unexpected SQL in archive test: ${sql}`)
    },
  }
  return { pool: { getConnection: async () => connection }, statements, order }
}

test('archives a cancelled order without touching inventory or order items', async () => {
  const fixture = createPool({ id: 12, status: 'cancelled', archived_at: null })
  const result = await archiveCancelledOrder(fixture.pool, 12)
  assert.equal(result.alreadyArchived, false)
  assert.equal(result.archivedAt, '2026-12-17 12:00:00')
  assert.equal(fixture.order.status, 'cancelled')
  assert.ok(fixture.statements.some((sql) => sql.startsWith('UPDATE orders SET archived_at=')))
  assert.ok(fixture.statements.every((sql) => !/products|inventory_movements|order_items/i.test(sql)))
  assert.ok(fixture.statements.includes('COMMIT'))
})

test('rejects archiving an order that is not cancelled and rolls back', async () => {
  const fixture = createPool({ id: 13, status: 'pending', archived_at: null })
  await assert.rejects(archiveCancelledOrder(fixture.pool, 13), (error) => error instanceof OrderArchiveError && error.status === 409)
  assert.ok(fixture.statements.includes('ROLLBACK'))
  assert.equal(fixture.order.archived_at, null)
})

test('archiving the same cancelled order again is idempotent', async () => {
  const fixture = createPool({ id: 16, status: 'cancelled', archived_at: '2026-12-17 12:00:00' })
  const result = await archiveCancelledOrder(fixture.pool, 16)
  assert.equal(result.alreadyArchived, true)
  assert.equal(fixture.statements.filter((sql) => sql.startsWith('UPDATE orders')).length, 0)
  assert.ok(fixture.statements.includes('COMMIT'))
})

test('restores an archived cancelled order without changing its status or stock', async () => {
  const fixture = createPool({ id: 14, status: 'cancelled', archived_at: '2026-12-16 12:00:00' })
  const result = await restoreArchivedOrder(fixture.pool, 14)
  assert.equal(result.restored, true)
  assert.equal(fixture.order.archived_at, null)
  assert.equal(fixture.order.status, 'cancelled')
  assert.ok(fixture.statements.every((sql) => !/products|inventory_movements|order_items/i.test(sql)))
  assert.ok(fixture.statements.includes('COMMIT'))
})

test('rejects restoring an order that is not archived', async () => {
  const fixture = createPool({ id: 15, status: 'cancelled', archived_at: null })
  await assert.rejects(restoreArchivedOrder(fixture.pool, 15), (error) => error instanceof OrderArchiveError && error.status === 409)
  assert.ok(fixture.statements.includes('ROLLBACK'))
})

test('rejects malformed order IDs before opening a transaction', async () => {
  const fixture = createPool({ id: 17, status: 'cancelled', archived_at: null })
  assert.throws(() => archiveCancelledOrder(fixture.pool, '1e2'), (error) => error instanceof OrderArchiveError && error.status === 400)
  assert.throws(() => restoreArchivedOrder(fixture.pool, -1), (error) => error instanceof OrderArchiveError && error.status === 400)
  assert.equal(fixture.statements.length, 0)
})

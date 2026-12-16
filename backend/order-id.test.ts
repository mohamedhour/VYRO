import assert from 'node:assert/strict'
import test from 'node:test'
import { resolveOrderIdByNumber } from './order-id'

test('resolves a newly inserted order from its unique public order number', async () => {
  const calls: Array<{ sql: string; values: unknown[] }> = []
  const connection = {
    async execute(sql: string, values: unknown[]) {
      calls.push({ sql, values })
      return [[{ id: '42' }], []] as [Array<{ id: number | string }>, unknown]
    },
  }
  assert.equal(await resolveOrderIdByNumber(connection, 'VYRO-TEST-42'), 42)
  assert.deepEqual(calls, [{ sql: 'SELECT id FROM orders WHERE order_number=? LIMIT 1', values: ['VYRO-TEST-42'] }])
})

test('rejects missing or invalid IDs so the active transaction can roll back', async () => {
  const connection = { async execute() { return [[], []] as [Array<{ id: number | string }>, unknown] } }
  await assert.rejects(resolveOrderIdByNumber(connection, 'VYRO-TEST-MISSING'), /Could not resolve/)
})

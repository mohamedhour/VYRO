type OrderLookupConnection = {
  execute: (sql: string, values: unknown[]) => Promise<[Array<{ id: number | string }>, unknown]>;
}

/** Resolve an inserted order by its unique public number instead of relying
 * on insertId metadata, which may be absent from a database adapter result.
 */
export async function resolveOrderIdByNumber(connection: OrderLookupConnection, orderNumber: string): Promise<number> {
  const [rows] = await connection.execute(
    'SELECT id FROM orders WHERE order_number=? LIMIT 1',
    [orderNumber],
  )
  const orderId = Number(rows[0]?.id)
  if (!Number.isSafeInteger(orderId) || orderId < 1) {
    throw new Error('Could not resolve the newly created order identifier.')
  }
  return orderId
}

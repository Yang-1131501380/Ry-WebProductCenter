import type { RowDataPacket } from 'mysql2/promise'
import { pool } from './store.ts'

// A stopped workbench is mandatory during reset: open rooms hold old Yjs state.
export async function lockContentRuntime() {
  const db = await pool.getConnection()
  try {
    const [[row]] = await db.query<RowDataPacket[]>(
      "SELECT GET_LOCK(CONCAT('ry:content:',LEFT(SHA2(DATABASE(),256),40)),0) acquired",
    )
    if (Number(row.acquired) !== 1) throw Error('协同服务或重置任务正在运行，请先停止后再操作')
    return () => db.destroy()
  } catch (error) {
    db.destroy()
    throw error
  }
}

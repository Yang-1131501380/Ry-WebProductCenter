import { pool } from './store.ts'
import type { RowDataPacket } from 'mysql2/promise'

export async function migrateTree() {
  await pool.query(`CREATE TABLE IF NOT EXISTS collab_manual_product_lines (
    manual_id CHAR(36) PRIMARY KEY, product_line VARCHAR(128) NOT NULL,
    FOREIGN KEY (manual_id) REFERENCES collab_manuals(manual_id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`)
  const [columns] = await pool.query<RowDataPacket[]>(
    "SHOW COLUMNS FROM collab_chapters LIKE 'parent_id'",
  )
  if (!columns.length)
    await pool.query(`ALTER TABLE collab_chapters ADD parent_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
    ADD INDEX tree_siblings(manual_id,parent_id,position),
    ADD FOREIGN KEY(parent_id) REFERENCES collab_chapters(chapter_id)`)
  await pool.query(`CREATE TABLE IF NOT EXISTS collab_deleted_chapters (
    chapter_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY
  ) ENGINE=InnoDB`)
}

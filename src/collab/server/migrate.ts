import { migrateProducts } from './products.ts'
import { migrateImport } from '../import/schema.ts'
import { migrateDownloadSchema } from '../import/download-chapters.ts'
import { migratePublication } from '../publish/snapshot.ts'
import { migrateHistory } from './history.ts'
import { migrateGeneration } from './migrate-generation.ts'
import { migrateBatches } from '../resources/batch.ts'
import { migrateResources } from '../resources/storage.ts'
import { migrateTree } from './tree-migration.ts'
import { migrateAuth } from './auth.ts'
import { pool } from './store.ts'

export async function ensureSchema() {
  // Idempotent bootstrap: fixed identities; never reseed an edited or moved chapter.
  const lock = await pool.getConnection()
  try {
    // Named locks survive the implicit commits of DDL; scope one lock to one schema.
    const [result] = await lock.query<import('mysql2/promise').RowDataPacket[]>(
      "SELECT GET_LOCK(CONCAT('ry:migrate:',LEFT(SHA2(DATABASE(),256),40)),60) AS acquired",
    )
    if (Number(result[0]?.acquired) !== 1) throw Error('未取得迁移锁，请确认没有其他初始化任务')
    await migratePublication()
    await migrateResources()
    await migrateBatches()
    await pool.query(`CREATE TABLE IF NOT EXISTS collab_manuals (
      manual_id CHAR(36) PRIMARY KEY, language VARCHAR(32) NOT NULL, title VARCHAR(255) NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`)
    await pool.query(`CREATE TABLE IF NOT EXISTS collab_chapters (
      chapter_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY, manual_id CHAR(36) NOT NULL,
      title VARCHAR(255) NOT NULL, position INT NOT NULL, body LONGBLOB NOT NULL,
      FOREIGN KEY (manual_id) REFERENCES collab_manuals(manual_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`)
    const [digest] = await pool.query<import('mysql2/promise').RowDataPacket[]>(
      "SHOW COLUMNS FROM collab_chapters LIKE 'publish_digest'",
    )
    if (!digest.length)
      await pool.query(
        `ALTER TABLE collab_chapters ADD publish_digest CHAR(64) CHARACTER SET ascii GENERATED ALWAYS AS (SHA2(body,256)) STORED`,
      )
    await migrateGeneration()
    await migrateTree()
    await migrateAuth()
    await migrateHistory()
    await migrateImport(pool)
    await migrateProducts(pool)
    await migrateDownloadSchema(pool)
  } finally {
    lock.destroy()
  }
}

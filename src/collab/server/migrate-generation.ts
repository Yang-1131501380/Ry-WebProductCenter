import { pool } from './store.ts'

export async function migrateGeneration() {
  try {
    await pool.query(
      'ALTER TABLE collab_chapters ADD COLUMN generation INT UNSIGNED NOT NULL DEFAULT 1',
    )
  } catch (error) {
    if ((error as { code?: string }).code !== 'ER_DUP_FIELDNAME') throw error
  }
}

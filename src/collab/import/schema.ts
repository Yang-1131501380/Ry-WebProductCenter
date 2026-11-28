export async function migrateImport(pool, { legacyPaths = false } = {}) {
  await pool.query(`CREATE TABLE IF NOT EXISTS collab_manual_sources (
    manual_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
    locale VARCHAR(32) NOT NULL, source_id VARCHAR(120) NOT NULL,
    directory VARCHAR(500) COLLATE utf8mb4_bin NOT NULL,
    UNIQUE KEY source_identity (locale,source_id), UNIQUE KEY manual_directory (directory)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`)
  await pool.query(`CREATE TABLE IF NOT EXISTS collab_chapter_sources (
    chapter_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
    manual_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    source_id VARCHAR(120) NOT NULL, slug VARCHAR(180) COLLATE utf8mb4_bin NOT NULL,
    UNIQUE KEY source_identity (manual_id,source_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`)
  if (legacyPaths) await pool.query(`CREATE TABLE IF NOT EXISTS collab_legacy_chapter_paths (
    pathname VARBINARY(1024) PRIMARY KEY, chapter_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL
  ) ENGINE=InnoDB`)
  await pool.query(`CREATE TABLE IF NOT EXISTS collab_manual_counterparts (
    manual_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
    counterpart_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL
  ) ENGINE=InnoDB`)
  await pool.query(`CREATE TABLE IF NOT EXISTS collab_legacy_spreadsheets (
    href VARBINARY(1024) PRIMARY KEY, filename VARCHAR(255) NOT NULL,
    bytes BIGINT UNSIGNED NOT NULL, sha256 CHAR(64) CHARACTER SET ascii NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`)
}

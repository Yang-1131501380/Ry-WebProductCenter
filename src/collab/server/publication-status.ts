import type { RowDataPacket } from 'mysql2/promise'
import { publicationTarget, readRelease } from '../publish/links.mjs'
import { capture, type Manifest } from '../publish/snapshot.ts'
import { pool } from './store.ts'

// MariaDB JSON can reorder object keys, so compare fields rather than serialized objects.
function changed<T extends Record<string, unknown>>(
  saved: T[],
  live: T[],
  key: keyof T,
) {
  const previous = new Map(saved.map((row) => [row[key], row]))
  const ids = new Set<T[keyof T]>()
  for (const row of live) {
    const old = previous.get(row[key])
    if (!old || Object.keys(row).some((k) => old[k] !== row[k]))
      ids.add(row[key])
    previous.delete(row[key])
  }
  for (const id of previous.keys()) ids.add(id)
  return ids
}
export function compare(
  saved: Manifest | null,
  live: Manifest,
  refs: Map<string, string[]>,
) {
  const manuals = changed(saved?.manuals ?? [], live.manuals, 'manual_id')
  const chapters = changed(saved?.chapters ?? [], live.chapters, 'chapter_id')
  const resources = changed(
    saved?.resources ?? [],
    live.resources,
    'resource_id',
  )
  const base = !!saved && saved.assetBase !== live.assetBase
  const pending = live.chapters
    .filter(
      (c) =>
        chapters.has(c.chapter_id) ||
        manuals.has(c.manual_id) ||
        refs.get(c.chapter_id)?.some((id) => base || resources.has(id)),
    )
    .map((c) => c.chapter_id)
  return {
    pending,
    count: manuals.size + chapters.size + resources.size + Number(base),
  }
}
const refs = new Map<string, string[]>()
async function readStatus() {
  const db = await pool.getConnection()
  try {
    const id = (await readRelease(publicationTarget()))?.id
    let saved: Manifest | null = null
    if (id) {
      const [[row]] = await db.execute<RowDataPacket[]>(
        `SELECT manifest FROM collab_publish_runs JOIN collab_publish_snapshots USING(fingerprint) WHERE run_id=?`,
        [id],
      )
      if (row) saved =
        typeof row.manifest === 'string'
          ? JSON.parse(row.manifest)
          : row.manifest
    }
    const { manifest, chapterRefs } = await capture(db, false, refs)
    const active = new Set(manifest.chapters.map((c) => c.digest))
    for (const digest of refs.keys())
      if (!active.has(digest)) refs.delete(digest)
    const fields =
      'run_id,trigger_kind,started_at,finished_at,status,stage,error_text'
    const [runs] = await db.query<RowDataPacket[]>(
      `SELECT ${fields} FROM collab_publish_runs ORDER BY started_at DESC,run_id DESC LIMIT 12`,
    )
    const [[nightly]] = await db.query<RowDataPacket[]>(
      `SELECT ${fields} FROM collab_publish_runs WHERE trigger_kind='nightly' ORDER BY started_at DESC,run_id DESC LIMIT 1`,
    )
    return {
      ...compare(saved, manifest, chapterRefs),
      chapters: manifest.chapters.map((c) => c.chapter_id),
      runs,
      nightly: nightly ?? null,
      checkedAt: new Date(),
    }
  } finally {
    db.release()
  }
}
// Share one in-flight read among editors; never retain a rejected request.
let request: ReturnType<typeof readStatus> | undefined
let expires = 0
export function publicationStatus() {
  if (!request || Date.now() >= expires) {
    expires = Infinity
    request = readStatus().then(
      (value) => {
        expires = Date.now() + 3000
        return value
      },
      (error) => {
        request = undefined
        throw error
      },
    )
  }
  return request
}

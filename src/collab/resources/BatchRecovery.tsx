import { useState } from 'react'
import type { BatchChapter, BatchResult } from './model'

type Progress = {
  batchId: string
  scope: BatchChapter[]
  replacement: string
  results: BatchResult[]
}
export function BatchRecovery({ onUnauthorized }: { onUnauthorized: () => void }) {
  const [id, setId] = useState(''),
    [progress, show] = useState<Progress | null>(null)
  const [busy, wait] = useState(false),
    [error, say] = useState('')
  async function request(retry: boolean) {
    wait(true)
    say('')
    try {
      const response = await fetch('/batches/' + encodeURIComponent(id.trim()), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ retry }),
      })
      if (response.status === 401) onUnauthorized()
      if (!response.ok)
        throw Error(
          response.status === 404 ? '批次不存在或尚未确认' : '批次服务不可用',
        )
      show(await response.json())
    } catch (e) {
      say(e instanceof Error ? e.message : '无法读取批次')
    } finally {
      wait(false)
    }
  }
  return (
    <details>
      <summary>按编号续办批量替换</summary>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void request(false)
        }}
      >
        <label>
          批次编号{' '}
          <input
            required
            list="recent-resource-batch"
            disabled={busy}
            value={id}
            onChange={(e) => {
              setId(e.target.value)
              show(null)
              say('')
            }}
          />
        </label>
        <datalist id="recent-resource-batch">
          <option value={localStorage.getItem('collab.lastBatchId') || ''} />
        </datalist>
        <button disabled={busy}>查询批次</button>
      </form>
      {progress && (
        <section>
          <p>
            {progress.batchId} · 替换为 {progress.replacement}
          </p>
          <ul>
            {progress.scope.map((c, i) => (
              <li key={c.chapterId}>
                {c.language} · {c.manual} / {c.title} · {c.refs.length} 处：
                {progress.results[i].done
                  ? '已完成'
                  : progress.results[i].reason}
              </li>
            ))}
          </ul>
          <button
            disabled={busy || progress.results.every((r) => r.done)}
            onClick={() => void request(true)}
          >
            续办未完成章节
          </button>
        </section>
      )}
      <output aria-live="polite">{busy ? '正在处理…' : error}</output>
    </details>
  )
}

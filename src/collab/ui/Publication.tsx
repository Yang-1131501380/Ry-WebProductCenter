import { useCallback, useEffect, useRef, useState } from 'react'
import './publication.css'

const stages = {
  freeze: '冻结快照',
  preflight: '发布前检查',
  build: '构建',
  verify: '产物校验',
  switch: '切换版本',
}
const results = {
  running: '运行中',
  published: '已公开发布',
  failed: '失败',
  skipped: '无变更，已跳过',
}
type Run = {
  run_id: string
  trigger_kind: string
  started_at: string
  finished_at: string | null
  status: keyof typeof results
  stage: keyof typeof stages
  error_text: string | null
}
type Status = {
  count: number
  pending: string[]
  chapters: string[]
  nightly: Run | null
  runs: Run[]
  checkedAt: string
}
const time = (stamp: string) => new Date(stamp).toLocaleString()
const label = (r: Run) =>
  `${r.trigger_kind === 'nightly' ? '夜间计划' : '按需运行'} · ${results[r.status]}`
function Details({ run }: { run: Run }) {
  const reached = Object.keys(stages).indexOf(run.stage)
  return (
    <>
      <ol>
        {Object.entries(stages).map(([key, text], i) => (
          <li key={key}>
            {text}：
            {i < reached
              ? '完成'
              : i > reached
                ? '未执行'
                : run.status === 'published'
                  ? '完成'
                  : results[run.status]}
          </li>
        ))}
      </ol>
      {run.finished_at && <small>结束：{time(run.finished_at)}</small>}
      {run.error_text && <pre>{run.error_text}</pre>}
    </>
  )
}
export function usePublication(enabled: boolean, id: string, sync: string) {
  const active = useRef<AbortController | null>(null)
  const [data, setData] = useState<Status | null>(null),
    [error, setError] = useState(false)
  const refresh = useCallback(async () => {
    if (!enabled || document.hidden || active.current) return
    const ctl = new AbortController()
    active.current = ctl
    try {
      const r = await fetch('/api/publication-status', { signal: ctl.signal })
      if (!r.ok) throw Error()
      setData(await r.json())
      setError(false)
    } catch {
      if (!ctl.signal.aborted) setError(true)
    } finally {
      if (active.current === ctl) active.current = null
    }
  }, [enabled])
  useEffect(() => {
    void refresh()
    const timer = setInterval(refresh, 60000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
      active.current?.abort()
      active.current = null
    }
  }, [refresh])
  useEffect(() => {
    if (sync === 'Saved') {
      const timer = setTimeout(refresh, 3500)
      return () => clearTimeout(timer)
    }
  }, [id, sync, refresh])
  return { data, error, refresh }
}

export function Publication({ id, data, error, refresh }: ReturnType<typeof usePublication> & { id: string }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const open = () => {
    dialog.current?.showModal()
    void refresh()
  }
  const chapterState =
    error || !data?.chapters.includes(id)
      ? '发布状态未知'
      : data.pending.includes(id)
        ? '有未发布改动'
        : '已公开发布'
  return (
    <>
      <button onClick={open} title="查看发布历史；发布状态仅比较数据库与公开版本">
        {id ? chapterState : '发布状态'}{data?.nightly?.status === 'failed' ? ' · 夜间发布失败' : ''}
      </button>
      <dialog
        ref={dialog}
        className="publication-drawer"
        aria-labelledby="publication-heading"
      >
        <button
          className="publication-close"
          onClick={() => dialog.current?.close()}
        >
          关闭
        </button>
        <h2 id="publication-heading">发布状态</h2>
        {error && (
          <p role="alert">状态读取失败。{data ? '以下为上次读取结果。' : ''}</p>
        )}
        {data ? (
          <>
            <small>更新于 {time(data.checkedAt)}</small>
            <h3>待发布变更：{data.count}</h3>
            <p>按手册、章节、引用资源和资源地址配置计数，包含已删除项。</p>
            <h3>最近夜间计划</h3>
            {data.nightly ? (
              <>
                <p>
                  {time(data.nightly.started_at)} ·{' '}
                  {results[data.nightly.status]}
                </p>
                {data.nightly.error_text && (
                  <pre>{data.nightly.error_text}</pre>
                )}
              </>
            ) : (
              <p>暂无夜间运行记录</p>
            )}
            <h3>最近运行</h3>
            {data.runs.length ? (
              data.runs.map((r, i) => (
                <details key={r.run_id} open={i === 0}>
                  <summary>
                    {time(r.started_at)} · {label(r)}
                  </summary>
                  <Details run={r} />
                </details>
              ))
            ) : (
              <p>暂无发布记录</p>
            )}
          </>
        ) : (
          !error && <p>正在读取…</p>
        )}
      </dialog>
    </>
  )
}

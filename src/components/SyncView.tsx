import { useRef, useState } from 'react'
import { Download, GitBranch, Upload } from 'lucide-react'
import type { Store } from '../store'
import { toKey } from '../lib/date'

function WeightSetting({ label, value, onSave }: { label: string; value: number; onSave: (value: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null)
  return (
    <label className="block">
      <span className="label">{label}</span>
      <input
        className="input num"
        inputMode="decimal"
        value={draft ?? String(value)}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => {
          if (draft?.trim()) {
            const next = Number(draft)
            if (Number.isFinite(next)) onSave(next)
          }
          setDraft(null)
        }}
      />
    </label>
  )
}

export default function SyncView({ store }: { store: Store }) {
  const { data, gh, token, setGh, setToken, setConfig, connectAndInit, replaceData, hasToken, sync, syncMsg } = store
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `workbench-backup-${toKey(new Date())}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  const importJson = async (f: File) => {
    try {
      const raw = JSON.parse(await f.text())
      if (!raw || typeof raw !== 'object' || !raw.logs) throw new Error('缺少 logs 字段')
      if (!window.confirm('从该文件恢复会覆盖当前本地数据，确定继续？建议先导出一份备份。')) return
      replaceData(raw)
      setMsg('已从 JSON 恢复。')
    } catch (e) {
      setMsg(`恢复失败：${e instanceof Error ? e.message : String(e)}`)
    }
  }

  const test = async () => {
    setBusy(true)
    setMsg(await connectAndInit())
    setBusy(false)
  }

  return (
    <div className="grid grid-cols-1 gap-3 md:gap-4 xl:grid-cols-2">
      <section className="card space-y-3 p-4 md:p-5">
        <h2 className="flex items-center gap-2 text-sm font-bold">
          <GitBranch size={16} /> GitHub 同步
        </h2>
        <p className="text-xs leading-relaxed text-sub">
          未填写 Token 时，所有数据只保存在本设备的 localStorage，核心功能照常可用。Token 仅保存在本设备，不会写入源码或仓库。
        </p>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div>
            <label className="label">Owner（用户名）</label>
            <input className="input" value={gh.owner} onChange={(e) => setGh({ ...gh, owner: e.target.value.trim() })} />
          </div>
          <div>
            <label className="label">Repo（私有仓库名）</label>
            <input className="input" value={gh.repo} onChange={(e) => setGh({ ...gh, repo: e.target.value.trim() })} />
          </div>
          <div>
            <label className="label">Branch</label>
            <input className="input" value={gh.branch} onChange={(e) => setGh({ ...gh, branch: e.target.value.trim() })} />
          </div>
          <div>
            <label className="label">File Path</label>
            <input className="input" value={gh.path} onChange={(e) => setGh({ ...gh, path: e.target.value.trim() })} />
          </div>
        </div>
        <div>
          <label className="label">Fine-grained PAT Token（仅需该仓库 Contents 读写权限）</label>
          <input
            className="input"
            type="password"
            autoComplete="off"
            placeholder="github_pat_..."
            value={token}
            onChange={(e) => setToken(e.target.value.trim())}
          />
        </div>
        <button className="btn btn-primary w-full md:w-auto" onClick={test} disabled={busy || !token}>
          {busy ? '连接中...' : '测试连接并初始化仓库'}
        </button>
        {msg && <p className="rounded-lg bg-divider px-3 py-2 text-xs text-ink">{msg}</p>}
        {syncMsg && <p className={`rounded-lg px-3 py-2 text-xs ${sync === 'error' ? 'bg-badbg text-red-700' : 'bg-divider text-sub'}`}>{syncMsg}</p>}
        {!hasToken && <p className="text-xs text-sub">当前为本地模式；填写完整的同步配置后可连接 GitHub。</p>}
      </section>

      <section className="card space-y-3 p-4 md:p-5">
        <h2 className="text-sm font-bold">周期与目标配置</h2>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <WeightSetting label="初始体重 (kg)" value={data.config.startWeight} onSave={(startWeight) => setConfig({ startWeight })} />
          <WeightSetting label="目标体重 (kg)" value={data.config.targetWeight} onSave={(targetWeight) => setConfig({ targetWeight })} />
          <div>
            <label className="label">护肤 3 日循环起始日（该日为 D1）</label>
            <input
              className="input num"
              type="date"
              value={data.config.skincareCycleStart}
              onChange={(e) => e.target.value && setConfig({ skincareCycleStart: e.target.value })}
            />
          </div>
          <div>
            <label className="label">力量训练隔日循环起始日（该日训练）</label>
            <input
              className="input num"
              type="date"
              value={data.config.workoutCycleStart}
              onChange={(e) => e.target.value && setConfig({ workoutCycleStart: e.target.value })}
            />
          </div>
        </div>

        <h2 className="pt-2 text-sm font-bold">数据安全兜底</h2>
        <div className="flex flex-wrap gap-2">
          <button className="btn" onClick={exportJson}>
            <Download size={14} /> 导出本地 JSON 备份
          </button>
          <button className="btn" onClick={() => fileRef.current?.click()}>
            <Upload size={14} /> 从 JSON 恢复
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) void importJson(f)
              e.target.value = ''
            }}
          />
        </div>
      </section>
    </div>
  )
}

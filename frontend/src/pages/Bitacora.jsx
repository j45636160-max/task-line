import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { panel, ScopeSelectors, shell, useWorkspaceScope } from './projectWorkspace/shared'

export default function Bitacora() {
  const navigate = useNavigate()
  const scope = useWorkspaceScope()
  const [entry, setEntry] = useState({ student: '', phase: '', evidence: '' })
  const logs = Array.isArray(scope.workspace?.bitacoraEntries) ? scope.workspace.bitacoraEntries : []

  const addLog = async () => {
    if (!String(entry.student || '').trim() || !String(entry.phase || '').trim()) return
    const current = scope.workspace && typeof scope.workspace === 'object' ? scope.workspace : {}
    const next = [
      {
        id: `log_${Date.now()}`,
        student: entry.student.trim(),
        phase: entry.phase.trim(),
        evidence: entry.evidence.trim() || '',
        at: new Date().toISOString(),
      },
      ...logs,
    ]
    await scope.saveWorkspace({ ...current, bitacoraEntries: next })
    setEntry({ student: '', phase: '', evidence: '' })
  }

  return (
    <div className={shell}>
      <div className={panel}>
        <div className="mb-4 flex items-center gap-2"><button onClick={() => navigate(-1)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700">Volver</button><h1 className="text-xl font-semibold text-slate-800">Bitacora de proyecto</h1></div>
        <ScopeSelectors scope={scope} />
        <div className="grid grid-cols-1 md:grid-cols-4 gap-2 mb-3">
          <input value={entry.student} onChange={(e) => setEntry((p) => ({ ...p, student: e.target.value }))} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="Nombre del estudiante" />
          <input value={entry.phase} onChange={(e) => setEntry((p) => ({ ...p, phase: e.target.value }))} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="Fase entregada" />
          <input value={entry.evidence} onChange={(e) => setEntry((p) => ({ ...p, evidence: e.target.value }))} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="Evidencia" />
          <button onClick={addLog} className="rounded-lg text-white text-sm px-3 py-2 font-semibold" style={{ background: '#1D9E75' }}>Agregar</button>
        </div>
        <div className="space-y-3">
          {logs.map((l) => (
            <div key={l.id} className="rounded-lg border border-slate-200 p-4 bg-slate-50">
              <p className="text-xs text-slate-500">{new Date(l.at).toLocaleDateString()} {new Date(l.at).toLocaleTimeString()}</p>
              <p className="text-sm text-slate-700 mt-1"><b>{l.student}</b> entrego <b>{l.phase}</b></p>
              <p className="text-sm text-slate-600">{l.evidence || 'Sin evidencia'}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { panel, ScopeSelectors, shell, useWorkspaceScope } from './projectWorkspace/shared'
import { useAuth } from '../context/AuthContext'

export default function Repositorio() {
  const navigate = useNavigate()
  const scope = useWorkspaceScope()
  const { usuario } = useAuth()
  const isTeacher = usuario?.rol === 'docente' || usuario?.rol === 'director'
  const resources = Array.isArray(scope.workspace?.resourcesLibrary) ? scope.workspace.resourcesLibrary : []
  const [draft, setDraft] = useState({ name: '', type: 'Guia', link: '' })

  const addResource = async () => {
    if (!isTeacher) return
    const name = String(draft.name || '').trim()
    if (!name) return
    const current = scope.workspace && typeof scope.workspace === 'object' ? scope.workspace : {}
    const next = [
      { id: `res_${Date.now()}`, name, type: draft.type || 'Guia', link: String(draft.link || '').trim(), createdAt: new Date().toISOString() },
      ...resources,
    ]
    await scope.saveWorkspace({ ...current, resourcesLibrary: next })
    setDraft({ name: '', type: 'Guia', link: '' })
  }

  return (
    <div className={shell}><div className={panel}><div className="mb-4 flex items-center gap-2"><button onClick={() => navigate(-1)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700">Volver</button><h1 className="text-xl font-semibold text-slate-800">Repositorio de recursos</h1></div>
      <ScopeSelectors scope={scope} />
      {!isTeacher && <p className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-700">Solo el maestro puede subir recursos.</p>}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-2 mb-3">
        <input disabled={!isTeacher} value={draft.name} onChange={(e) => setDraft((p) => ({ ...p, name: e.target.value }))} placeholder="Nombre del recurso" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <select disabled={!isTeacher} value={draft.type} onChange={(e) => setDraft((p) => ({ ...p, type: e.target.value }))} className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"><option>Guia</option><option>Plantilla</option><option>Ejemplo</option><option>Material</option></select>
        <input disabled={!isTeacher} value={draft.link} onChange={(e) => setDraft((p) => ({ ...p, link: e.target.value }))} placeholder="URL opcional" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <button disabled={!isTeacher} onClick={addResource} className="rounded-lg bg-[#0f766e] px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">Subir recurso</button>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">{resources.map((f) => <div key={f.id} className="rounded-lg border border-slate-200 p-4 flex items-center justify-between"><div><p className="font-semibold text-slate-700">{f.name}</p><p className="text-sm text-slate-500">{f.type}</p></div>{f.link ? <a href={f.link} target="_blank" rel="noreferrer" className="text-sm text-[#1D9E75] font-semibold">Abrir</a> : <span className="text-sm text-slate-400">Sin enlace</span>}</div>)}</div>
    </div></div>
  )
}

import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { panel, ScopeSelectors, shell, useWorkspaceScope } from './projectWorkspace/shared'

export default function Historial() {
  const navigate = useNavigate()
  const scope = useWorkspaceScope()
  const [year, setYear] = useState('2026-2027')
  const featured = Array.isArray(scope.workspace?.featuredProjects) ? scope.workspace.featuredProjects : []

  const grouped = useMemo(() => {
    const map = {}
    featured.forEach((item) => {
      const d = item?.createdAt ? new Date(item.createdAt) : null
      const key = d && !Number.isNaN(d.getTime()) ? `${d.getFullYear()}-${d.getFullYear() + 1}` : 'Sin periodo'
      if (!map[key]) map[key] = []
      map[key].push(item)
    })
    Object.keys(map).forEach((k) => {
      map[k].sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
    })
    return map
  }, [featured])

  const years = Object.keys(grouped).length ? Object.keys(grouped) : ['2026-2027']

  return (
    <div className={shell}><div className={panel}><div className="flex items-center justify-between mb-4"><div className="flex items-center gap-2"><button onClick={() => navigate(-1)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700">Volver</button><h1 className="text-xl font-semibold text-slate-800">Historial academico</h1></div><select value={year} onChange={(e) => setYear(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">{years.map((item) => <option key={item}>{item}</option>)}</select></div>
      <ScopeSelectors scope={scope} />
      <div className="space-y-2">{(grouped[year] || []).map((p) => <div key={p.id} className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">{p.name} - {p.team || 'Sin grupo'} - {p.createdAt ? new Date(p.createdAt).toLocaleDateString() : ''}</div>)}</div>
      {(grouped[year] || []).length === 0 && <p className="text-xs text-slate-500">No hay proyectos para este periodo.</p>}
    </div></div>
  )
}

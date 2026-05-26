import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { panel, ScopeSelectors, shell, useWorkspaceScope } from './projectWorkspace/shared'

const PRIORIDADES = ['Alta', 'Media', 'Baja']
const ESTADOS = [
  { id: 'pendiente', label: 'Pendiente' },
  { id: 'en_curso', label: 'En curso' },
  { id: 'hecho', label: 'Hecho' },
]

const makePdfLikePrint = (title, bodyHtml) => {
  const w = window.open('', '_blank', 'width=900,height=700')
  if (!w) return
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"/><title>${title}</title><style>body{font-family:Arial,Helvetica,sans-serif;padding:24px;color:#0f172a}header{border-bottom:3px solid #0f766e;padding-bottom:8px;margin-bottom:16px}footer{position:fixed;bottom:10px;left:24px;right:24px;border-top:1px solid #cbd5e1;padding-top:8px;font-size:12px;color:#475569}table{width:100%;border-collapse:collapse;margin-top:12px}th,td{padding:8px;border:1px solid #e2e8f0;text-align:left}h1,h2,h3{margin:0 0 12px 0}section{margin-bottom:24px}.brand{color:#0f766e;font-weight:700}</style></head><body><header><h1 class="brand">Sync Lab</h1><p style="margin:4px 0 0">Informe final del proyecto</p><p style="margin:4px 0 0;font-size:14px;color:#475569">Generado el ${new Date().toLocaleString()}</p></header>${bodyHtml}<footer>Sync Lab | Informe final del proyecto</footer></body></html>`)
  w.document.close()
  w.focus()
  w.print()
}

export default function Tareas() {
  const navigate = useNavigate()
  const scope = useWorkspaceScope()
  const phases = Array.isArray(scope.workspace?.phases) ? scope.workspace.phases : []
  const tasks = Array.isArray(scope.workspace?.tasks) ? scope.workspace.tasks : []
  const taskChanges = Array.isArray(scope.workspace?.taskChangeLog) ? scope.workspace.taskChangeLog : []
  const [draft, setDraft] = useState({ name: '', phaseId: '', responsible: '', priority: 'Media' })
  const [draggingTaskId, setDraggingTaskId] = useState('')

  const exportProjectPdf = () => {
    const projectName = scope.assignments.find((a) => String(a.id) === String(scope.assignmentId))?.name || 'Proyecto sin nombre'
    const className = scope.classes.find((c) => String(c.id) === String(scope.classId))?.name || ''
    const phasesList = Array.isArray(scope.workspace?.phases) ? scope.workspace.phases : []
    const tasksList = Array.isArray(scope.workspace?.tasks) ? scope.workspace.tasks : []
    const taskLog = Array.isArray(scope.workspace?.taskChangeLog) ? scope.workspace.taskChangeLog : []

    const html = `
      <section>
        <h2>Portada</h2>
        <p><strong>Proyecto:</strong> ${projectName}</p>
        <p><strong>Clase:</strong> ${className}</p>
        <p><strong>Fecha:</strong> ${new Date().toLocaleDateString()}</p>
      </section>
      <section>
        <h2>Fases</h2>
        <table><thead><tr><th>Fase</th><th>Inicio</th><th>Entrega</th><th>Responsable</th><th>Estado</th></tr></thead><tbody>${phasesList.map((phase) => `<tr><td>${phase.name || phase.nombre || ''}</td><td>${phase.startDate || phase.inicio || ''}</td><td>${phase.endDate || phase.fin || ''}</td><td>${phase.responsible || phase.responsable || ''}</td><td>${phase.delivered || phase.estado ? 'Completada' : (phase.status || 'Pendiente')}</td></tr>`).join('')}</tbody></table>
      </section>
      <section>
        <h2>Tareas</h2>
        <table><thead><tr><th>Tarea</th><th>Fase</th><th>Prioridad</th><th>Responsable</th><th>Estado</th></tr></thead><tbody>${tasksList.map((task) => {
          const phase = phasesList.find((p) => p.id === task.phaseId) || {}
          return `<tr><td>${task.name || ''}</td><td>${phase.name || phase.nombre || 'Sin fase'}</td><td>${task.priority || ''}</td><td>${task.responsible || ''}</td><td>${task.status || ''}</td></tr>`
        }).join('')}</tbody></table>
      </section>
      <section>
        <h2>Bitácora</h2>
        <table><thead><tr><th>Tarea</th><th>Desde</th><th>Hacia</th><th>Fecha</th></tr></thead><tbody>${taskLog.map((entry) => `<tr><td>${entry.taskName || ''}</td><td>${entry.from || ''}</td><td>${entry.to || ''}</td><td>${entry.at ? new Date(entry.at).toLocaleString() : ''}</td></tr>`).join('')}</tbody></table>
      </section>
    `

    makePdfLikePrint(`Informe final - ${projectName}`, html)
  }

  const deliveredCount = phases.filter((p) => p?.delivered || String(p?.status || '').toLowerCase() === 'hecho').length
  const phaseTotal = phases.length || 0
  const globalStatus = phaseTotal === 0 || deliveredCount === 0 ? 'Pendiente' : deliveredCount < phaseTotal ? 'En curso' : 'Hecho'

  const addTask = async () => {
    const name = String(draft.name || '').trim()
    if (!name) return
    const current = scope.workspace && typeof scope.workspace === 'object' ? scope.workspace : {}
    const next = [
      ...tasks,
      {
        id: `task_${Date.now()}`,
        name,
        phaseId: draft.phaseId || phases?.[0]?.id || '',
        responsible: draft.responsible || '',
        priority: draft.priority || 'Media',
        status: 'pendiente',
      },
    ]
    await scope.saveWorkspace({ ...current, tasks: next })
    setDraft({ name: '', phaseId: '', responsible: '', priority: 'Media' })
  }

  const rows = useMemo(() => tasks.map((task) => {
    const phase = phases.find((p) => p.id === task.phaseId)
    return { ...task, phaseName: phase?.name || 'Sin fase', status: task.status || globalStatus.toLowerCase().replace(' ', '_') }
  }), [tasks, phases, globalStatus])

  const badge = (status) => {
    if (status === 'hecho') return 'bg-emerald-100 text-emerald-700'
    if (status === 'en_curso') return 'bg-amber-100 text-amber-700'
    return 'bg-slate-100 text-slate-600'
  }

  const moveTaskToStatus = async (taskId, nextStatus) => {
    if (!taskId || !nextStatus) return
    const current = scope.workspace && typeof scope.workspace === 'object' ? scope.workspace : {}
    const task = tasks.find((item) => item.id === taskId)
    if (!task || task.status === nextStatus) return
    const nextTasks = tasks.map((item) => (item.id === taskId ? { ...item, status: nextStatus } : item))
    const nextLog = [
      {
        id: `chg_${Date.now()}`,
        taskId,
        taskName: task.name,
        from: task.status || 'pendiente',
        to: nextStatus,
        at: new Date().toISOString(),
      },
      ...taskChanges,
    ].slice(0, 200)
    await scope.saveWorkspace({ ...current, tasks: nextTasks, taskChangeLog: nextLog })
  }

  return (
    <div className={shell}>
      <div className={panel}>
        <div className="mb-4 flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-2">
            <button onClick={() => navigate(-1)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700">Volver</button>
            <h1 className="text-xl font-semibold text-slate-800">Gestion de tareas por fase</h1>
          </div>
          <button onClick={exportProjectPdf} className="rounded-lg bg-[#1D9E75] px-4 py-2 text-sm font-semibold text-white">Generar informe PDF</button>
        </div>
        <ScopeSelectors scope={scope} />
        {scope.loading && <p className="text-xs text-slate-500 mb-3">Cargando...</p>}
        {scope.error && <p className="text-xs text-red-500 mb-3">{scope.error}</p>}

        <div className="grid grid-cols-1 md:grid-cols-5 gap-2 mb-4">
          <input value={draft.name} onChange={(e) => setDraft((p) => ({ ...p, name: e.target.value }))} placeholder="Nombre de tarea" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          <select value={draft.phaseId} onChange={(e) => setDraft((p) => ({ ...p, phaseId: e.target.value }))} className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white">
            <option value="">Fase</option>
            {phases.map((phase) => <option key={phase.id} value={phase.id}>{phase.name}</option>)}
          </select>
          <input value={draft.responsible} onChange={(e) => setDraft((p) => ({ ...p, responsible: e.target.value }))} placeholder="Responsable" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          <select value={draft.priority} onChange={(e) => setDraft((p) => ({ ...p, priority: e.target.value }))} className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white">
            {PRIORIDADES.map((item) => <option key={item}>{item}</option>)}
          </select>
          <button onClick={addTask} className="rounded-lg bg-[#1D9E75] px-3 py-2 text-sm font-semibold text-white">Crear tarea</button>
        </div>

        <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3">
          {ESTADOS.map((state) => (
            <div
              key={state.id}
              onDragOver={(e) => e.preventDefault()}
              onDrop={async (e) => {
                e.preventDefault()
                const taskId = e.dataTransfer.getData('text/task-id') || draggingTaskId
                await moveTaskToStatus(taskId, state.id)
                setDraggingTaskId('')
              }}
              className="rounded-xl border border-slate-200 bg-slate-50 p-3 min-h-[180px]"
            >
              <div className="mb-2 text-sm font-semibold text-slate-700">{state.label}</div>
              <div className="space-y-2">
                {rows.filter((row) => row.status === state.id).map((row) => (
                  <div
                    key={row.id}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData('text/task-id', row.id)
                      setDraggingTaskId(row.id)
                    }}
                    onDragEnd={() => setDraggingTaskId('')}
                    className="cursor-grab active:cursor-grabbing rounded-lg border border-slate-200 bg-white p-2 shadow-sm"
                  >
                    <div className="text-sm font-semibold text-slate-700">{row.name}</div>
                    <div className="text-[11px] text-slate-500 mt-1">{row.phaseName} | {row.priority} | {row.responsible || 'Sin responsable'}</div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <table className="mt-5 w-full text-sm">
          <thead>
            <tr className="text-left text-slate-500"><th>Tarea</th><th>Fase</th><th>Prioridad</th><th>Responsable</th><th>Estado</th></tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="border-t border-slate-200">
                <td className="py-2">{row.name}</td>
                <td>{row.phaseName}</td>
                <td>{row.priority}</td>
                <td>{row.responsible || 'Sin responsable'}</td>
                <td><span className={`rounded-full px-2 py-1 text-xs font-semibold ${badge(row.status)}`}>{ESTADOS.find((item) => item.id === row.status)?.label || row.status}</span></td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-600">Registro de cambios (Kanban)</div>
          {taskChanges.length === 0 && <div className="text-xs text-slate-500">Sin movimientos registrados.</div>}
          <div className="space-y-1">
            {taskChanges.slice(0, 10).map((item) => (
              <div key={item.id} className="text-xs text-slate-700">
                <b>{item.taskName}</b>: {ESTADOS.find((s) => s.id === item.from)?.label || item.from}{' -> '}{ESTADOS.find((s) => s.id === item.to)?.label || item.to} ({item.at ? new Date(item.at).toLocaleString() : ''})
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
 
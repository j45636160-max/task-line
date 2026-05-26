import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { panel, ScopeSelectors, shell, useWorkspaceScope } from './projectWorkspace/shared'

export default function Indicadores() {
  const navigate = useNavigate()
  const scope = useWorkspaceScope()
  const tasks = Array.isArray(scope.workspace?.tasks) ? scope.workspace.tasks : []
  const peer = scope.workspace?.peerPerformance?.comments || {}
  const resultados = Array.isArray(scope.workspace?.resultsSummary) ? scope.workspace.resultsSummary : []
  const deliveries = Array.isArray(scope.workspace?.deliveries) ? scope.workspace.deliveries : []
  const selectedAssignment = (scope.assignments || []).find((item) => String(item?.id) === String(scope.assignmentId)) || null
  const groupPerformance = Array.isArray(scope.workspace?.groupPerformance) ? scope.workspace.groupPerformance : []

  const parseDueDateFromComments = (comments) => {
    const text = String(comments || '')
    const line = text
      .split('\n')
      .map((item) => item.trim())
      .find((item) => item.toLowerCase().startsWith('fecha de entrega:'))
    const raw = line ? line.split(':').slice(1).join(':').trim() : ''
    if (!raw || raw.toLowerCase() === 'sin fecha') return null

    const isoMatch = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/)
    if (isoMatch) {
      const year = Number.parseInt(isoMatch[1], 10)
      const month = Number.parseInt(isoMatch[2], 10) - 1
      const day = Number.parseInt(isoMatch[3], 10)
      return new Date(year, month, day, 23, 59, 59, 999)
    }

    const latamMatch = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
    if (latamMatch) {
      const day = Number.parseInt(latamMatch[1], 10)
      const month = Number.parseInt(latamMatch[2], 10) - 1
      const year = Number.parseInt(latamMatch[3], 10)
      return new Date(year, month, day, 23, 59, 59, 999)
    }

    const parsed = new Date(raw)
    if (Number.isNaN(parsed.getTime())) return null
    parsed.setHours(23, 59, 59, 999)
    return parsed
  }

  const metrics = useMemo(() => {
    const doneStatuses = new Set(['hecho', 'completada', 'completed', 'done'])
    const tasksDone = tasks.filter((t) => doneStatuses.has(String(t?.status || '').trim().toLowerCase())).length
    const tasksPct = tasks.length ? Math.round((tasksDone / tasks.length) * 100) : 0

    const dueDate = parseDueDateFromComments(selectedAssignment?.comentarios || '')
    const onTimeDelivered = deliveries.filter((delivery) => {
      if (delivery?.onTime === true) return true
      if (!dueDate) return false
      const submittedAt = delivery?.submittedAt || delivery?.reviewedAt || null
      if (!submittedAt) return false
      const submittedDate = new Date(submittedAt)
      if (Number.isNaN(submittedDate.getTime())) return false
      return submittedDate.getTime() <= dueDate.getTime()
    }).length
    const deliverPct = deliveries.length ? Math.round((onTimeDelivered / deliveries.length) * 100) : 0

    const rendimientoGrupo = groupPerformance.length
      ? Math.round(groupPerformance.reduce((sum, item) => sum + (Number(item?.score || 0) || 0), 0) / groupPerformance.length)
      : 0

    return [
      { label: '% tareas completadas', value: `${tasksPct}%` },
      { label: 'Entregables a tiempo', value: `${deliverPct}%` },
      { label: 'Rendimiento por grupo', value: `${rendimientoGrupo}%` },
    ]
  }, [tasks, deliveries, groupPerformance, selectedAssignment])

  return (
    <div className={shell}><div className={panel}><div className="mb-4 flex items-center gap-2"><button onClick={() => navigate(-1)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700">Volver</button><h1 className="text-xl font-semibold text-slate-800">Indicadores de progreso</h1></div>
      <ScopeSelectors scope={scope} />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-5">{metrics.map((m) => <div key={m.label} className="rounded-lg border border-slate-200 p-4"><p className="text-sm text-slate-500">{m.label}</p><p className="text-2xl font-bold text-slate-800">{m.value}</p></div>)}</div>
      <div className="rounded-lg border border-slate-200 p-4 bg-slate-50 mb-4">
        <h2 className="text-sm font-semibold text-slate-700 mb-2">Resultados</h2>
        {resultados.length === 0 && <p className="text-xs text-slate-500">Sin resultados guardados aun.</p>}
        {resultados.map((r) => <div key={r.id} className="text-xs text-slate-700">Calificacion final: {r.finalGrade || 0} | Devoluciones: {r.devoluciones || 0} | Versiones: {r.totalVersiones || 0}</div>)}
      </div>
      <div className="rounded-lg border border-slate-200 p-4 bg-slate-50 mb-4">
        <h2 className="text-sm font-semibold text-slate-700 mb-2">Rendimiento por grupo (detalle)</h2>
        {groupPerformance.length === 0 && <p className="text-xs text-slate-500">Sin datos de grupos para esta tarea.</p>}
        {groupPerformance.map((item, idx) => (
          <div key={`${item?.group || 'grupo'}_${idx}`} className="text-xs text-slate-700 mb-1">
            <b>{item?.group || `Grupo ${idx + 1}`}:</b> {Number(item?.score || 0) || 0}%
          </div>
        ))}
      </div>
      <div className="rounded-lg border border-slate-200 p-4 bg-white">
        <h2 className="text-sm font-semibold text-slate-700 mb-2">Comentarios de rendimiento del lider</h2>
        {Object.keys(peer).length === 0 && <p className="text-xs text-slate-500">Sin comentarios del lider.</p>}
        {Object.entries(peer).map(([name, comment]) => <div key={name} className="text-xs text-slate-700 mb-1"><b>{name}:</b> {comment || 'Sin comentario'}</div>)}
      </div>
    </div></div>
  )
}

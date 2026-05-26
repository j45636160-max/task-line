import { useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { panel, ScopeSelectors, shell, useWorkspaceScope } from './projectWorkspace/shared'
import { getProjectWorkspace } from '../api/odoo'

const dayMs = 24 * 60 * 60 * 1000
const ENTREGABLES_MARKER = '[ENTREGABLES_JSON]'
const normalizeText = (value) => String(value || '').trim().toLowerCase().replace(/\s+/g, ' ')

const toDateAtStart = (value) => {
  if (!value) return null
  const text = String(value).trim()
  if (!text) return null
  const isoLike = /^\d{4}-\d{2}-\d{2}/.test(text) ? text.slice(0, 10) : text
  const parsed = new Date(`${isoLike}T00:00:00`)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

const toDateAtEnd = (value) => {
  if (!value) return null
  const text = String(value).trim()
  if (!text) return null
  const isoLike = /^\d{4}-\d{2}-\d{2}/.test(text) ? text.slice(0, 10) : text
  const parsed = new Date(`${isoLike}T23:59:59`)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

const extractDueDateFromComments = (comments) => {
  const text = String(comments || '')
  const line = text
    .split('\n')
    .map((item) => item.trim())
    .find((item) => item.toLowerCase().startsWith('fecha de entrega:'))
  const value = line ? line.split(':').slice(1).join(':').trim() : ''
  if (!value || value.toLowerCase() === 'sin fecha') return ''
  const parsed = toDateAtStart(value)
  if (!parsed) return ''
  return parsed.toISOString().slice(0, 10)
}

const extractDeliverablesFromComments = (comments) => {
  const raw = String(comments || '')
  const markerLine = raw
    .split('\n')
    .map((line) => String(line || '').trim())
    .find((line) => line.startsWith(ENTREGABLES_MARKER))
  if (!markerLine) return []
  const jsonPart = markerLine.slice(ENTREGABLES_MARKER.length).trim()
  if (!jsonPart) return []
  try {
    const parsed = JSON.parse(jsonPart)
    if (!Array.isArray(parsed)) return []
    return parsed
      .map((item, index) => ({
        id: String(item?.id || `ent_${index + 1}`),
        fase: String(item?.fase || `Fase ${index + 1}`).trim(),
        titulo: String(item?.titulo || '').trim(),
        fechaEntrega: String(item?.fechaEntrega || '').trim(),
        status: String(item?.status || '').trim(),
      }))
      .filter((item) => item.titulo && item.fechaEntrega)
  } catch {
    return []
  }
}

const startOfToday = () => {
  const now = new Date()
  return new Date(now.getFullYear(), now.getMonth(), now.getDate())
}

export default function Cronograma({ classId = '', assignmentId = '', taskTitle = '', tallerNombre = '', finalDueDate = '', onBack = null, hideClassSelector = false }) {
  const navigate = useNavigate()
  const scope = useWorkspaceScope({ classId, assignmentId })
  const showClassSelector = !hideClassSelector && !classId
  const phases = Array.isArray(scope.workspace?.phases) ? scope.workspace.phases : []

  const selectedAssignment = useMemo(() => {
    const rows = Array.isArray(scope.assignments) ? scope.assignments : []
    return rows.find((row) => String(row?.id) === String(scope.assignmentId)) || null
  }, [scope.assignments, scope.assignmentId])

  const ganttRows = useMemo(() => {
    const assignmentComments = String(selectedAssignment?.comentarios || '')
    const deliverables = extractDeliverablesFromComments(assignmentComments)
    const dueFromComments = extractDueDateFromComments(assignmentComments)
    const resolvedFinalDueDate = finalDueDate || dueFromComments
    const versionRecords = Array.isArray(scope.workspace?.versionRecords) ? scope.workspace.versionRecords : []
    const submittedDeliverables = new Set(
      versionRecords
        .map((item) => normalizeText(item?.deliverable))
        .filter(Boolean)
    )

    const workspacePhaseRows = phases
      .filter((p) => p?.dueDate || p?.endDate)
      .map((p, idx) => ({
        id: String(p?.id || `phase_${idx + 1}`),
        name: String(p?.name || `Fase ${idx + 1}`),
        limitDate: String(p?.dueDate || p?.endDate || ''),
        startDate: String(p?.startDate || ''),
        delivered: Boolean(p?.delivered) || String(p?.status || '').toLowerCase() === 'completada',
      }))

    const assignmentStartDate =
      (toDateAtStart(selectedAssignment?.create_date)?.toISOString().slice(0, 10))
      || String(workspacePhaseRows.find((row) => row.startDate)?.startDate || '')

    const deliverableRows = deliverables.map((item, idx) => ({
      id: `deliverable_${item.id || idx}`,
      name: `${item.fase || `Fase ${idx + 1}`} · ${item.titulo}`,
      limitDate: item.fechaEntrega,
      startDate: assignmentStartDate,
      delivered: (() => {
        const byStatus = String(item?.status || '').toLowerCase().includes('aprobad') || String(item?.status || '').toLowerCase().includes('complet')
        if (byStatus) return true
        const labelA = normalizeText(`${item.fase || `Fase ${idx + 1}`} - ${item.titulo}`)
        const labelB = normalizeText(`${item.fase || `Fase ${idx + 1}`} · ${item.titulo}`)
        const labelC = normalizeText(item.titulo)
        return submittedDeliverables.has(labelA) || submittedDeliverables.has(labelB) || submittedDeliverables.has(labelC)
      })(),
    }))

    const sourceRows = deliverableRows.length > 0 ? deliverableRows : workspacePhaseRows
    const normalized = sourceRows
      .map((row) => {
        const limitDate = String(row.limitDate || '').slice(0, 10)
        const end = toDateAtEnd(limitDate)
        if (!end) return null
        const startCandidate = toDateAtStart(row.startDate) || toDateAtStart(limitDate)
        const start = startCandidate && startCandidate.getTime() <= end.getTime() ? startCandidate : toDateAtStart(limitDate)
        return {
          ...row,
          limitDate,
          start,
          end,
        }
      })
      .filter(Boolean)

    const rowsWithFinal = [...normalized]
    if (resolvedFinalDueDate) {
      const end = toDateAtEnd(resolvedFinalDueDate)
      const start = toDateAtStart(assignmentStartDate || resolvedFinalDueDate)
      if (end && start) {
        rowsWithFinal.push({
          id: 'final_due_row',
          name: 'Entrega final',
          limitDate: resolvedFinalDueDate.slice(0, 10),
          startDate: assignmentStartDate || resolvedFinalDueDate.slice(0, 10),
          delivered: false,
          start,
          end,
        })
      }
    }

    if (rowsWithFinal.length === 0) return []

    const min = Math.min(...rowsWithFinal.map((p) => p.start.getTime()))
    const max = Math.max(...rowsWithFinal.map((p) => p.end.getTime()))
    const total = Math.max(1, Math.ceil((max - min) / dayMs))
    const today = startOfToday().getTime()

    return rowsWithFinal.map((p) => {
      const left = Math.max(0, ((p.start.getTime() - min) / dayMs / total) * 100)
      const width = Math.max(2, ((p.end.getTime() - p.start.getTime() + dayMs) / dayMs / total) * 100)
      const daysLeft = Math.ceil((p.end.getTime() - today) / dayMs)
      const status = p.delivered ? 'completed' : (daysLeft < 0 ? 'overdue' : 'upcoming')
      return {
        ...p,
        left,
        width,
        daysLeft,
        status,
        alert: status === 'upcoming',
      }
    })
  }, [phases, finalDueDate, selectedAssignment, scope.workspace])

  const overdueCount = ganttRows.filter((row) => row.status === 'overdue').length
  const alertCount = ganttRows.filter((row) => row.status === 'upcoming').length
  const completedCount = ganttRows.filter((row) => row.status === 'completed').length

  return (
    <div className={shell}>
      <div className="mb-5 rounded-2xl border border-[#BEE8DF] bg-gradient-to-r from-[#ECFEF8] via-[#F3FFFC] to-[#F0FDFA] p-5 shadow-[0_8px_24px_rgba(20,184,166,0.10)]">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#0F766E]">Planificacion visual</div>
            <h2 className="mt-1 text-xl font-semibold text-slate-800">Cronograma Gantt</h2>
            <p className="text-sm text-slate-500 mt-1">
              {taskTitle
                ? `${taskTitle}${tallerNombre ? ` · ${tallerNombre}` : ''}`
                : 'Consulta fases, avances y alertas de entrega del proyecto.'}
            </p>
          </div>
          {onBack && (
            <button
              onClick={() => onBack()}
              className="self-start rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
            >
              Volver al calendario
            </button>
          )}
        </div>
      </div>

      <div className={panel}>
        <ScopeSelectors scope={scope} showClassSelector={showClassSelector} />
        {scope.loading && <p className="text-xs text-slate-500 mb-3">Cargando...</p>}
        {scope.error && <p className="text-xs text-red-500 mb-3">{scope.error}</p>}
        {ganttRows.length === 0 && <p className="text-sm text-slate-500">Esta tarea no tiene fases ni fecha final registrada.</p>}

        {ganttRows.length > 0 && (
          <div className="mb-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2">
              <div className="text-[11px] text-emerald-700 font-semibold uppercase tracking-wide">Completadas</div>
              <div className="text-lg font-semibold text-emerald-800">{completedCount}</div>
            </div>
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2">
              <div className="text-[11px] text-amber-700 font-semibold uppercase tracking-wide">Por vencer</div>
              <div className="text-lg font-semibold text-amber-800">{alertCount}</div>
            </div>
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2">
              <div className="text-[11px] text-red-700 font-semibold uppercase tracking-wide">Atrasadas</div>
              <div className="text-lg font-semibold text-red-800">{overdueCount}</div>
            </div>
          </div>
        )}

        <div className="space-y-4">
          {ganttRows.map((f) => (
            <div key={f.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
              <div className="flex items-center justify-between text-sm text-slate-700 mb-1">
                <span>{f.name}</span>
                <span className={f.status === 'overdue' ? 'text-red-600 font-semibold' : (f.status === 'upcoming' ? 'text-amber-700 font-semibold' : 'text-emerald-700 font-semibold')}>
                  {f.daysLeft < 0
                    ? `Atrasado por ${Math.abs(f.daysLeft)} dia(s)`
                    : (f.status === 'upcoming' ? `Por vencer en ${f.daysLeft} dia(s)` : `Completada · Fecha limite ${f.limitDate}`)}
                </span>
              </div>
              <div className="h-9 rounded-lg bg-white border border-slate-200 relative overflow-hidden">
                <div
                  className="absolute top-1 bottom-1 rounded"
                  style={{
                    left: `${f.left}%`,
                    width: `${f.width}%`,
                    background: f.status === 'overdue' ? '#DC2626' : (f.status === 'upcoming' ? '#F59E0B' : '#0D9488'),
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}



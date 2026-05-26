import { useEffect, useMemo, useState } from 'react'
import WorkspaceSidebar from './projectWorkspace/WorkspaceSidebar'
import PhasesKanbanPanel from './projectWorkspace/panels/PhasesKanbanPanel'
import EvaluationPanel from './projectWorkspace/panels/EvaluationPanel'
import EvidencePanel from './projectWorkspace/panels/EvidencePanel'
import TrackingPanel from './projectWorkspace/panels/TrackingPanel'
import RisksLogPanel from './projectWorkspace/panels/RisksLogPanel'
import ReportsClosePanel from './projectWorkspace/panels/ReportsClosePanel'
import { card } from './projectWorkspace/shared/styles'
import { DEFAULT_ROLES, PHASES } from './projectWorkspace/shared/constants'

const apiBase = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '')
const uid = (prefix) => `${prefix}_${Date.now()}_${Math.floor(Math.random() * 1000)}`

const makePhaseRows = () => PHASES.map((name, idx) => ({ id: `phase_${idx + 1}`, name, startDate: '', endDate: '', responsible: '', status: 'Pendiente', feedback: '' }))

const defaultWorkspace = {
  institution: { escuela: '', areaTecnica: '', seccion: '', docenteResponsable: '' },
  phases: makePhaseRows(),
  tasks: [],
  rubric: { criteria: [], evaluation: { scores: {}, finalGrade: 0 } },
  deliverables: [],
  evidence: [],
  attendance: [],
  milestones: [],
  notifications: [],
  risks: [],
  technicalLog: [],
  repositories: { repo: '', ramas: '', demo: '', enlaces: '' },
  rolePermissions: DEFAULT_ROLES.map((r) => ({ role: r, canEdit: r !== 'estudiante', canApprove: r !== 'estudiante', canClose: r === 'director' })),
  closeout: { closed: false, lessonsLearned: '', archivedAt: '' },
  history: [],
  kanbanMoves: [],
  feedbackHistory: [],
  versionRecords: [],
  bitacoraEntries: [],
  resultsSummary: [],
  featuredProjects: [],
  updatedAt: new Date().toISOString(),
}

async function request(path, options = {}) {
  const res = await fetch(`${apiBase}${path}`, options)
  const raw = await res.text()
  let data = null
  try { data = raw ? JSON.parse(raw) : null } catch { data = null }
  if (!res.ok || !data?.ok) throw new Error(data?.message || `Error ${res.status}`)
  return data
}

const teacherLike = (role) => ['docente', 'director'].includes(String(role || '').toLowerCase())

function calculateRubric(criteria, scores) {
  if (!criteria.length) return 0
  let weighted = 0
  let totalWeight = 0
  criteria.forEach((c) => {
    const weight = Number(c.weight || 0)
    const level = scores[c.id] || 'Insuficiente'
    const points = Number(c.levels?.[level] || 0)
    weighted += points * weight
    totalWeight += weight
  })
  if (!totalWeight) return 0
  return Math.round((weighted / totalWeight) * 100) / 100
}

export default function ProjectPhasesView({ project, usuario, onBack, initialSection = 'fases_kanban', onSectionChange }) {
  const [activeSection, setActiveSection] = useState(initialSection || 'fases_kanban')
  const [workspace, setWorkspace] = useState(defaultWorkspace)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [okMsg, setOkMsg] = useState('')

  const role = String(usuario?.rol || '').toLowerCase()
  const canEdit = teacherLike(role)
  const canSubmit = role === 'estudiante'
  const canClose = role === 'director'
  const projectId = Number.parseInt(project?.id || project?.assignmentId || project?.projectId, 10) || null
  const title = project?.title || project?.name || project?.assignmentName || 'Proyecto'
  const description = project?.description || project?.descripcion || 'Sin descripcion'

  const progress = useMemo(() => {
    const tasks = workspace.tasks || []
    const done = tasks.filter((task) => task.status === 'Hecho').length
    const taskPct = tasks.length ? Math.round((done / tasks.length) * 100) : 0
    const phases = workspace.phases || []
    const phaseDone = phases.filter((p) => p.status === 'Aprobada' || p.status === 'Completada').length
    const phasePct = phases.length ? Math.round((phaseDone / phases.length) * 100) : 0
    return { taskPct, phasePct, final: Math.round((taskPct * 0.5) + (phasePct * 0.5)) }
  }, [workspace])

  useEffect(() => {
    let ignore = false
    async function load() {
      if (!projectId) {
        setError('No se encontro projectId en el proyecto seleccionado.')
        setLoading(false)
        return
      }
      setLoading(true)
      try {
        const data = await request(`/projects/${projectId}/workspace`)
        if (ignore) return
        setWorkspace({ ...defaultWorkspace, ...(data.workspace || {}) })
      } catch (err) {
        if (!ignore) setError(err.message || 'No se pudo cargar la vista.')
      } finally {
        if (!ignore) setLoading(false)
      }
    }
    load()
    return () => { ignore = true }
  }, [projectId])

  useEffect(() => {
    if (initialSection) setActiveSection(initialSection)
  }, [initialSection])

  useEffect(() => {
    onSectionChange?.(activeSection)
  }, [activeSection, onSectionChange])

  const pushHistory = (action, detail) => [{ id: uid('hist'), action, detail, at: new Date().toISOString(), by: { id: usuario?.id || null, nombre: usuario?.nombre || 'Usuario', rol: role || 'estudiante' } }, ...(workspace.history || [])].slice(0, 500)

  const saveWorkspace = async (nextWorkspace, successMessage) => {
    if (!projectId) return
    setSaving(true)
    setError('')
    setOkMsg('')
    try {
      const data = await request(`/projects/${projectId}/workspace`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ workspace: nextWorkspace }) })
      setWorkspace({ ...defaultWorkspace, ...(data.workspace || {}) })
      setOkMsg(successMessage || 'Cambios guardados.')
    } catch (err) {
      setError(err.message || 'No se pudo guardar.')
    } finally {
      setSaving(false)
    }
  }

  const applyAndSave = (mutator, message, action = 'actualizacion') => {
    const next = mutator({ ...workspace })
    const deliverables = Array.isArray(next.deliverables) ? next.deliverables : []
    const versionRecords = deliverables.flatMap((delivery) => {
      const submissions = Array.isArray(delivery.submissions) ? delivery.submissions : []
      return submissions.map((submission) => ({
        id: `${delivery.id}_${submission.id}`,
        student: submission.submittedBy || 'Estudiante',
        deliverable: delivery.fase || 'Fase',
        version: submission.version || 1,
        changes: submission.changeNote || '',
        createdAt: submission.submittedAt || new Date().toISOString(),
      }))
    })
    const feedbackHistory = deliverables.flatMap((delivery) => {
      const returns = Array.isArray(delivery.feedbackHistory) ? delivery.feedbackHistory : []
      return returns.map((item) => ({
        id: `${delivery.id}_${item.id}`,
        student: '',
        target: `Fase ${delivery.fase || '-'}`,
        reason: item.reason || '',
        createdAt: item.at || new Date().toISOString(),
      }))
    })
    const bitacoraEntries = versionRecords.map((entry) => ({
      id: `bit_${entry.id}`,
      student: entry.student,
      phase: entry.deliverable,
      evidence: entry.changes,
      at: entry.createdAt,
    }))
    next.versionRecords = versionRecords
    next.feedbackHistory = feedbackHistory
    next.bitacoraEntries = bitacoraEntries
    next.resultsSummary = [
      {
        id: `res_${Date.now()}`,
        finalGrade: next.rubric?.evaluation?.finalGrade || 0,
        devoluciones: feedbackHistory.length,
        totalVersiones: versionRecords.length,
        savedAt: new Date().toISOString(),
      },
    ]
    next.history = pushHistory(action, message)
    next.notifications = [{ id: uid('notif'), text: message, at: new Date().toISOString() }, ...(workspace.notifications || [])].slice(0, 200)
    saveWorkspace(next, message)
  }

  const addTask = () => {
    const phaseId = workspace.phases?.[0]?.id || 'phase_1'
    applyAndSave((ws) => ({ ...ws, tasks: [...(ws.tasks || []), { id: uid('task'), name: 'Nueva tarea', phaseId, priority: 'Media', status: 'Pendiente', responsible: '' }] }), 'Tarea creada.', 'creacion_tarea')
  }

  const moveTask = (taskId, nextStatus) => {
    applyAndSave((ws) => ({
      ...ws,
      tasks: (ws.tasks || []).map((task) => task.id === taskId ? { ...task, status: nextStatus } : task),
      kanbanMoves: [{ id: uid('move'), taskId, status: nextStatus, movedAt: new Date().toISOString() }, ...(ws.kanbanMoves || [])].slice(0, 500),
    }), `Tarea movida a ${nextStatus}.`, 'movimiento_kanban')
  }

  if (loading) return <div style={{ padding: 24 }}>Cargando...</div>

  return (
    <div style={{ minHeight: '100vh', background: '#F0F8F7', padding: 20 }}>
      <div style={{ maxWidth: 1400, margin: '0 auto', display: 'grid', gridTemplateColumns: '280px 1fr 340px', gap: 16 }}>
        <WorkspaceSidebar activeSection={activeSection} setActiveSection={setActiveSection} />

        <div style={card()}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
            <div>
              <h1 style={{ margin: 0, fontSize: 36, color: '#1E293B' }}>{title}</h1>
              <p style={{ margin: '8px 0 0', color: '#64748B' }}>{description}</p>
              <p style={{ margin: '8px 0 0', color: '#0F766E', fontWeight: 700 }}>Avance general: {progress.final}%</p>
            </div>
            <button onClick={onBack}>Volver</button>
          </div>

          <div style={{ marginTop: 14 }}>
            {activeSection === 'fases_kanban' && <PhasesKanbanPanel workspace={workspace} setWorkspace={setWorkspace} canEdit={canEdit} addTask={addTask} moveTask={moveTask} onSave={() => applyAndSave((ws) => ws, 'Fases y Kanban actualizados.', 'fases_kanban')} />}
            {activeSection === 'evaluacion' && <EvaluationPanel workspace={workspace} setWorkspace={setWorkspace} canEdit={canEdit} uid={uid} calculateRubric={calculateRubric} onSave={() => {
              const finalGrade = calculateRubric(workspace.rubric?.criteria || [], workspace.rubric?.evaluation?.scores || {})
              applyAndSave((ws) => ({ ...ws, rubric: { ...ws.rubric, evaluation: { ...(ws.rubric?.evaluation || {}), finalGrade } } }), 'Evaluacion guardada.', 'evaluacion')
            }} />}
            {activeSection === 'evidencias' && <EvidencePanel workspace={workspace} setWorkspace={setWorkspace} canEdit={canEdit} canSubmit={canSubmit} actorName={usuario?.nombre} uid={uid} onSave={() => applyAndSave((ws) => ws, 'Evidencias actualizadas.', 'evidencias')} />}
            {activeSection === 'seguimiento' && <TrackingPanel workspace={workspace} setWorkspace={setWorkspace} canEdit={canEdit} uid={uid} progress={progress} onSave={() => applyAndSave((ws) => ws, 'Seguimiento actualizado.', 'seguimiento')} />}
            {activeSection === 'riesgos_bitacora' && <RisksLogPanel workspace={workspace} setWorkspace={setWorkspace} canEdit={canEdit} uid={uid} onSave={() => applyAndSave((ws) => ws, 'Riesgos y bitacora actualizados.', 'riesgos_bitacora')} />}
            {activeSection === 'reportes_cierre' && <ReportsClosePanel workspace={workspace} setWorkspace={setWorkspace} canEdit={canEdit} canClose={canClose} onSave={() => applyAndSave((ws) => ws, 'Reportes y cierre actualizados.', 'reportes_cierre')} onCloseProject={() => applyAndSave((ws) => ({ ...ws, closeout: { ...(ws.closeout || {}), closed: true, archivedAt: new Date().toISOString() } }), 'Proyecto cerrado y archivado.', 'cierre_proyecto')} />}
          </div>

          {error && <div style={{ color: '#DC2626', marginTop: 12 }}>{error}</div>}
          {okMsg && <div style={{ color: '#047857', marginTop: 12 }}>{okMsg}</div>}
          {saving && <div style={{ color: '#64748B', marginTop: 12 }}>Guardando...</div>}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={card()}>
            <b>Notificaciones internas</b>
            <div style={{ marginTop: 8, maxHeight: 240, overflow: 'auto' }}>
              {(workspace.notifications || []).slice(0, 12).map((n) => (
                <div key={n.id} style={{ borderTop: '1px solid #E2E8F0', paddingTop: 6, marginTop: 6 }}>
                  <div style={{ color: '#334155' }}>{n.text}</div>
                  <div style={{ color: '#94A3B8', fontSize: 12 }}>{n.at ? new Date(n.at).toLocaleString() : ''}</div>
                </div>
              ))}
            </div>
          </div>
          <div style={card()}>
            <b>Historial y auditoria</b>
            <div style={{ marginTop: 8, maxHeight: 320, overflow: 'auto' }}>
              {(workspace.history || []).slice(0, 20).map((h) => (
                <div key={h.id} style={{ borderTop: '1px solid #E2E8F0', paddingTop: 6, marginTop: 6 }}>
                  <div style={{ color: '#334155' }}>{h.action} - {h.detail}</div>
                  <div style={{ color: '#94A3B8', fontSize: 12 }}>{h.by?.nombre || 'Usuario'} - {h.at ? new Date(h.at).toLocaleString() : ''}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

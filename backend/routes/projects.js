const express = require('express')
const router = express.Router()
const { getProjectWorkspace, saveProjectWorkspace } = require('../services/odoo')
const { parseUsuario, canAccessClass, normalizeRole, resolveProjectContext } = require('./_access')

const STATUS_BY_KANBAN = {
  Pendiente: 'Pendiente',
  'En curso': 'En progreso',
  Hecho: 'Completada',
}

const parseProjectId = (value) => {
  const parsed = Number.parseInt(value, 10)
  if (!Number.isInteger(parsed) || parsed <= 0) throw new Error('projectId invalido')
  return parsed
}

const ensureProjectAccess = async (req, res, mode = 'read') => {
  const usuario = parseUsuario(req)
  const role = normalizeRole(usuario?.rol)
  const { clase } = await resolveProjectContext(req.params.projectId)
  const allowed = mode === 'write'
    ? (role === 'director' || (role === 'docente' && canAccessClass(usuario, clase, 'write')) || (role === 'estudiante' && canAccessClass(usuario, clase, 'read')))
    : canAccessClass(usuario, clase, 'read')
  if (!allowed) {
    res.status(403).json({ ok: false, message: 'Sin permisos' })
    return false
  }
  return true
}

router.post('/workspace-summaries', async (req, res) => {
  try {
    const usuario = parseUsuario(req)
    if (!usuario?.id) return res.status(401).json({ ok: false, message: 'Sesion requerida' })
    const projectIds = Array.isArray(req.body?.projectIds) ? req.body.projectIds : []
    const normalizedIds = projectIds
      .map((value) => Number.parseInt(value, 10))
      .filter((value) => Number.isInteger(value) && value > 0)

    const uniqueIds = Array.from(new Set(normalizedIds))
    const summaries = {}

    await Promise.all(uniqueIds.map(async (projectId) => {
      try {
        const workspace = await getProjectWorkspace(projectId)
        const deliveries = Array.isArray(workspace?.deliveries) ? workspace.deliveries : []
        const feedbackHistory = Array.isArray(workspace?.feedbackHistory) ? workspace.feedbackHistory : []
        const featuredProjects = Array.isArray(workspace?.featuredProjects) ? workspace.featuredProjects : []
        summaries[projectId] = {
          entregadas: deliveries.length,
          deliveries,
          feedbackHistory,
          featuredProjects,
        }
      } catch {
        summaries[projectId] = {
          entregadas: 0,
          deliveries: [],
          feedbackHistory: [],
          featuredProjects: [],
        }
      }
    }))

    res.json({ ok: true, summaries })
  } catch (err) {
    res.status(400).json({ ok: false, message: err.message })
  }
})

router.get('/:projectId/workspace', async (req, res) => {
  try {
    if (!(await ensureProjectAccess(req, res, 'read'))) return
    const projectId = parseProjectId(req.params.projectId)
    const workspace = await getProjectWorkspace(projectId)
    res.json({ ok: true, workspace })
  } catch (err) {
    res.status(400).json({ ok: false, message: err.message })
  }
})

router.put('/:projectId/workspace', async (req, res) => {
  try {
    if (!(await ensureProjectAccess(req, res, 'write'))) return
    const projectId = parseProjectId(req.params.projectId)
    const workspace = req.body?.workspace
    if (!workspace || typeof workspace !== 'object' || Array.isArray(workspace)) {
      throw new Error('workspace invalido')
    }
    const saved = await saveProjectWorkspace(projectId, workspace)
    res.json({ ok: true, workspace: saved })
  } catch (err) {
    res.status(400).json({ ok: false, message: err.message })
  }
})

router.put('/:projectId/phases', async (req, res) => {
  try {
    if (!(await ensureProjectAccess(req, res, 'write'))) return
    const projectId = parseProjectId(req.params.projectId)
    const phases = Array.isArray(req.body?.phases) ? req.body.phases : null
    if (!phases) throw new Error('phases invalido')
    const workspace = await getProjectWorkspace(projectId)
    workspace.phases = phases
    const saved = await saveProjectWorkspace(projectId, workspace)
    res.json({ ok: true, workspace: saved })
  } catch (err) {
    res.status(400).json({ ok: false, message: err.message })
  }
})

router.put('/:projectId/tasks', async (req, res) => {
  try {
    if (!(await ensureProjectAccess(req, res, 'write'))) return
    const projectId = parseProjectId(req.params.projectId)
    const tasks = Array.isArray(req.body?.tasks) ? req.body.tasks : null
    if (!tasks) throw new Error('tasks invalido')
    const workspace = await getProjectWorkspace(projectId)
    workspace.tasks = tasks
    const saved = await saveProjectWorkspace(projectId, workspace)
    res.json({ ok: true, workspace: saved })
  } catch (err) {
    res.status(400).json({ ok: false, message: err.message })
  }
})

router.post('/:projectId/tasks/:taskId/move', async (req, res) => {
  try {
    if (!(await ensureProjectAccess(req, res, 'write'))) return
    const projectId = parseProjectId(req.params.projectId)
    const taskId = String(req.params.taskId || '').trim()
    const status = String(req.body?.status || '').trim()
    const movedBy = req.body?.movedBy || {}
    if (!taskId) throw new Error('taskId invalido')
    if (!STATUS_BY_KANBAN[status]) throw new Error('estado invalido')

    const workspace = await getProjectWorkspace(projectId)
    const task = (workspace.tasks || []).find((item) => String(item.id) === taskId)
    if (!task) throw new Error('Tarea no encontrada')
    task.status = status
    task.updatedAt = new Date().toISOString()
    task.updatedBy = movedBy
    workspace.kanbanMoves = Array.isArray(workspace.kanbanMoves) ? workspace.kanbanMoves : []
    workspace.kanbanMoves.unshift({
      id: `move_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      taskId,
      status,
      movedAt: new Date().toISOString(),
      movedBy,
    })
    workspace.kanbanMoves = workspace.kanbanMoves.slice(0, 500)

    const phaseId = task.phaseId
    const phase = (workspace.phases || []).find((item) => String(item.id) === String(phaseId))
    if (phase && status === 'Hecho') {
      const phaseTasks = (workspace.tasks || []).filter((item) => String(item.phaseId) === String(phaseId))
      const allDone = phaseTasks.length > 0 && phaseTasks.every((item) => item.status === 'Hecho')
      if (allDone) phase.status = 'Completada'
    }
    if (phase && status === 'En curso' && phase.status === 'Pendiente') {
      phase.status = 'En progreso'
    }

    const saved = await saveProjectWorkspace(projectId, workspace)
    res.json({ ok: true, workspace: saved })
  } catch (err) {
    res.status(400).json({ ok: false, message: err.message })
  }
})

router.put('/:projectId/rubric', async (req, res) => {
  try {
    if (!(await ensureProjectAccess(req, res, 'write'))) return
    const projectId = parseProjectId(req.params.projectId)
    const rubric = req.body?.rubric
    if (!rubric || typeof rubric !== 'object') throw new Error('rubric invalido')
    const workspace = await getProjectWorkspace(projectId)
    workspace.rubric = rubric
    const saved = await saveProjectWorkspace(projectId, workspace)
    res.json({ ok: true, workspace: saved })
  } catch (err) {
    res.status(400).json({ ok: false, message: err.message })
  }
})

router.put('/:projectId/delivery', async (req, res) => {
  try {
    if (!(await ensureProjectAccess(req, res, 'write'))) return
    const projectId = parseProjectId(req.params.projectId)
    const userId = Number.parseInt(req.body?.userId, 10)
    const link = String(req.body?.link || '').trim()
    const studentName = String(req.body?.studentName || '').trim()
    const privateComment = String(req.body?.privateComment || '').trim()
    const teacherFeedback = String(req.body?.teacherFeedback || '').trim()
    const reviewStatusRaw = String(req.body?.reviewStatus || '').trim().toLowerCase()
    const rubricStatus = (req.body?.rubricStatus && typeof req.body.rubricStatus === 'object' && !Array.isArray(req.body.rubricStatus))
      ? req.body.rubricStatus
      : null
    const feedbackEvents = Array.isArray(req.body?.feedbackEvents) ? req.body.feedbackEvents : null
    const individualAssessments = (req.body?.individualAssessments && typeof req.body.individualAssessments === 'object' && !Array.isArray(req.body.individualAssessments))
      ? req.body.individualAssessments
      : null
    const gradeRaw = req.body?.grade
    const grade = gradeRaw === '' || gradeRaw === null || gradeRaw === undefined ? null : Number(gradeRaw)
    const versions = Array.isArray(req.body?.versions) ? req.body.versions : []
    if (!Number.isInteger(userId) || userId <= 0) throw new Error('userId invalido')
    if (!link && versions.length === 0) throw new Error('link o versiones requerido')

    const workspace = await getProjectWorkspace(projectId)
    workspace.deliveries = Array.isArray(workspace.deliveries) ? workspace.deliveries : []
    const existing = workspace.deliveries.find((item) => Number(item?.userId) === userId)
    const reviewStatus = ['pending', 'approved', 'returned'].includes(reviewStatusRaw)
      ? reviewStatusRaw
      : (existing?.reviewStatus || 'pending')
    const next = {
      userId,
      link,
      studentName: studentName || existing?.studentName || '',
      privateComment,
      teacherFeedback,
      reviewStatus,
      grade: Number.isFinite(grade) ? grade : (existing?.grade ?? null),
      reviewedAt: new Date().toISOString(),
      versions: versions.slice(0, 50),
      submittedAt: new Date().toISOString(),
      rubricStatus: rubricStatus || (existing?.rubricStatus && typeof existing.rubricStatus === 'object' ? existing.rubricStatus : {}),
      feedbackEvents: feedbackEvents || (Array.isArray(existing?.feedbackEvents) ? existing.feedbackEvents : []),
      individualAssessments: individualAssessments || (existing?.individualAssessments && typeof existing.individualAssessments === 'object' ? existing.individualAssessments : {}),
    }
    if (existing) {
      Object.assign(existing, next)
    } else {
      workspace.deliveries.push(next)
    }
    const saved = await saveProjectWorkspace(projectId, workspace)
    res.json({ ok: true, workspace: saved })
  } catch (err) {
    res.status(400).json({ ok: false, message: err.message })
  }
})

router.get('/:projectId/delivery/:userId/messages', async (req, res) => {
  try {
    if (!(await ensureProjectAccess(req, res, 'read'))) return
    const projectId = parseProjectId(req.params.projectId)
    const userId = Number.parseInt(req.params.userId, 10)
    if (!Number.isInteger(userId) || userId <= 0) throw new Error('userId invalido')

    const workspace = await getProjectWorkspace(projectId)
    workspace.deliveries = Array.isArray(workspace.deliveries) ? workspace.deliveries : []
    const delivery = workspace.deliveries.find((item) => Number(item?.userId) === userId)
    const messages = Array.isArray(delivery?.chatMessages) ? delivery.chatMessages : []
    res.json({ ok: true, messages })
  } catch (err) {
    res.status(400).json({ ok: false, message: err.message })
  }
})

router.post('/:projectId/delivery/:userId/messages', async (req, res) => {
  try {
    if (!(await ensureProjectAccess(req, res, 'write'))) return
    const projectId = parseProjectId(req.params.projectId)
    const userId = Number.parseInt(req.params.userId, 10)
    const authorUserId = Number.parseInt(req.body?.authorUserId, 10)
    const authorName = String(req.body?.authorName || '').trim()
    const text = String(req.body?.text || '').trim()
    if (!Number.isInteger(userId) || userId <= 0) throw new Error('userId invalido')
    if (!Number.isInteger(authorUserId) || authorUserId <= 0) throw new Error('authorUserId invalido')
    if (!text) throw new Error('texto requerido')

    const workspace = await getProjectWorkspace(projectId)
    workspace.deliveries = Array.isArray(workspace.deliveries) ? workspace.deliveries : []
    let delivery = workspace.deliveries.find((item) => Number(item?.userId) === userId)
    if (!delivery) {
      delivery = {
        userId,
        link: '',
        studentName: '',
        privateComment: '',
        versions: [],
        submittedAt: new Date().toISOString(),
        feedbackEvents: [],
        rubricStatus: {},
        chatMessages: [],
      }
      workspace.deliveries.push(delivery)
    }
    delivery.chatMessages = Array.isArray(delivery.chatMessages) ? delivery.chatMessages : []
    const message = {
      id: `msg_${Date.now()}_${Math.floor(Math.random() * 100000)}`,
      text,
      authorUserId,
      authorName: authorName || 'Usuario',
      createdAt: new Date().toISOString(),
    }
    delivery.chatMessages.push(message)
    delivery.chatMessages = delivery.chatMessages.slice(-300)

    await saveProjectWorkspace(projectId, workspace)
    res.json({ ok: true, message })
  } catch (err) {
    res.status(400).json({ ok: false, message: err.message })
  }
})

router.delete('/:projectId/delivery/:userId', async (req, res) => {
  try {
    if (!(await ensureProjectAccess(req, res, 'write'))) return
    const projectId = parseProjectId(req.params.projectId)
    const userId = Number.parseInt(req.params.userId, 10)
    if (!Number.isInteger(userId) || userId <= 0) throw new Error('userId invalido')

    const workspace = await getProjectWorkspace(projectId)
    workspace.deliveries = Array.isArray(workspace.deliveries) ? workspace.deliveries : []
    workspace.deliveries = workspace.deliveries.filter((item) => Number(item?.userId) !== userId)
    const saved = await saveProjectWorkspace(projectId, workspace)
    res.json({ ok: true, workspace: saved })
  } catch (err) {
    res.status(400).json({ ok: false, message: err.message })
  }
})

module.exports = router

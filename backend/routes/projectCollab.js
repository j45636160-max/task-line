const express = require('express')
const router = express.Router()
const {
  getProjectWorkspace,
  saveProjectWorkspace,
  sendEmailNotification,
  getUserEmailAndNameById,
} = require('../services/odoo')
const { parseUsuario, normalizeRole, canAccessClass, resolveProjectContext } = require('./_access')

const canAccessByRole = (usuario, clase, mode = 'read') => {
  const role = normalizeRole(usuario?.rol)
  if (role === 'estudiante' && mode === 'write') return canAccessClass(usuario, clase, 'read')
  if (mode === 'write') return role === 'director' || (role === 'docente' && canAccessClass(usuario, clase, 'write'))
  return canAccessClass(usuario, clase, 'read')
}

router.get('/:projectId/comments', async (req, res) => {
  try {
    const usuario = parseUsuario(req)
    const taskId = String(req.query.taskId || '').trim() || 'general'
    const { clase } = await resolveProjectContext(req.params.projectId)
    if (!canAccessByRole(usuario, clase, 'read')) return res.status(403).json({ ok: false, message: 'Sin permisos' })
    const workspace = await getProjectWorkspace(req.params.projectId)
    const taskComments = workspace.taskComments && typeof workspace.taskComments === 'object' ? workspace.taskComments : {}
    res.json({ ok: true, comments: Array.isArray(taskComments[taskId]) ? taskComments[taskId] : [] })
  } catch (err) {
    res.status(400).json({ ok: false, message: err.message })
  }
})

router.post('/:projectId/comments', async (req, res) => {
  try {
    const usuario = parseUsuario(req)
    const { clase } = await resolveProjectContext(req.params.projectId)
    if (!canAccessByRole(usuario, clase, 'write')) return res.status(403).json({ ok: false, message: 'Sin permisos' })

    const taskId = String(req.body?.taskId || '').trim() || 'general'
    const text = String(req.body?.text || '').trim()
    if (!text) return res.status(400).json({ ok: false, message: 'Comentario vacio' })

    const workspace = await getProjectWorkspace(req.params.projectId)
    if (!workspace.taskComments || typeof workspace.taskComments !== 'object') workspace.taskComments = {}
    if (!Array.isArray(workspace.taskComments[taskId])) workspace.taskComments[taskId] = []

    const comment = {
      id: `pc_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      taskId,
      text,
      author: {
        id: usuario?.id || null,
        nombre: usuario?.nombre || 'Usuario',
        rol: usuario?.rol || 'estudiante',
      },
      createdAt: new Date().toISOString(),
    }
    workspace.taskComments[taskId].push(comment)
    await saveProjectWorkspace(req.params.projectId, workspace)

    const targetTask = (workspace.tasks || []).find((task) => String(task.id) === taskId)
    const responsibleId = Number.parseInt(targetTask?.responsibleId, 10)
    const responsibleEmailField = String(targetTask?.responsibleEmail || '').trim()
    let responsibleEmail = responsibleEmailField
    let responsibleName = String(targetTask?.responsible || '').trim() || 'Responsable'

    if (!responsibleEmail && Number.isInteger(responsibleId) && responsibleId > 0) {
      const responsibleUser = await getUserEmailAndNameById(responsibleId)
      responsibleEmail = responsibleUser?.email || ''
      responsibleName = responsibleUser?.nombre || responsibleName
    }

    if (responsibleEmail) {
      await sendEmailNotification({
        to: responsibleEmail,
        subject: `Nuevo comentario en tarea ${targetTask?.name || taskId}`,
        html: `<p>Hola ${responsibleName},</p><p>${usuario?.nombre || 'Alguien'} comentó:</p><blockquote>${text}</blockquote>`,
      })
    }

    res.json({ ok: true, comment })
  } catch (err) {
    res.status(400).json({ ok: false, message: err.message })
  }
})

router.get('/:projectId/progress', async (req, res) => {
  try {
    const usuario = parseUsuario(req)
    const { clase } = await resolveProjectContext(req.params.projectId)
    if (!canAccessByRole(usuario, clase, 'read')) return res.status(403).json({ ok: false, message: 'Sin permisos' })
    const role = normalizeRole(usuario?.rol)

    const workspace = await getProjectWorkspace(req.params.projectId)
    const tasks = Array.isArray(workspace.tasks) ? workspace.tasks : []
    const done = tasks.filter((task) => task.status === 'Hecho').length
    const completionPct = tasks.length ? Math.round((done / tasks.length) * 100) : 0

    const deliveries = Array.isArray(workspace.deliveries) ? workspace.deliveries : []
    const onTime = deliveries.filter((item) => item.onTime === true).length
    const late = deliveries.filter((item) => item.onTime === false).length

    let groupPerformance = Array.isArray(workspace.groupPerformance) ? workspace.groupPerformance : []
    if (!groupPerformance.length) {
      const criteria = workspace?.rubric?.criteria || []
      const scores = workspace?.rubric?.evaluation?.scores || {}
      const avg = criteria.length
        ? Math.round(criteria.reduce((sum, c) => sum + Number(c.levels?.[scores[c.id]] || 0), 0) / criteria.length)
        : 0
      groupPerformance = [{ group: 'General', score: avg }]
    }

    const response = {
      completionPct,
      deliverables: { onTime, late },
      groupPerformance,
    }

    if (role === 'estudiante') {
      const ownGroup = String(usuario?.grupo || '').trim()
      response.groupPerformance = ownGroup
        ? groupPerformance.filter((item) => String(item.group || '').trim() === ownGroup)
        : groupPerformance.slice(0, 1)
    }

    res.json({ ok: true, progress: response })
  } catch (err) {
    res.status(400).json({ ok: false, message: err.message })
  }
})

module.exports = router

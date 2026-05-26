const express = require('express')
const router = express.Router()
const fs = require('fs')
const path = require('path')
const { listAssignments, createAssignment, updateAssignment, deleteAssignment, listClasses } = require('../services/odoo')
const { parseUsuario, canAccessClass, normalizeRole, resolveClassByAssignmentId } = require('./_access')

const FEED_FILE = path.join(__dirname, '..', 'data', 'feed.json')

const readFeedEntries = () => {
  try {
    const raw = fs.readFileSync(FEED_FILE, 'utf8')
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

const writeFeedEntries = (entries) => {
  const dir = path.dirname(FEED_FILE)
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true })
  }
  fs.writeFileSync(FEED_FILE, JSON.stringify(entries, null, 2), 'utf8')
}

const appendAssignmentFeedEntry = ({ classId, assignmentId, assignmentName, teacherName }) => {
  const now = new Date().toISOString()
  const nextEntry = {
    id: `feed_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    type: 'assignment_created',
    classId: Number.parseInt(classId, 10) || null,
    assignmentId: Number.parseInt(assignmentId, 10) || null,
    assignmentName: String(assignmentName || '').trim() || 'Tarea sin titulo',
    teacherName: String(teacherName || '').trim() || 'Profesor',
    message: `${String(teacherName || '').trim() || 'Profesor'} ha publicado una nueva tarea: ${String(assignmentName || '').trim() || 'Tarea sin titulo'}`,
    createdAt: now,
  }
  const feed = readFeedEntries()
  feed.unshift(nextEntry)
  writeFeedEntries(feed.slice(0, 500))
}

router.get('/', async (req, res) => {
  try {
    const usuario = parseUsuario(req)
    const classId = parseInt(req.query.classId, 10)
    const moduleId = req.query.moduleId ? parseInt(req.query.moduleId, 10) : null
    if (!classId) {
      return res.status(400).json({ ok: false, message: 'classId requerido' })
    }
    const clases = await listClasses()
    const clase = (clases || []).find((item) => Number(item.id) === classId)
    if (!clase) return res.status(404).json({ ok: false, message: 'Clase no encontrada' })
    if (!canAccessClass(usuario, clase, 'read')) return res.status(403).json({ ok: false, message: 'Sin permisos' })
    const trabajos = await listAssignments(classId, moduleId)
    res.json({ ok: true, trabajos })
  } catch (err) {
    res.status(500).json({ ok: false, message: err.message })
  }
})

router.post('/', async (req, res) => {
  try {
    const usuario = parseUsuario(req)
    const data = req.body
    const classId = Number.parseInt(data?.class_id, 10)
    const clases = await listClasses()
    const clase = (clases || []).find((item) => Number(item.id) === classId)
    if (!clase) return res.status(404).json({ ok: false, message: 'Clase no encontrada' })
    const role = normalizeRole(usuario?.rol)
    const canWrite = role === 'director' || (role === 'docente' && canAccessClass(usuario, clase, 'write'))
    if (!canWrite) return res.status(403).json({ ok: false, message: 'Sin permisos para crear tareas' })
    const id = await createAssignment(data)
    appendAssignmentFeedEntry({
      classId: data?.class_id,
      assignmentId: id,
      assignmentName: data?.name,
      teacherName: data?.teacher_name || data?.autorName || data?.teacherName,
    })
    res.json({ ok: true, id })
  } catch (err) {
    console.error('[assignments.create] error:', err?.message)
    res.status(400).json({ ok: false, message: err.message })
  }
})

router.put('/:id', async (req, res) => {
  try {
    const usuario = parseUsuario(req)
    const classId = Number.parseInt(req.body?.class_id, 10)
    const clases = await listClasses()
    const clase = (clases || []).find((item) => Number(item.id) === classId)
    if (!clase) return res.status(404).json({ ok: false, message: 'Clase no encontrada' })
    const role = normalizeRole(usuario?.rol)
    const canWrite = role === 'director' || (role === 'docente' && canAccessClass(usuario, clase, 'write'))
    if (!canWrite) return res.status(403).json({ ok: false, message: 'Sin permisos para actualizar tareas' })
    const id = parseInt(req.params.id, 10)
    await updateAssignment(id, req.body)
    res.json({ ok: true })
  } catch (err) {
    res.status(400).json({ ok: false, message: err.message })
  }
})

router.delete('/:id', async (req, res) => {
  try {
    const usuario = parseUsuario(req)
    const role = normalizeRole(usuario?.rol)
    const classId = Number.parseInt(req.query?.classId || req.body?.classId, 10)
    const id = parseInt(req.params.id, 10)
    let clase = null
    if (classId) {
      const clases = await listClasses()
      clase = (clases || []).find((item) => Number(item.id) === classId) || null
    } else {
      clase = await resolveClassByAssignmentId(id)
    }
    if (!clase && role !== 'director') return res.status(404).json({ ok: false, message: 'Clase no encontrada' })
    if (clase) {
      const canWrite = role === 'director' || (role === 'docente' && canAccessClass(usuario, clase, 'write'))
      if (!canWrite) return res.status(403).json({ ok: false, message: 'Sin permisos para eliminar tareas' })
    }
    await deleteAssignment(id)
    res.json({ ok: true })
  } catch (err) {
    res.status(400).json({ ok: false, message: err.message })
  }
})

module.exports = router

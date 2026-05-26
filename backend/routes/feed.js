const express = require('express')
const fs = require('fs')
const path = require('path')
const { listClasses } = require('../services/odoo')
const { parseUsuario, canAccessClass, normalizeRole } = require('./_access')

const router = express.Router()
const FEED_FILE = path.join(__dirname, '..', 'data', 'feed.json')

const readEntries = () => {
  try {
    const raw = fs.readFileSync(FEED_FILE, 'utf8')
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

const writeEntries = (entries) => {
  const dir = path.dirname(FEED_FILE)
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true })
  }
  fs.writeFileSync(FEED_FILE, JSON.stringify(entries, null, 2), 'utf8')
}

router.get('/', async (req, res) => {
  try {
    const usuario = parseUsuario(req)
    const classId = Number.parseInt(req.query.classId, 10)
    if (!classId) return res.status(400).json({ ok: false, message: 'classId requerido' })
    const clases = await listClasses()
    const clase = (clases || []).find((item) => Number(item.id) === classId)
    if (!clase) return res.status(404).json({ ok: false, message: 'Clase no encontrada' })
    if (!canAccessClass(usuario, clase, 'read')) return res.status(403).json({ ok: false, message: 'Sin permisos' })
    const entries = readEntries()
    const filtered = entries.filter((item) => Number.parseInt(item?.classId, 10) === classId)
    res.json({ ok: true, entries: filtered })
  } catch (err) {
    res.status(500).json({ ok: false, message: err.message })
  }
})

router.post('/', async (req, res) => {
  try {
    const usuario = parseUsuario(req)
    const role = normalizeRole(usuario?.rol)
    if (role !== 'docente' && role !== 'director') return res.status(403).json({ ok: false, message: 'Sin permisos' })
  const { type, classId, assignmentId, assignmentName, teacherName, message } = req.body || {}
    const parsedClassId = Number.parseInt(classId, 10)
    const clases = await listClasses()
    const clase = (clases || []).find((item) => Number(item.id) === parsedClassId)
    if (!clase) return res.status(404).json({ ok: false, message: 'Clase no encontrada' })
    if (!canAccessClass(usuario, clase, 'write') && role !== 'director') return res.status(403).json({ ok: false, message: 'Sin permisos' })
  const entry = {
    id: `feed_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    type: String(type || 'notice'),
    classId: Number.parseInt(classId, 10) || null,
    assignmentId: Number.parseInt(assignmentId, 10) || null,
    assignmentName: String(assignmentName || '').trim() || 'Tarea sin titulo',
    teacherName: String(teacherName || '').trim() || 'Profesor',
    message: String(message || '').trim() || 'Nueva publicacion',
    createdAt: new Date().toISOString(),
  }

  const entries = readEntries()
  entries.unshift(entry)
  writeEntries(entries.slice(0, 500))

    res.json({ ok: true, entry })
  } catch (err) {
    res.status(400).json({ ok: false, message: err.message })
  }
})

module.exports = router

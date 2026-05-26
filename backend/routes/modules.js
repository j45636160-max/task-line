const express = require('express')
const router = express.Router()
const { listModules, createModule, updateModule, deleteModule, listClasses } = require('../services/odoo')
const { parseUsuario, canAccessClass, normalizeRole, resolveClassByModuleId } = require('./_access')

router.get('/', async (req, res) => {
  try {
    const classId = req.query.classId ? parseInt(req.query.classId, 10) : null
    if (!classId) return res.status(400).json({ ok: false, message: 'classId requerido' })
    const usuario = parseUsuario(req)
    const clases = await listClasses()
    const clase = (clases || []).find((item) => Number(item.id) === Number(classId))
    if (!clase) return res.status(404).json({ ok: false, message: 'Clase no encontrada' })
    if (!canAccessClass(usuario, clase, 'read')) return res.status(403).json({ ok: false, message: 'Sin permisos' })
    const modulos = await listModules(classId || null)
    res.json({ ok: true, modulos })
  } catch (err) {
    res.status(500).json({ ok: false, message: err.message })
  }
})

router.post('/', async (req, res) => {
  try {
    const usuario = parseUsuario(req)
    const data = req.body
    if (!data?.class_id) {
      return res.status(400).json({ ok: false, message: 'class_id requerido' })
    }
    if (!String(data?.name || '').trim()) {
      return res.status(400).json({ ok: false, message: 'name requerido' })
    }
    const clases = await listClasses()
    const clase = (clases || []).find((item) => Number(item.id) === Number(data.class_id))
    if (!clase) return res.status(404).json({ ok: false, message: 'Clase no encontrada' })
    const role = normalizeRole(usuario?.rol)
    const canWrite = role === 'director' || (role === 'docente' && canAccessClass(usuario, clase, 'write'))
    if (!canWrite) return res.status(403).json({ ok: false, message: 'Sin permisos para crear modulos' })
    const id = await createModule(data)
    res.json({ ok: true, id })
  } catch (err) {
    res.status(400).json({ ok: false, message: err.message })
  }
})

router.put('/:id', async (req, res) => {
  try {
    const usuario = parseUsuario(req)
    const classId = Number.parseInt(req.body?.class_id, 10)
    if (!classId) return res.status(400).json({ ok: false, message: 'class_id requerido' })
    const clases = await listClasses()
    const clase = (clases || []).find((item) => Number(item.id) === classId)
    if (!clase) return res.status(404).json({ ok: false, message: 'Clase no encontrada' })
    const role = normalizeRole(usuario?.rol)
    const canWrite = role === 'director' || (role === 'docente' && canAccessClass(usuario, clase, 'write'))
    if (!canWrite) return res.status(403).json({ ok: false, message: 'Sin permisos para actualizar modulos' })
    const id = parseInt(req.params.id, 10)
    await updateModule(id, req.body || {})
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
      clase = await resolveClassByModuleId(id)
    }
    if (!clase && role !== 'director') return res.status(404).json({ ok: false, message: 'Clase no encontrada' })
    const canWrite = role === 'director' || (role === 'docente' && canAccessClass(usuario, clase, 'write'))
    if (!canWrite) return res.status(403).json({ ok: false, message: 'Sin permisos para eliminar modulos' })
    await deleteModule(id)
    res.json({ ok: true })
  } catch (err) {
    res.status(400).json({ ok: false, message: err.message })
  }
})

module.exports = router

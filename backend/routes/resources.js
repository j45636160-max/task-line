const express = require('express')
const router = express.Router()
const { listClassResources, createClassResource, deleteClassResource, listClasses } = require('../services/odoo')
const { parseUsuario, normalizeRole, canAccessClass } = require('./_access')

router.get('/class/:classId', async (req, res) => {
  try {
    const classId = Number.parseInt(req.params.classId, 10)
    const usuario = parseUsuario(req)
    const clases = await listClasses()
    const clase = (clases || []).find((item) => Number(item.id) === classId)
    if (!clase) return res.status(404).json({ ok: false, message: 'Clase no encontrada' })
    if (!canAccessClass(usuario, clase, 'read')) return res.status(403).json({ ok: false, message: 'Sin permisos para ver recursos' })
    const resources = await listClassResources(classId)
    res.json({ ok: true, resources })
  } catch (err) {
    res.status(400).json({ ok: false, message: err.message })
  }
})

router.post('/class/:classId', async (req, res) => {
  try {
    const classId = Number.parseInt(req.params.classId, 10)
    const usuario = parseUsuario(req)
    const clases = await listClasses()
    const clase = (clases || []).find((item) => Number(item.id) === classId)
    if (!clase) return res.status(404).json({ ok: false, message: 'Clase no encontrada' })
    if (!canAccessClass(usuario, clase, 'write')) return res.status(403).json({ ok: false, message: 'Sin permisos para subir recursos' })
    const id = await createClassResource({ classId, file: req.body?.file, category: req.body?.category })
    res.json({ ok: true, id })
  } catch (err) {
    res.status(400).json({ ok: false, message: err.message })
  }
})

router.delete('/:resourceId', async (req, res) => {
  try {
    const usuario = parseUsuario(req)
    const role = normalizeRole(usuario?.rol)
    if (role !== 'director' && role !== 'docente') {
      return res.status(403).json({ ok: false, message: 'Sin permisos para eliminar recursos' })
    }
    if (role === 'docente') {
      const classId = Number.parseInt(req.query?.classId || req.body?.classId, 10)
      if (!classId) return res.status(400).json({ ok: false, message: 'classId requerido' })
      const clases = await listClasses()
      const clase = (clases || []).find((item) => Number(item.id) === classId)
      if (!clase) return res.status(404).json({ ok: false, message: 'Clase no encontrada' })
      if (!canAccessClass(usuario, clase, 'write')) return res.status(403).json({ ok: false, message: 'Sin permisos para eliminar recursos de este taller' })
    }
    await deleteClassResource(req.params.resourceId)
    res.json({ ok: true })
  } catch (err) {
    res.status(400).json({ ok: false, message: err.message })
  }
})

module.exports = router

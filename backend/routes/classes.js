const express = require('express')
const router = express.Router()
const { listClasses, createClass, updateClass, deleteClass } = require('../services/odoo')
const { parseUsuario, filterClassesForUser, normalizeRole, canAccessClass } = require('./_access')

router.get('/', async (req, res) => {
  try {
    const clases = await listClasses()
    const visible = clases || []
    res.json({ ok: true, clases: visible })
  } catch (err) {
    res.status(500).json({ ok: false, message: err.message })
  }
})

router.post('/', async (req, res) => {
  try {
    const usuario = parseUsuario(req)
    const role = normalizeRole(usuario?.rol)
    if (role !== 'director') return res.status(403).json({ ok: false, message: 'Solo director puede crear talleres' })
    const data = req.body
    const id = await createClass(data)
    const clases = await listClasses()
    const created = (clases || []).find((item) => Number(item.id) === Number(id))
    res.json({ ok: true, id, class_code: created?.class_code || '' })
  } catch (err) {
    res.status(400).json({ ok: false, message: err.message })
  }
})

router.put('/:id', async (req, res) => {
  try {
    const usuario = parseUsuario(req)
    const id = parseInt(req.params.id, 10)
    const clases = await listClasses()
    const clase = (clases || []).find((item) => Number(item.id) === id)
    if (!clase) return res.status(404).json({ ok: false, message: 'Clase no encontrada' })
    const role = normalizeRole(usuario?.rol)
    const canWrite = role === 'director' || (role === 'docente' && canAccessClass(usuario, clase, 'write'))
    if (!canWrite) return res.status(403).json({ ok: false, message: 'Sin permisos para actualizar este taller' })
    await updateClass(id, req.body)
    res.json({ ok: true })
  } catch (err) {
    res.status(400).json({ ok: false, message: err.message })
  }
})

router.delete('/:id', async (req, res) => {
  try {
    const usuario = parseUsuario(req)
    const role = normalizeRole(usuario?.rol)
    if (role !== 'director') return res.status(403).json({ ok: false, message: 'Solo director puede eliminar talleres' })
    const id = parseInt(req.params.id, 10)
    await deleteClass(id)
    res.json({ ok: true })
  } catch (err) {
    res.status(400).json({ ok: false, message: err.message })
  }
})

module.exports = router

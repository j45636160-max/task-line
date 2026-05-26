const express = require('express')
const router = express.Router()
const { listClasses, listAssignments, getProjectWorkspace } = require('../services/odoo')
const { parseUsuario } = require('./_access')

router.get('/', async (req, res) => {
  try {
    const usuario = parseUsuario(req)
    if (!usuario?.id) return res.status(401).json({ ok: false, message: 'Sesion requerida' })

    const clases = await listClasses()
    const allItems = []

    for (const clase of (clases || [])) {
      const assignments = await listAssignments(clase.id)
      for (const assignment of (assignments || [])) {
        let workspace = null
        try {
          workspace = await getProjectWorkspace(assignment.id)
        } catch {
          workspace = null
        }
        const featured = Array.isArray(workspace?.featuredProjects) ? workspace.featuredProjects : []
        featured.forEach((item, idx) => {
          allItems.push({
            id: item?.id || `feat_${assignment.id}_${idx}`,
            projectId: item?.projectId || assignment.id,
            name: item?.name || assignment?.name || 'Proyecto',
            team: item?.team || 'Equipo',
            tech: item?.tech || 'Sin ficha tecnica',
            className: item?.className || clase?.name || '',
            teacherName: item?.teacherName || clase?.teacher_name || '',
            grade: item?.grade ?? null,
            reviewStatus: item?.reviewStatus || 'pending',
            createdAt: item?.createdAt || '',
          })
        })
      }
    }

    allItems.sort((a, b) => String(b?.createdAt || '').localeCompare(String(a?.createdAt || '')))
    res.json({ ok: true, items: allItems })
  } catch (err) {
    res.status(500).json({ ok: false, message: err.message })
  }
})

module.exports = router

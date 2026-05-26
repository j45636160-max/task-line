const { listClasses, listAssignments, listModules } = require('../services/odoo')

const normalizeRole = (value) => String(value || '').trim().toLowerCase()
const normalizeEmail = (value) => String(value || '').trim().toLowerCase()

const parseUsuario = (req) => {
  const raw =
    req.body?.usuario ||
    req.query?.usuario ||
    req.headers?.['x-sync-user'] ||
    req.headers?.['x-sync-usuario']
  if (!raw) return null
  if (typeof raw === 'object') return raw
  try { return JSON.parse(String(raw)) } catch { return null }
}

const canAccessClass = (usuario, clase, mode = 'read') => {
  const role = normalizeRole(usuario?.rol)
  if (role === 'director') return true
  if (role === 'docente') {
    const userId = Number.parseInt(usuario?.id, 10)
    const teacherId = Number.parseInt(clase?.teacher_user_id, 10)
    if (!Number.isInteger(userId) || userId <= 0) return false
    if (!Number.isInteger(teacherId) || teacherId <= 0) return false
    return userId === teacherId
  }
  if (role === 'estudiante') {
    if (mode === 'write') return false
    const email = normalizeEmail(usuario?.email)
    const students = Array.isArray(clase?.students) ? clase.students : []
    return Boolean(email) && students.some((student) => normalizeEmail(student?.email) === email)
  }
  return false
}

const filterClassesForUser = (usuario, clases) => {
  const source = Array.isArray(clases) ? clases : []
  return source.filter((clase) => canAccessClass(usuario, clase, 'read'))
}

const resolveProjectContext = async (projectId) => {
  const targetProjectId = Number.parseInt(projectId, 10)
  if (!Number.isInteger(targetProjectId) || targetProjectId <= 0) throw new Error('projectId invalido')
  const clases = await listClasses()
  for (const clase of (clases || [])) {
    const assignments = await listAssignments(clase.id)
    const assignment = (assignments || []).find((item) => Number(item.id) === targetProjectId)
    if (assignment) return { clase, assignment }
  }
  throw new Error('Proyecto/tarea no encontrado')
}

const resolveClassByAssignmentId = async (assignmentId) => {
  const targetId = Number.parseInt(assignmentId, 10)
  if (!Number.isInteger(targetId) || targetId <= 0) return null
  const clases = await listClasses()
  for (const clase of (clases || [])) {
    const assignments = await listAssignments(clase.id)
    if ((assignments || []).some((item) => Number(item?.id) === targetId)) return clase
  }
  return null
}

const resolveClassByModuleId = async (moduleId) => {
  const targetId = Number.parseInt(moduleId, 10)
  if (!Number.isInteger(targetId) || targetId <= 0) return null
  const clases = await listClasses()
  for (const clase of (clases || [])) {
    const modules = await listModules(clase.id)
    if ((modules || []).some((item) => Number(item?.id) === targetId)) return clase
  }
  return null
}

module.exports = {
  parseUsuario,
  normalizeRole,
  canAccessClass,
  filterClassesForUser,
  resolveProjectContext,
  resolveClassByAssignmentId,
  resolveClassByModuleId,
}

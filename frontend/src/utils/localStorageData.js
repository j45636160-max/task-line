const CATALOGO_KEY = 'catalogo_proyectos'
const GROUP_PREFIX = 'grupos_trabajo_'

const safeParse = (value, fallback) => {
  if (!value) return fallback
  try {
    return JSON.parse(value)
  } catch {
    return fallback
  }
}

export const readJson = (key, fallback = null) => {
  if (typeof window === 'undefined') return fallback
  return safeParse(localStorage.getItem(key), fallback)
}

export const writeJson = (key, value) => {
  if (typeof window === 'undefined') return
  localStorage.setItem(key, JSON.stringify(value))
}

export const getCatalogoProyectos = () => {
  const data = readJson(CATALOGO_KEY, [])
  return Array.isArray(data) ? data : []
}

export const saveCatalogoProyectos = (projects) => {
  writeJson(CATALOGO_KEY, Array.isArray(projects) ? projects : [])
}

export const getGroupStorageEntries = () => {
  if (typeof window === 'undefined') return []

  const entries = []
  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i)
    if (!key || !key.startsWith(GROUP_PREFIX)) continue

    const trabajoId = key.slice(GROUP_PREFIX.length)
    const rawGroups = readJson(key, [])
    const groups = Array.isArray(rawGroups) ? rawGroups : []

    entries.push({ key, trabajoId, groups })
  }

  return entries
}

export const buildGroupRef = (trabajoId, groupId) => `${trabajoId}::${groupId}`

export const parseGroupRef = (groupRef) => {
  const [trabajoId, groupId] = String(groupRef || '').split('::')
  return { trabajoId: trabajoId || '', groupId: groupId || '' }
}

export const getAllStoredGroups = () => {
  const options = []

  getGroupStorageEntries().forEach(({ trabajoId, groups }) => {
    groups.forEach((group) => {
      const groupId = String(group?.id || '')
      if (!groupId) return

      const integrantes = Array.isArray(group?.integrantes)
        ? group.integrantes.map((item) => ({
          id: String(item?.id || item?.nombre || ''),
          nombre: item?.nombre || 'Estudiante',
          rol: item?.rol || 'Desarrollo',
        }))
        : []

      options.push({
        ref: buildGroupRef(trabajoId, groupId),
        trabajoId,
        groupId,
        nombre: group?.nombre || `Grupo ${groupId}`,
        integrantes,
      })
    })
  })

  return options
}

export const getGroupMembersFromProject = (project) => {
  if (!project) return []

  if (Array.isArray(project.grupoIntegrantes) && project.grupoIntegrantes.length > 0) {
    return project.grupoIntegrantes
  }

  const { trabajoId, groupId } = parseGroupRef(project.grupoRef)
  if (!trabajoId || !groupId) return []

  const groups = readJson(`${GROUP_PREFIX}${trabajoId}`, [])
  const group = Array.isArray(groups) ? groups.find((item) => String(item?.id) === String(groupId)) : null

  return Array.isArray(group?.integrantes) ? group.integrantes : []
}

export const getFasesKey = (projectId) => `fases_${projectId}`

export const getTareasKey = (projectId, fase) => `tareas_${projectId}_${fase}`

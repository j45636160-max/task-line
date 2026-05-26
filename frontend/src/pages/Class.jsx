import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { createAssignment, deleteAssignment, getAssignments, getFeedEntries, getProjectWorkspace, updateAssignment, updateProjectWorkspace } from '../api/odoo'
import { DEFAULT_THEME_COLOR, normalizeThemeColor, getContrastTextColor } from '../utils/classTheme'
import { createNotification } from '../utils/notifications'
import { useAuth } from '../context/AuthContext'

const GROUP_ROLES = ['Lider', 'Documentacion', 'Desarrollo']
const createEmptyGroupForm = () => ({
  nombre: '',
  selected: {},
  roles: {},
})

const pickRandomItem = (items) => {
  if (!Array.isArray(items) || items.length === 0) return null
  return items[Math.floor(Math.random() * items.length)] || null
}

const normalizeRolesWithSingleLeader = (selectedIds, incomingRoles = {}) => {
  const normalized = {}
  const ids = Array.isArray(selectedIds) ? selectedIds : []
  const leaderCandidates = ids.filter((id) => incomingRoles?.[id] === 'Lider')
  const resolvedLeaderId = leaderCandidates[0] || pickRandomItem(ids)

  ids.forEach((id) => {
    if (id === resolvedLeaderId) {
      normalized[id] = 'Lider'
      return
    }
    const current = incomingRoles?.[id]
    normalized[id] = current && current !== 'Lider' ? current : 'Desarrollo'
  })

  return normalized
}

const toStorageGroup = (group) => ({
  id: String(group?.id || ''),
  nombre: group?.nombre || 'Grupo',
  integrantes: Array.isArray(group?.integrantes) ? group.integrantes.map((item) => ({
    id: String(item?.id || ''),
    nombre: item?.nombre || 'Estudiante',
    rol: item?.rol || 'Desarrollo',
  })) : [],
})

const getGrupoStorageKey = (trabajoId) => `grupos_trabajo_${trabajoId}`
const ENTREGABLES_MARKER = '[ENTREGABLES_JSON]'
const RUBRICA_MARKER = '[RUBRICA_JSON]'
const RUBRICA_TEMPLATE_MARKER = '[RUBRICA_TEMPLATE_JSON]'
const createCriteriaColumn = (index) => ({ id: `col_${Date.now()}_${index}`, name: `Criterio ${index}` })
const createCriteriaRow = (index, columnCount = 2) => ({
  id: `row_${Date.now()}_${index}`,
  name: `Nivel ${index}`,
  points: '',
  cells: Array.from({ length: columnCount }, () => ''),
})
const createCriteriaTemplateDraft = () => {
  const columns = [createCriteriaColumn(1), createCriteriaColumn(2)]
  const rows = [createCriteriaRow(1, columns.length), createCriteriaRow(2, columns.length)]
  return { title: 'Matriz de evaluacion del proyecto', columns, rows }
}
const getEntregaVersionKey = (trabajoId, userId = 'global') => `entregas_versionadas_${trabajoId}_${userId}`
const DELIVERY_CONTEXT_KEY = 'sync_lab_delivery_context'
const isNumericId = (value) => /^\d+$/.test(String(value || '').trim())
const isInvalidAvatarEndpoint = (url) => /\/api\/auth\/avatar\/(?!\d+$)[^/]+$/i.test(String(url || '').trim())
const toNumericUserId = (value) => {
  const raw = String(value || '').trim()
  if (!raw) return null
  if (/^\d+$/.test(raw)) {
    const asNumber = Number.parseInt(raw, 10)
    return Number.isInteger(asNumber) && asNumber > 0 ? asNumber : null
  }
  const tailDigits = raw.match(/(\d+)$/)
  if (!tailDigits) return null
  const asNumber = Number.parseInt(tailDigits[1], 10)
  return Number.isInteger(asNumber) && asNumber > 0 ? asNumber : null
}

const getFileExtension = (fileName = '') => {
  const name = String(fileName || '').trim()
  const index = name.lastIndexOf('.')
  if (index < 0) return ''
  return name.slice(index + 1).toLowerCase()
}

const getFileTypeIcon = (fileName = '', mimeType = '') => {
  const ext = getFileExtension(fileName)
  const mime = String(mimeType || '').toLowerCase()

  if (['xls', 'xlsx', 'csv'].includes(ext) || mime.includes('spreadsheet') || mime.includes('excel')) return '[XLS]'
  if (['pbix', 'pbit'].includes(ext)) return '[PBI]'
  if (['doc', 'docx'].includes(ext) || mime.includes('word')) return '[DOC]'
  if (ext === 'pdf' || mime.includes('pdf')) return '[PDF]'
  if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg'].includes(ext) || mime.startsWith('image/')) return '[IMG]'
  if (['mp4', 'mov', 'avi', 'mkv', 'webm', 'wmv', 'm4v'].includes(ext) || mime.startsWith('video/')) return '[VID]'
  if (['ppt', 'pptx'].includes(ext) || mime.includes('presentation')) return '[PPT]'
  if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)) return '[ZIP]'
  if (['txt', 'md', 'json', 'xml', 'yml', 'yaml', 'js', 'jsx', 'ts', 'tsx', 'py', 'java', 'sql'].includes(ext)) return '[TXT]'
  return '[FILE]'
}

const getFileTypeVisual = (fileName = '', mimeType = '') => {
  const code = getFileTypeIcon(fileName, mimeType)
  if (code === '[DOC]') return { label: 'Word', icon: 'W', bg: 'bg-blue-100', fg: 'text-blue-700' }
  if (code === '[PDF]') return { label: 'PDF', icon: 'PDF', bg: 'bg-red-100', fg: 'text-red-700' }
  if (code === '[XLS]') return { label: 'Excel', icon: 'X', bg: 'bg-emerald-100', fg: 'text-emerald-700' }
  if (code === '[PBI]') return { label: 'Power BI', icon: 'BI', bg: 'bg-amber-100', fg: 'text-amber-700' }
  if (code === '[PPT]') return { label: 'PowerPoint', icon: 'P', bg: 'bg-orange-100', fg: 'text-orange-700' }
  if (code === '[IMG]') return { label: 'Imagen', icon: 'IMG', bg: 'bg-fuchsia-100', fg: 'text-fuchsia-700' }
  if (code === '[VID]') return { label: 'Video', icon: 'VID', bg: 'bg-violet-100', fg: 'text-violet-700' }
  if (code === '[ZIP]') return { label: 'Comprimido', icon: 'ZIP', bg: 'bg-slate-200', fg: 'text-slate-700' }
  if (code === '[TXT]') return { label: 'Texto', icon: 'TXT', bg: 'bg-cyan-100', fg: 'text-cyan-700' }
  return { label: 'Archivo', icon: 'FILE', bg: 'bg-slate-100', fg: 'text-slate-700' }
}

const readGroupsFromStorage = (trabajoId) => {
  if (!trabajoId || typeof window === 'undefined') return []
  try {
    const raw = localStorage.getItem(getGrupoStorageKey(trabajoId))
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed.map(toStorageGroup) : []
  } catch {
    return []
  }
}

const saveGroupsToStorage = (trabajoId, groups) => {
  if (!trabajoId || typeof window === 'undefined') return
  localStorage.setItem(getGrupoStorageKey(trabajoId), JSON.stringify((groups || []).map(toStorageGroup)))
}

const getGroupForStudent = (trabajoId, studentId) => {
  const sid = Number.parseInt(studentId, 10)
  if (!trabajoId || !Number.isInteger(sid) || sid <= 0) return null
  const groups = readGroupsFromStorage(trabajoId)
  return groups.find((group) => (group?.integrantes || []).some((member) => Number.parseInt(member?.id, 10) === sid)) || null
}

const getGroupMembersForStudent = (trabajoId, studentId) => {
  const group = getGroupForStudent(trabajoId, studentId)
  return Array.isArray(group?.integrantes) ? group.integrantes : []
}

const readVersionedDeliveries = (trabajoId, userId = 'global') => {
  if (!trabajoId || typeof window === 'undefined') return {}
  try {
    const raw = localStorage.getItem(getEntregaVersionKey(trabajoId, userId))
    const parsed = raw ? JSON.parse(raw) : {}
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
  } catch {
    return {}
  }
}

const saveVersionedDeliveries = (trabajoId, payload, userId = 'global') => {
  if (!trabajoId || typeof window === 'undefined') return
  const safe = payload && typeof payload === 'object' ? payload : {}
  try {
    // Conserva los adjuntos para que docente y estudiante puedan abrir versiones previas.
    localStorage.setItem(getEntregaVersionKey(trabajoId, userId), JSON.stringify(safe))
  } catch {
    // Si storage esta lleno, no bloqueamos la entrega.
  }
}

const clearLegacyVersionedDeliveryKeys = () => {
  if (typeof window === 'undefined') return
  try {
    const keysToDelete = []
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i)
      if (!key) continue
      if (/^entregas_versionadas_\d+$/.test(key)) keysToDelete.push(key)
    }
    keysToDelete.forEach((key) => localStorage.removeItem(key))
  } catch {
    // noop
  }
}

const extractDeliverablesFromComments = (comments) => {
  const raw = String(comments || '')
  const markerLine = raw
    .split('\n')
    .map((line) => String(line || '').trim())
    .find((line) => line.startsWith(ENTREGABLES_MARKER))
  if (!markerLine) return []
  const jsonPart = markerLine.slice(ENTREGABLES_MARKER.length).trim()
  if (!jsonPart) return []
  try {
    const parsed = JSON.parse(jsonPart)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

const extractRubricaFromComments = (comments) => {
  const raw = String(comments || '')
  const markerLine = raw
    .split('\n')
    .map((line) => String(line || '').trim())
    .find((line) => line.startsWith(RUBRICA_MARKER))
  if (!markerLine) return []
  const jsonPart = markerLine.slice(RUBRICA_MARKER.length).trim()
  if (!jsonPart) return []
  try {
    const parsed = JSON.parse(jsonPart)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

const extractRubricaTemplateFromComments = (comments) => {
  const raw = String(comments || '')
  const markerLine = raw
    .split('\n')
    .map((line) => String(line || '').trim())
    .find((line) => line.startsWith(RUBRICA_TEMPLATE_MARKER))
  if (!markerLine) return null
  const jsonPart = markerLine.slice(RUBRICA_TEMPLATE_MARKER.length).trim()
  if (!jsonPart) return null
  try {
    const parsed = JSON.parse(jsonPart)
    return parsed && typeof parsed === 'object' ? parsed : null
  } catch {
    return null
  }
}

const stripDeliverablesMarker = (comments) => {
  const raw = String(comments || '')
  return raw
    .split('\n')
    .filter((line) => !String(line || '').trim().startsWith(ENTREGABLES_MARKER))
    .join('\n')
    .trim()
}

const stripRubricaMarker = (comments) => {
  const raw = String(comments || '')
  return raw
    .split('\n')
    .filter((line) => {
      const text = String(line || '').trim()
      return !text.startsWith(RUBRICA_MARKER) && !text.startsWith(RUBRICA_TEMPLATE_MARKER)
    })
    .join('\n')
    .trim()
}

export default function Class({ taller, esDocente = false, modulo = null, initialOpenAssignmentId = null, initialOpenTarget = '', onConsumedInitialOpen = null }) {
  const navigate = useNavigate()
  const location = useLocation()
  const { usuario } = useAuth()
  const [avatarErrorFor, setAvatarErrorFor] = useState('')
  const [tab, setTab] = useState('tablon')
  const [trabajos, setTrabajos] = useState([])
  const [feedEntries, setFeedEntries] = useState([])
  const [cargandoTrabajos, setCargandoTrabajos] = useState(false)
  const [mostrarCrear, setMostrarCrear] = useState(false)
  const [modoEdicionTrabajoId, setModoEdicionTrabajoId] = useState(null)
  const [formTrabajo, setFormTrabajo] = useState({
    name: '',
    problema: '',
    objetivos: '',
    alcance: '',
    criteriosEvaluacion: '',
    comentarios: '',
    puntos: '100',
    fechaEntrega: '',
  })
  const [gruposCrear, setGruposCrear] = useState([])
  const [mostrarFormGrupoCrear, setMostrarFormGrupoCrear] = useState(false)
  const [formGrupoCrear, setFormGrupoCrear] = useState(createEmptyGroupForm())
  const [errorGrupoCrear, setErrorGrupoCrear] = useState('')
  const [archivos, setArchivos] = useState([])
  const [errorTrabajo, setErrorTrabajo] = useState('')
  const [cargandoCrear, setCargandoCrear] = useState(false)
  const [asignarPor, setAsignarPor] = useState('separado')
  const [mostrarAsignarPorOpciones, setMostrarAsignarPorOpciones] = useState(false)
  const [mostrarPopupGruposCrear, setMostrarPopupGruposCrear] = useState(false)
  const [mostrarSelectorEstudiantesGrupo, setMostrarSelectorEstudiantesGrupo] = useState(false)
  const [formGrupoPopup, setFormGrupoPopup] = useState(createEmptyGroupForm())
  const [errorGrupoPopup, setErrorGrupoPopup] = useState('')
  const [entregablesCrear, setEntregablesCrear] = useState([])
  const [mostrarRubricaCrear, setMostrarRubricaCrear] = useState(false)
  const [rubricaCrear, setRubricaCrear] = useState([])
  const [criteriaTemplate, setCriteriaTemplate] = useState(createCriteriaTemplateDraft)
  const [draftGithubLinks, setDraftGithubLinks] = useState({})
  const [draftFilesByTrabajo, setDraftFilesByTrabajo] = useState({})
  const [versionedDeliveriesByTrabajo, setVersionedDeliveriesByTrabajo] = useState({})
  const [workspaceSummaryByTrabajo, setWorkspaceSummaryByTrabajo] = useState({})
  const [workspaceDeliveriesByTrabajo, setWorkspaceDeliveriesByTrabajo] = useState({})
  const [workspaceFeedbackHistoryByTrabajo, setWorkspaceFeedbackHistoryByTrabajo] = useState({})
  const [workspaceFeaturedByTrabajo, setWorkspaceFeaturedByTrabajo] = useState({})
  const [workspaceLoadingByTrabajo, setWorkspaceLoadingByTrabajo] = useState({})
  const [expandedTrabajoIds, setExpandedTrabajoIds] = useState({})
  const [selectedTrabajoId, setSelectedTrabajoId] = useState(null)
  const [studentDetailTrabajoId, setStudentDetailTrabajoId] = useState(null)
  const [teacherDetailStudentId, setTeacherDetailStudentId] = useState(null)
  const [privateCommentDraftByTrabajo, setPrivateCommentDraftByTrabajo] = useState({})
  const [chatMessagesByTrabajo, setChatMessagesByTrabajo] = useState({})
  const [chatDraftByTrabajo, setChatDraftByTrabajo] = useState({})
  const [chatLoadingByTrabajo, setChatLoadingByTrabajo] = useState({})
  const [chatUnavailableByTrabajo, setChatUnavailableByTrabajo] = useState({})
  const lastNotifiedMessageIdRef = useRef({})
  const [teacherRosterModal, setTeacherRosterModal] = useState({ trabajoId: null, type: null })
  const [teacherReviewDraft, setTeacherReviewDraft] = useState({ grade: '', teacherFeedback: '', reviewStatus: 'pending' })
  const [individualReviewDraftByMember, setIndividualReviewDraftByMember] = useState({})
  const [teacherRubricStatusByKey, setTeacherRubricStatusByKey] = useState({})
  const rubricClickTimersRef = useRef({})
  const [deliveryInfoTabByKey, setDeliveryInfoTabByKey] = useState({})
  const [teacherActionModeByStudent, setTeacherActionModeByStudent] = useState({})
  const [savingTeacherReview, setSavingTeacherReview] = useState(false)
  const [refreshTrabajos, setRefreshTrabajos] = useState(0)
  const [editarTrabajo, setEditarTrabajo] = useState(null)
  const [formEditar, setFormEditar] = useState({ name: '', descripcion: '', comentarios: '' })
  const [gruposEditar, setGruposEditar] = useState([])
  const [mostrarFormGrupoEditar, setMostrarFormGrupoEditar] = useState(false)
  const [formGrupoEditar, setFormGrupoEditar] = useState(createEmptyGroupForm())
  const [errorGrupoEditar, setErrorGrupoEditar] = useState('')
  const [errorEditar, setErrorEditar] = useState('')
  const [cargandoEditar, setCargandoEditar] = useState(false)
  const [confirmarEliminar, setConfirmarEliminar] = useState(false)
  const [trabajoEliminar, setTrabajoEliminar] = useState(null)
  const [cargandoEliminar, setCargandoEliminar] = useState(false)
  const [resources, setResources] = useState([])
  const [resourceCategory, setResourceCategory] = useState('General')
  const [resourceFile, setResourceFile] = useState(null)
  const [resourceError, setResourceError] = useState('')
  const [pendingJumpTarget, setPendingJumpTarget] = useState('')
  const [updatingFeaturedKey, setUpdatingFeaturedKey] = useState('')
  const authHeaders = { 'x-sync-user': JSON.stringify(usuario || {}) }
  const authJsonHeaders = { 'Content-Type': 'application/json', ...authHeaders }

  const buildProjectDescription = (draft) => {
    const problema = String(draft?.problema || '').trim()
    const objetivos = String(draft?.objetivos || '').trim()
    const alcance = String(draft?.alcance || '').trim()
    return [
      'Problema',
      problema,
      '',
      'Objetivos',
      objetivos,
      '',
      'Alcance',
      alcance,
    ].join('\n')
  }

  const updateCriteriaTitle = (value) => {
    setCriteriaTemplate((prev) => ({ ...prev, title: value }))
  }

  const updateCriteriaColumn = (columnId, value) => {
    setCriteriaTemplate((prev) => ({
      ...prev,
      columns: prev.columns.map((col) => (col.id === columnId ? { ...col, name: value } : col)),
    }))
  }

  const addCriteriaColumn = () => {
    setCriteriaTemplate((prev) => {
      const nextColumns = [...prev.columns, createCriteriaColumn(prev.columns.length + 1)]
      const nextRows = prev.rows.map((row) => ({ ...row, cells: [...(row.cells || []), ''] }))
      return { ...prev, columns: nextColumns, rows: nextRows }
    })
  }

  const removeCriteriaColumn = (columnId) => {
    setCriteriaTemplate((prev) => {
      if ((prev.columns || []).length <= 1) return prev
      const removeIndex = prev.columns.findIndex((col) => col.id === columnId)
      if (removeIndex < 0) return prev
      return {
        ...prev,
        columns: prev.columns.filter((col) => col.id !== columnId),
        rows: prev.rows.map((row) => ({
          ...row,
          cells: (row.cells || []).filter((_, idx) => idx !== removeIndex),
        })),
      }
    })
  }

  const updateCriteriaRowName = (rowId, value) => {
    setCriteriaTemplate((prev) => ({
      ...prev,
      rows: prev.rows.map((row) => (row.id === rowId ? { ...row, name: value } : row)),
    }))
  }

  const updateCriteriaRowPoints = (rowId, value) => {
    setCriteriaTemplate((prev) => ({
      ...prev,
      rows: prev.rows.map((row) => (row.id === rowId ? { ...row, points: value } : row)),
    }))
  }

  const updateCriteriaCell = (rowId, colIndex, value) => {
    setCriteriaTemplate((prev) => ({
      ...prev,
      rows: prev.rows.map((row) => {
        if (row.id !== rowId) return row
        const nextCells = [...(row.cells || [])]
        nextCells[colIndex] = value
        return { ...row, cells: nextCells }
      }),
    }))
  }

  const addCriteriaRow = () => {
    setCriteriaTemplate((prev) => ({
      ...prev,
      rows: [...prev.rows, createCriteriaRow(prev.rows.length + 1, prev.columns.length)],
    }))
  }

  const removeCriteriaRow = (rowId) => {
    setCriteriaTemplate((prev) => ({
      ...prev,
      rows: prev.rows.length <= 1 ? prev.rows : prev.rows.filter((row) => row.id !== rowId),
    }))
  }

  const saveDeliveryContext = (trabajoId, studentId) => {
    if (typeof window === 'undefined') return
    const trabajoNumeric = Number.parseInt(trabajoId, 10)
    const studentNumeric = Number.parseInt(studentId, 10)
    if (!Number.isInteger(trabajoNumeric) || trabajoNumeric <= 0 || !Number.isInteger(studentNumeric) || studentNumeric <= 0) return
    window.localStorage.setItem(DELIVERY_CONTEXT_KEY, JSON.stringify({
      trabajoId: trabajoNumeric,
      studentId: studentNumeric,
      createdAt: Date.now(),
    }))
  }

  const createRubricaCriterionDraft = (index) => ({
    id: `rub_${Date.now()}_${index}`,
    requirement: '',
    points: '',
  })

  useEffect(() => {
    clearLegacyVersionedDeliveryKeys()
  }, [])

  const createDeliverableDraft = (fase = 'Fase 1') => ({
    id: `ent_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    fase,
    titulo: '',
    fechaEntrega: '',
  })

  const activeThemeColor = normalizeThemeColor(modulo?.color || taller?.color, DEFAULT_THEME_COLOR)
  const clase = {
    nombre: taller?.nombre || 'Desarrollo de Aplicacion',
    periodo: taller?.periodo || '2025 - 2026',
    docente: taller?.docente || 'Jose Rijo',
    imagen: taller?.imagen || 'https://images.unsplash.com/photo-1515879218367-8466d910aaa4?auto=format&fit=crop&w=1400&q=60',
    color: activeThemeColor,
  }
  const accentTextColor = getContrastTextColor(clase.color)
  const availableStudents = (taller?.raw?.students || []).map((item, index) => ({
    id: String(item?.id || `stu_fallback_${index + 1}`),
    userId: String(item?.user_id || ''),
    nombre: item?.nombre || item?.name || 'Estudiante',
    avatarUrl:
      item?.fotoUrl ||
      item?.avatar_url ||
      item?.image_url ||
      (isNumericId(item?.id) ? `/api/auth/avatar/${item.id}` : ''),
  }))
  const avatarUrl = isInvalidAvatarEndpoint(usuario?.fotoUrl) ? '' : (usuario?.fotoUrl || '')
  const assignedCount = availableStudents.length

  const getDueDateLabelFromComments = (comments) => {
    const text = stripRubricaMarker(stripDeliverablesMarker(comments || ''))
    const line = text
      .split('\n')
      .map((item) => item.trim())
      .find((item) => item.toLowerCase().startsWith('fecha de entrega:'))
    const value = line ? line.split(':').slice(1).join(':').trim() : ''
    if (!value || value.toLowerCase() === 'sin fecha') return 'Sin fecha de entrega'
    return value
  }

  const parseDueDateFromComments = (comments) => {
    const label = getDueDateLabelFromComments(comments)
    if (!label || label === 'Sin fecha de entrega') return null

    const isoMatch = label.match(/^(\d{4})-(\d{2})-(\d{2})$/)
    if (isoMatch) {
      const year = Number.parseInt(isoMatch[1], 10)
      const month = Number.parseInt(isoMatch[2], 10) - 1
      const day = Number.parseInt(isoMatch[3], 10)
      return new Date(year, month, day, 23, 59, 59, 999)
    }

    const latamMatch = label.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
    if (latamMatch) {
      const day = Number.parseInt(latamMatch[1], 10)
      const month = Number.parseInt(latamMatch[2], 10) - 1
      const year = Number.parseInt(latamMatch[3], 10)
      return new Date(year, month, day, 23, 59, 59, 999)
    }

    const parsed = new Date(label)
    if (Number.isNaN(parsed.getTime())) return null
    parsed.setHours(23, 59, 59, 999)
    return parsed
  }

  const hasStudentDelivery = (trabajoId) => {
    const userId = toNumericUserId(usuario?.id)
    if (!Number.isInteger(userId) || userId <= 0) return false
    const deliveries = Array.isArray(workspaceDeliveriesByTrabajo?.[trabajoId]) ? workspaceDeliveriesByTrabajo[trabajoId] : []
    const workspaceDelivery = deliveries.find((item) => String(item?.userId) === String(userId)) || null
    const hasWorkspaceVersions = Array.isArray(workspaceDelivery?.versions) && workspaceDelivery.versions.length > 0
    const hasWorkspaceLink = Boolean(String(workspaceDelivery?.link || '').trim())
    if (hasWorkspaceVersions || hasWorkspaceLink) return true

    const byDeliverable = versionedDeliveriesByTrabajo?.[trabajoId]
    if (!byDeliverable || typeof byDeliverable !== 'object') return false
    return Object.values(byDeliverable).some((versions) => Array.isArray(versions) && versions.length > 0)
  }

  const getCleanTaskComments = (comments) => {
    return stripRubricaMarker(stripDeliverablesMarker(comments || ''))
  }

  const getRubricaTemplateViewModel = (trabajo) => {
    const template = extractRubricaTemplateFromComments(trabajo?.comentarios || '')
    if (template && Array.isArray(template.columns) && Array.isArray(template.rows) && template.columns.length > 0) {
      return template
    }
    const rubrica = getTrabajoRubrica(trabajo)
    const columnsSet = new Set()
    const rows = rubrica.map((item, idx) => {
      const requirement = String(item?.requirement || '')
      const [rowRaw, detailsRaw = ''] = requirement.split('->')
      const rowName = String(rowRaw || `Nivel ${idx + 1}`).trim()
      const detailPairs = String(detailsRaw || '').split('|').map((part) => String(part || '').trim()).filter(Boolean)
      const detailMap = {}
      detailPairs.forEach((pair) => {
        const sep = pair.indexOf(':')
        if (sep < 0) return
        const key = pair.slice(0, sep).trim()
        const value = pair.slice(sep + 1).trim()
        if (!key) return
        columnsSet.add(key)
        detailMap[key] = value
      })
      return { id: item?.criterionId || `row_${idx + 1}`, name: rowName, points: Number(item?.points || 0), detailMap }
    })
    const columns = Array.from(columnsSet)
    return {
      title: 'Matriz de evaluacion del proyecto',
      columns: columns.map((name, idx) => ({ id: `c_${idx + 1}`, name })),
      rows: rows.map((row) => ({
        id: row.id,
        name: row.name,
        points: row.points,
        cells: columns.map((colName) => row.detailMap[colName] || '-'),
      })),
    }
  }

  const downloadRubricaTemplate = (trabajo) => {
    const model = getRubricaTemplateViewModel(trabajo)
    if (!model || !Array.isArray(model.columns) || !Array.isArray(model.rows)) return
    const totalPoints = model.rows.reduce((sum, row) => sum + (Number(row?.points || 0) || 0), 0)
    const headers = model.columns.map((col) => `<th>${col?.name || 'Criterio'}</th>`).join('')
    const bodyRows = model.rows.map((row) => {
      const cells = (Array.isArray(row?.cells) ? row.cells : []).map((cell) => `<td>${String(cell || '-')}</td>`).join('')
      return `<tr><td><b>${String(row?.name || 'Nivel')}</b></td>${cells}<td>${Number(row?.points || 0) || 0}</td></tr>`
    }).join('')
    const html = `<!doctype html><html><head><meta charset="utf-8"/><title>Rubrica</title><style>
      body{font-family:Segoe UI,Arial,sans-serif;margin:0;color:#0f172a;background:#f6fffd}
      .sheet{max-width:980px;margin:0 auto;padding:24px}
      .header{padding:18px 20px;border-radius:16px;background:linear-gradient(100deg, ${clase.color}, #14b8a6);color:white;box-shadow:0 18px 30px -22px rgba(15,118,110,.65)}
      .brand{font-size:22px;font-weight:800;letter-spacing:.02em}
      .sub{opacity:.9;margin-top:4px;font-size:13px}
      .card{margin-top:16px;background:white;border:1px solid #b9e9e1;border-radius:14px;padding:14px}
      table{width:100%;border-collapse:collapse;font-size:13px}
      th,td{border:1px solid #cbeae5;padding:9px;vertical-align:top}
      th{background:#ecfaf7;text-align:left}
      tfoot td{font-weight:700;background:#f3fcfa}
      .footer{margin-top:14px;padding-top:10px;border-top:1px solid #cbeae5;font-size:12px;color:#475569}
    </style></head><body><div class="sheet"><div class="header"><div class="brand">TaskLine</div><div class="sub">${model.title || 'Rubrica'} | ${trabajo?.name || 'Tarea'}</div></div><div class="card"><table><thead><tr><th>Nivel</th>${headers}<th>Puntos</th></tr></thead><tbody>${bodyRows}</tbody><tfoot><tr><td colspan="${model.columns.length + 1}">Total</td><td>${totalPoints}</td></tr></tfoot></table></div><div class="footer">TaskLine | Rubrica exportada ${new Date().toLocaleString()}</div></div></body></html>`
    const w = window.open('', '_blank', 'width=1020,height=760')
    if (!w) return
    w.document.write(html)
    w.document.close()
    w.focus()
    w.print()
  }

  const downloadDeliveryPdf = ({ trabajo, delivery, feedbackEvents = [], claseNombre, viewerName }) => {
    const entries = Array.isArray(delivery?.versions) ? delivery.versions : []
    const rowsFeedback = (feedbackEvents || []).map((evt) => (
      `<tr><td style="padding:8px;border-bottom:1px solid #e2e8f0">${evt.type === 'devolucion' ? 'Devolucion' : 'Calificacion'}</td><td style="padding:8px;border-bottom:1px solid #e2e8f0">${String(evt.message || '-')}</td><td style="padding:8px;border-bottom:1px solid #e2e8f0">${evt.createdAt ? new Date(evt.createdAt).toLocaleString() : '-'}</td></tr>`
    )).join('')
    const rowsBitacora = entries.map((entry, idx) => (
      `<tr><td style="padding:8px;border-bottom:1px solid #e2e8f0">${entry?.label || `Version ${entry?.version || idx + 1}`}</td><td style="padding:8px;border-bottom:1px solid #e2e8f0">${entry?.type === 'github' ? 'Repositorio' : 'Archivo'}</td><td style="padding:8px;border-bottom:1px solid #e2e8f0">${entry?.createdAt ? new Date(entry.createdAt).toLocaleString() : '-'}</td></tr>`
    )).join('')
    const html = `<!doctype html><html><head><meta charset="utf-8"/><title>Entrega</title><style>
      body{font-family:Segoe UI,Arial,sans-serif;margin:0;background:#f4fbfa;color:#0f172a}
      .sheet{max-width:980px;margin:0 auto;padding:28px}
      .header{background:linear-gradient(110deg,#0f766e,#14b8a6);color:#fff;padding:18px 20px;border-radius:16px;box-shadow:0 20px 36px -24px rgba(15,118,110,.7)}
      .title{font-size:22px;font-weight:800;letter-spacing:.02em}
      .meta{font-size:12px;opacity:.9;margin-top:6px}
      .card{margin-top:14px;background:#fff;border:1px solid #bde8e1;border-radius:14px;padding:14px}
      .kpi{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
      .pill{border:1px solid #d1f0eb;border-radius:12px;padding:8px 10px;background:#f8fffd}
      .pill b{display:block;font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:.08em}
      .pill span{font-size:13px;color:#0f172a}
      table{width:100%;border-collapse:collapse;font-size:12px}
      th{text-align:left;background:#ecfaf7;padding:8px;border-bottom:1px solid #dbe4ef}
      .footer{margin-top:14px;border-top:1px solid #d9eee9;padding-top:10px;font-size:11px;color:#64748b}
    </style></head><body><div class="sheet">
      <div class="header"><div class="title">TaskLine · Reporte de Entrega</div><div class="meta">Tarea: ${trabajo?.name || 'Tarea'} · Taller: ${claseNombre || '-'} · Generado por: ${viewerName || 'Usuario'}</div></div>
      <div class="card"><div class="kpi">
        <div class="pill"><b>Estudiante</b><span>${delivery?.studentName || 'Estudiante'}</span></div>
        <div class="pill"><b>Estado</b><span>${String(delivery?.reviewStatus || 'pending')}</span></div>
        <div class="pill"><b>Calificacion</b><span>${String(delivery?.grade ?? 'Sin calificar')}</span></div>
        <div class="pill"><b>Total versiones</b><span>${entries.length}</span></div>
      </div></div>
      <div class="card"><h3 style="margin:0 0 10px 0;font-size:14px">Historial de devoluciones y calificaciones</h3>
        <table><thead><tr><th>Tipo</th><th>Detalle</th><th>Fecha</th></tr></thead><tbody>${rowsFeedback || '<tr><td colspan="3" style="padding:8px;color:#64748b">Sin registros.</td></tr>'}</tbody></table>
      </div>
      <div class="card"><h3 style="margin:0 0 10px 0;font-size:14px">Bitacora de entregas</h3>
        <table><thead><tr><th>Version</th><th>Tipo</th><th>Fecha</th></tr></thead><tbody>${rowsBitacora || '<tr><td colspan="3" style="padding:8px;color:#64748b">Sin entregas.</td></tr>'}</tbody></table>
      </div>
      <div class="footer">TaskLine · Documento academico interno · ${new Date().toLocaleString()}</div>
    </div></body></html>`
    const w = window.open('', '_blank', 'width=1080,height=760')
    if (!w) return
    w.document.write(html)
    w.document.close()
    w.focus()
    w.print()
  }

  const getStudentDeliveryStatus = (trabajo) => {
    const delivered = hasStudentDelivery(trabajo?.id)
    if (delivered) return 'Entregado'
    const dueDate = parseDueDateFromComments(trabajo?.comentarios || '')
    if (dueDate && Date.now() > dueDate.getTime()) return 'No entregado'
    return 'Pendiente'
  }

  const isDeliveryClosedForStudent = (trabajo) => {
    if (esDocente) return false
    if (hasStudentDelivery(trabajo?.id)) return false
    const dueDate = parseDueDateFromComments(trabajo?.comentarios || '')
    return Boolean(dueDate && Date.now() > dueDate.getTime())
  }

  const getPublishedTime = (isoDate) => {
    const d = isoDate ? new Date(isoDate) : null
    if (!d || Number.isNaN(d.getTime())) return '--:--'
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  }

  useEffect(() => {
    if (!taller?.id) return
    setCargandoTrabajos(true)
    getAssignments(taller.id, modulo?.id || null)
      .then((items) => setTrabajos(items || []))
      .catch(() => setTrabajos([]))
      .finally(() => setCargandoTrabajos(false))
  }, [taller?.id, modulo?.id, refreshTrabajos])

  useEffect(() => {
    const userId = toNumericUserId(usuario?.id)
    const storageUserId = Number.isInteger(userId) && userId > 0 ? String(userId) : 'global'
    const next = {}
    ;(trabajos || []).forEach((trabajo) => {
      next[trabajo.id] = readVersionedDeliveries(trabajo.id, storageUserId)
    })
    setVersionedDeliveriesByTrabajo(next)
  }, [trabajos, usuario?.id])

  useEffect(() => {
    let ignore = false
    const loadWorkspaceSummary = async () => {
      if (!Array.isArray(trabajos) || trabajos.length === 0) {
        if (!ignore) setWorkspaceSummaryByTrabajo({})
        if (!ignore) setWorkspaceDeliveriesByTrabajo({})
        if (!ignore) setWorkspaceFeedbackHistoryByTrabajo({})
        if (!ignore) setWorkspaceFeaturedByTrabajo({})
        if (!ignore) setWorkspaceLoadingByTrabajo({})
        return
      }
      const loadingMap = {}
      ;(trabajos || []).forEach((trabajo) => { loadingMap[trabajo.id] = true })
      if (!ignore) setWorkspaceLoadingByTrabajo(loadingMap)
      try {
        const projectIds = (trabajos || []).map((trabajo) => Number.parseInt(trabajo?.id, 10)).filter((id) => Number.isInteger(id) && id > 0)
        const res = await fetch('/api/projects/workspace-summaries', {
          method: 'POST',
          headers: authJsonHeaders,
          body: JSON.stringify({ projectIds }),
        })
        const data = await res.json()
        if (!res.ok || !data?.ok) throw new Error(data?.message || 'Error cargando resumen')
        const summaries = data?.summaries && typeof data.summaries === 'object' ? data.summaries : {}

        if (ignore) return
        const nextSummary = {}
        const nextDeliveries = {}
        const nextFeedback = {}
        const nextFeatured = {}
        const nextLoading = {}
        ;(trabajos || []).forEach((trabajo) => {
          const key = String(trabajo.id)
          const payload = summaries?.[key] || summaries?.[Number.parseInt(key, 10)] || {}
          const deliveries = Array.isArray(payload?.deliveries) ? payload.deliveries : []
          const feedbackHistory = Array.isArray(payload?.feedbackHistory) ? payload.feedbackHistory : []
          const featuredProjects = Array.isArray(payload?.featuredProjects) ? payload.featuredProjects : []
          nextSummary[trabajo.id] = { entregadas: Number(payload?.entregadas || deliveries.length || 0) }
          nextDeliveries[trabajo.id] = deliveries
          nextFeedback[trabajo.id] = feedbackHistory
          nextFeatured[trabajo.id] = featuredProjects
          nextLoading[trabajo.id] = false
        })
        setWorkspaceSummaryByTrabajo(nextSummary)
        setWorkspaceDeliveriesByTrabajo(nextDeliveries)
        setWorkspaceFeedbackHistoryByTrabajo(nextFeedback)
        setWorkspaceFeaturedByTrabajo(nextFeatured)
        setWorkspaceLoadingByTrabajo(nextLoading)
      } catch {
        if (ignore) return
        const resetSummary = {}
        const resetDeliveries = {}
        const resetFeedback = {}
        const resetFeatured = {}
        const resetLoading = {}
        ;(trabajos || []).forEach((trabajo) => {
          resetSummary[trabajo.id] = { entregadas: 0 }
          resetDeliveries[trabajo.id] = []
          resetFeedback[trabajo.id] = []
          resetFeatured[trabajo.id] = []
          resetLoading[trabajo.id] = false
        })
        setWorkspaceSummaryByTrabajo(resetSummary)
        setWorkspaceDeliveriesByTrabajo(resetDeliveries)
        setWorkspaceFeedbackHistoryByTrabajo(resetFeedback)
        setWorkspaceFeaturedByTrabajo(resetFeatured)
        setWorkspaceLoadingByTrabajo(resetLoading)
      }
    }
    loadWorkspaceSummary()
    return () => { ignore = true }
  }, [trabajos, refreshTrabajos])

  useEffect(() => {
    setTab('tablon')
  }, [modulo?.id, taller?.id])

  useEffect(() => {
    const assignmentId = Number.parseInt(initialOpenAssignmentId, 10)
    if (!assignmentId) return
    setTab('trabajo')
    if (!esDocente) setStudentDetailTrabajoId(assignmentId)
    setSelectedTrabajoId(assignmentId)
    setExpandedTrabajoIds((prev) => ({ ...prev, [assignmentId]: true }))
    setPendingJumpTarget(String(initialOpenTarget || ''))
    onConsumedInitialOpen?.()
  }, [initialOpenAssignmentId, initialOpenTarget, onConsumedInitialOpen, esDocente])

  useEffect(() => {
    if (!pendingJumpTarget || Number(studentDetailTrabajoId) <= 0) return
    const detailStudentId = esDocente
      ? Number.parseInt(teacherDetailStudentId, 10)
      : toNumericUserId(usuario?.id)
    const infoTabKey = `${studentDetailTrabajoId}_${detailStudentId || 'na'}`
    if (pendingJumpTarget === 'resultados') {
      setDeliveryInfoTabByKey((prev) => ({ ...prev, [infoTabKey]: 'resultados' }))
      setPendingJumpTarget('')
      return
    }
    if (pendingJumpTarget === 'chat') {
      setDeliveryInfoTabByKey((prev) => ({ ...prev, [infoTabKey]: 'historial' }))
      window.setTimeout(() => {
        const node = document.getElementById(`chat-section-${studentDetailTrabajoId}`)
        if (node) node.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }, 120)
      setPendingJumpTarget('')
      return
    }
    setDeliveryInfoTabByKey((prev) => ({ ...prev, [infoTabKey]: 'historial' }))
    setPendingJumpTarget('')
  }, [pendingJumpTarget, studentDetailTrabajoId, esDocente, teacherDetailStudentId, usuario?.id])

  useEffect(() => {
    if (!taller?.id) return
    getFeedEntries(taller.id)
      .then((items) => setFeedEntries(items || []))
      .catch(() => setFeedEntries([]))
  }, [taller?.id, refreshTrabajos])

  useEffect(() => {
    if (!taller?.id || tab !== 'recursos') return
    const params = new URLSearchParams({ usuario: JSON.stringify(usuario || {}) }).toString()
    fetch(`/api/resources/class/${taller.id}?${params}`)
      .then(async (res) => {
        const data = await res.json()
        if (!res.ok || !data?.ok) throw new Error(data?.message || 'Error cargando recursos')
        setResources(data.resources || [])
        setResourceError('')
      })
      .catch((err) => setResourceError(err.message || 'Error cargando recursos'))
  }, [taller?.id, tab, usuario, refreshTrabajos])

  const entregas = (trabajos || [])
    .map((trabajo) => {
      const dueDate = parseDueDateFromComments(trabajo.comentarios || '')
      const delivered = hasStudentDelivery(trabajo?.id)
      return {
        id: trabajo.id,
        titulo: trabajo.name || 'Tarea',
        fecha: getDueDateLabelFromComments(trabajo.comentarios || ''),
        estado: esDocente ? 'Pendiente' : getStudentDeliveryStatus(trabajo),
        dueDate,
        delivered,
        trabajo,
      }
    })
    .filter((item) => {
      if (esDocente) return true
      if (item.estado === 'No entregado') return false
      if (!item.delivered && item.dueDate && Date.now() > item.dueDate.getTime()) return false
      return true
    })
    .sort((a, b) => String(a.fecha).localeCompare(String(b.fecha), 'es'))

  const trabajosOrdenados = (trabajos || []).slice().sort((a, b) => {
    if (esDocente) return 0
    const aClosed = getStudentDeliveryStatus(a) === 'No entregado'
    const bClosed = getStudentDeliveryStatus(b) === 'No entregado'
    if (aClosed === bClosed) return 0
    return aClosed ? 1 : -1
  })

  const onFilesChange = (e) => {
    const list = Array.from(e.target.files || [])
    setArchivos(list)
  }

  const parseProjectDescriptionSections = (descripcion = '') => {
    const text = String(descripcion || '')
    const getSection = (label) => {
      const re = new RegExp(`${label}\\s*\\n([\\s\\S]*?)(\\n\\n(?:Problema|Objetivos|Alcance)\\b|$)`, 'i')
      const match = text.match(re)
      return match ? String(match[1] || '').trim() : ''
    }
    return {
      problema: getSection('Problema'),
      objetivos: getSection('Objetivos'),
      alcance: getSection('Alcance'),
    }
  }

  const getDeliveryFeatureKey = (trabajoId, delivery) => {
    const userId = Number.parseInt(delivery?.userId, 10) || 0
    const stamp = String(delivery?.submittedAt || delivery?.reviewedAt || '').trim()
    return `${trabajoId}:${userId}:${stamp}`
  }

  const toggleFeaturedDelivery = async ({ trabajo, delivery }) => {
    if (!trabajo?.id || !delivery) return
    const featureKey = getDeliveryFeatureKey(trabajo.id, delivery)
    setUpdatingFeaturedKey(featureKey)
    try {
      const ws = await getProjectWorkspace(trabajo.id)
      const current = ws && typeof ws === 'object' ? ws : {}
      const featured = Array.isArray(current?.featuredProjects) ? current.featuredProjects : []
      const exists = featured.some((item) => String(item?.deliveryKey || '') === featureKey)
      const versions = Array.isArray(delivery?.versions) ? delivery.versions : []
      const hasGithub = Boolean(String(delivery?.link || '').trim()) || versions.some((entry) => String(entry?.type || '').toLowerCase() === 'github')
      const hasFile = versions.some((entry) => String(entry?.type || '').toLowerCase() === 'file')
      const techLabel = hasGithub ? 'Entrega por repositorio' : hasFile ? 'Entrega por archivo' : 'Sin detalle tecnico'
      const nextFeatured = exists
        ? featured.filter((item) => String(item?.deliveryKey || '') !== featureKey)
        : [
          ...featured,
          {
            id: `feat_${Date.now()}`,
            deliveryKey: featureKey,
            projectId: trabajo.id,
            name: trabajo?.name || 'Proyecto',
            team: String(delivery?.studentName || 'Estudiante').trim() || 'Estudiante',
            tech: techLabel,
            className: String(taller?.nombre || '').trim(),
            teacherName: String(taller?.docente || '').trim(),
            grade: delivery?.grade ?? null,
            reviewStatus: String(delivery?.reviewStatus || 'pending'),
            createdAt: new Date().toISOString(),
          },
        ]

      await updateProjectWorkspace(trabajo.id, { ...current, featuredProjects: nextFeatured })
    } catch (err) {
      setErrorEditar(err?.message || 'No se pudo actualizar la galeria de finalistas.')
    } finally {
      setUpdatingFeaturedKey('')
      setRefreshTrabajos((k) => k + 1)
    }
  }

  const buildGroupFromForm = (form) => {
    const nombre = String(form?.nombre || '').trim()
    if (!nombre) {
      return { ok: false, message: 'Escribe el nombre del grupo.' }
    }

    const selectedStudents = availableStudents
      .filter((student) => Boolean(form?.selected?.[student.id]))
    const selectedIds = selectedStudents.map((student) => student.id)
    const normalizedRoles = normalizeRolesWithSingleLeader(selectedIds, form?.roles || {})
    const integrantes = selectedStudents.map((student) => ({
      id: student.id,
      nombre: student.nombre,
      rol: normalizedRoles?.[student.id] || 'Desarrollo',
    }))

    if (integrantes.length === 0) {
      return { ok: false, message: 'Selecciona al menos un integrante.' }
    }

    return {
      ok: true,
      group: {
        id: `grupo_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        nombre,
        integrantes,
      },
    }
  }

  const addGroupToCreate = () => {
    const result = buildGroupFromForm(formGrupoCrear)
    if (!result.ok) {
      setErrorGrupoCrear(result.message)
      return
    }
    setGruposCrear((prev) => [...prev, result.group])
    setFormGrupoCrear(createEmptyGroupForm())
    setErrorGrupoCrear('')
    setMostrarFormGrupoCrear(false)
  }

  const addGroupToEdit = () => {
    const result = buildGroupFromForm(formGrupoEditar)
    if (!result.ok) {
      setErrorGrupoEditar(result.message)
      return
    }
    setGruposEditar((prev) => [...prev, result.group])
    setFormGrupoEditar(createEmptyGroupForm())
    setErrorGrupoEditar('')
    setMostrarFormGrupoEditar(false)
  }

  const abrirCrearTrabajo = () => {
    setModoEdicionTrabajoId(null)
    setFormTrabajo({ name: '', problema: '', objetivos: '', alcance: '', criteriosEvaluacion: '', comentarios: '', puntos: '100', fechaEntrega: '' })
    setGruposCrear([])
    setFormGrupoCrear(createEmptyGroupForm())
    setMostrarFormGrupoCrear(false)
    setErrorGrupoCrear('')
    setErrorTrabajo('')
    setArchivos([])
    setAsignarPor('separado')
    setMostrarAsignarPorOpciones(false)
    setMostrarPopupGruposCrear(false)
    setMostrarSelectorEstudiantesGrupo(false)
    setFormGrupoPopup(createEmptyGroupForm())
    setErrorGrupoPopup('')
    setEntregablesCrear([])
    setRubricaCrear([])
    setMostrarRubricaCrear(false)
    setCriteriaTemplate(createCriteriaTemplateDraft())
    setMostrarCrear(true)
  }

  const readFileAsBase64 = (file) => new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(new Error('No se pudo leer el archivo'))
    reader.readAsDataURL(file)
  })

  const addDeliverableDraft = () => {
    const nextNumber = entregablesCrear.length + 1
    setEntregablesCrear((prev) => [...prev, createDeliverableDraft(`Fase ${nextNumber}`)])
  }

  const updateDeliverableDraft = (deliverableId, field, value) => {
    setEntregablesCrear((prev) => prev.map((item) => (
      item.id === deliverableId ? { ...item, [field]: value } : item
    )))
  }

  const removeDeliverableDraft = (deliverableId) => {
    setEntregablesCrear((prev) => prev.filter((item) => item.id !== deliverableId))
  }

  const addRubricaCriterion = () => {
    setRubricaCrear((prev) => [...prev, createRubricaCriterionDraft(prev.length + 1)])
  }

  const updateRubricaCriterion = (criterionId, field, value) => {
    setRubricaCrear((prev) => prev.map((item) => (
      item.id === criterionId ? { ...item, [field]: value } : item
    )))
  }

  const removeRubricaCriterion = (criterionId) => {
    setRubricaCrear((prev) => prev.filter((item) => item.id !== criterionId))
  }

  const getTrabajoDeliverables = (trabajo) => {
    const parsed = extractDeliverablesFromComments(trabajo?.comentarios || '')
    return (parsed || []).filter((item) => String(item?.titulo || '').trim())
  }

  const getTrabajoRubrica = (trabajo) => {
    const parsed = extractRubricaFromComments(trabajo?.comentarios || '')
    return (parsed || []).map((item, idx) => ({
      criterionId: String(item?.criterionId || `c${idx + 1}`),
      index: idx + 1,
      requirement: String(item?.requirement || '').trim(),
      points: Number(item?.points || 0),
    })).filter((item) => item.requirement)
  }

  function getWorkspaceDeliveryByStudent(trabajoId, studentId) {
    const deliveries = Array.isArray(workspaceDeliveriesByTrabajo?.[trabajoId]) ? workspaceDeliveriesByTrabajo[trabajoId] : []
    return deliveries.find((item) => String(item?.userId) === String(studentId)) || null
  }

  const getChatTargetUserId = (trabajo, deliveryStudentId = null) => {
    if (esDocente) return Number.parseInt(deliveryStudentId, 10) || null
    // El chat de entrega vive en el registro de entrega del estudiante.
    // Docente y estudiante deben usar el mismo userId (el del estudiante) para ver el mismo hilo.
    return toNumericUserId(usuario?.id)
  }

  const getChatThreadKey = (trabajoId, targetUserId) => `${trabajoId}_${targetUserId}`

  const fetchDeliveryChatMessages = async ({ trabajoId, targetUserId }) => {
    if (!trabajoId || !targetUserId) return []
    const res = await fetch(`/api/projects/${trabajoId}/delivery/${targetUserId}/messages`, { headers: authHeaders })
    if (res.status === 404) {
      const err = new Error('chat_endpoint_not_found')
      err.code = 'CHAT_ENDPOINT_NOT_FOUND'
      throw err
    }
    const data = await res.json()
    if (!res.ok || !data?.ok) throw new Error(data?.message || 'No se pudo cargar el chat.')
    return Array.isArray(data.messages) ? data.messages : []
  }

  const sendDeliveryChatMessage = async ({ trabajoId, targetUserId, text }) => {
    if (!trabajoId || !targetUserId || !text) return null
    const authorUserId = toNumericUserId(usuario?.id)
    if (!Number.isInteger(authorUserId) || authorUserId <= 0) throw new Error('Usuario invalido.')
    const res = await fetch(`/api/projects/${trabajoId}/delivery/${targetUserId}/messages`, {
      method: 'POST',
      headers: authJsonHeaders,
      body: JSON.stringify({
        authorUserId,
        authorName: usuario?.nombre || 'Usuario',
        text,
      }),
    })
    const data = await res.json()
    if (!res.ok || !data?.ok) throw new Error(data?.message || 'No se pudo enviar el mensaje.')
    return data.message
  }

  const persistWorkspaceDelivery = async (trabajoId, byDeliverable, privateComment = '') => {
    const userId = toNumericUserId(usuario?.id)
    if (!Number.isInteger(userId) || userId <= 0) return
    const versions = Object.values(byDeliverable || {})
      .flatMap((list) => (Array.isArray(list) ? list : []))
      .map((entry) => ({
        version: entry?.version || 1,
        type: entry?.type || 'file',
        fileName: entry?.fileName || '',
        mimetype: entry?.mimetype || '',
        data: entry?.data || '',
        url: entry?.url || '',
        label: entry?.label || '',
        createdAt: entry?.createdAt || '',
        privateComment: entry?.privateComment || '',
      }))
    const latestGithub = [...versions].reverse().find((entry) => entry.type === 'github' && entry.url)?.url || ''
    await fetch(`/api/projects/${trabajoId}/delivery`, {
      method: 'PUT',
      headers: authJsonHeaders,
      body: JSON.stringify({
        userId,
        studentName: usuario?.nombre || 'Estudiante',
        link: latestGithub,
        privateComment: String(privateComment || '').trim(),
        versions,
      }),
    })
  }

  const registerAutoVersionRecord = async ({ trabajoId, student, deliverable, changes, notes = '', eventType, eventKey }) => {
    if (!trabajoId || !String(student || '').trim() || !String(deliverable || '').trim()) return
    try {
      const workspace = await getProjectWorkspace(trabajoId)
      const safeWorkspace = workspace && typeof workspace === 'object' ? workspace : {}
      const existingRecords = Array.isArray(safeWorkspace.versionRecords) ? safeWorkspace.versionRecords : []
      const normalizedEventKey = String(eventKey || '').trim()
      if (normalizedEventKey && existingRecords.some((item) => String(item?.autoEventKey || '') === normalizedEventKey)) return

      const normalizedStudent = String(student).trim()
      const normalizedDeliverable = String(deliverable).trim()
      const previousCount = existingRecords.filter((item) => (
        String(item?.student || '').trim() === normalizedStudent
        && String(item?.deliverable || '').trim() === normalizedDeliverable
      )).length

      const nextRecord = {
        id: `ver_auto_${Date.now()}`,
        student: normalizedStudent,
        deliverable: normalizedDeliverable,
        version: previousCount + 1,
        changes: String(changes || '').trim() || 'Actualizacion registrada automaticamente.',
        notes: String(notes || '').trim(),
        createdAt: new Date().toISOString(),
        readonly: true,
        origin: eventType || 'auto',
        autoEventKey: normalizedEventKey || '',
      }

      await updateProjectWorkspace(trabajoId, {
        ...safeWorkspace,
        versionRecords: [...existingRecords, nextRecord],
      })
    } catch {
      // No bloquea la entrega/devolucion principal.
    }
  }

  const appendVersionedDelivery = async ({ trabajoId, deliverableId, mode, file, githubUrl, privateComment }) => {
    if (!trabajoId || !deliverableId) return
    const userId = toNumericUserId(usuario?.id)
    const storageUserId = Number.isInteger(userId) && userId > 0 ? String(userId) : 'global'
    const currentByDeliverable = readVersionedDeliveries(trabajoId, storageUserId)
    const currentVersions = Array.isArray(currentByDeliverable[deliverableId]) ? currentByDeliverable[deliverableId] : []
    const nextVersionNumber = currentVersions.length + 1
    let entry = null

    if (mode === 'github') {
      const cleanUrl = String(githubUrl || '').trim()
      if (!cleanUrl) return
      entry = {
        version: nextVersionNumber,
        type: 'github',
        url: cleanUrl,
        label: `v${nextVersionNumber} - GitHub`,
        createdAt: new Date().toISOString(),
        privateComment: String(privateComment || '').trim(),
      }
    } else if (mode === 'file' && file) {
      const data = await readFileAsBase64(file)
      entry = {
        version: nextVersionNumber,
        type: 'file',
        fileName: file.name || 'archivo',
        mimetype: file.type || 'application/octet-stream',
        data,
        label: `v${nextVersionNumber} - ${file.name || 'archivo'}`,
        createdAt: new Date().toISOString(),
        privateComment: String(privateComment || '').trim(),
      }
    }

    if (!entry) return
    const nextByDeliverable = {
      ...currentByDeliverable,
      [deliverableId]: [...currentVersions, entry],
    }
    saveVersionedDeliveries(trabajoId, nextByDeliverable, storageUserId)
    setVersionedDeliveriesByTrabajo((prev) => ({
      ...prev,
      [trabajoId]: nextByDeliverable,
    }))
    if (!esDocente) {
      await persistWorkspaceDelivery(trabajoId, nextByDeliverable, privateComment)
      const trabajoActual = (trabajos || []).find((item) => Number(item.id) === Number(trabajoId))
      const deliverableActual = (getTrabajoDeliverables(trabajoActual) || []).find((item) => String(item.id) === String(deliverableId))
      const deliverableLabel = deliverableActual
        ? `${deliverableActual.fase || 'Fase'} - ${deliverableActual.titulo || 'Entregable'}`
        : (trabajoActual?.name || 'Tarea')
      await registerAutoVersionRecord({
        trabajoId,
        student: usuario?.nombre || 'Estudiante',
        deliverable: deliverableLabel,
        changes: String(privateComment || '').trim() || 'Reentrega registrada automaticamente.',
        notes: mode === 'github' ? 'Entrega por enlace GitHub.' : 'Entrega por archivo.',
        eventType: 'student_delivery',
        eventKey: `${trabajoId}:${storageUserId}:${deliverableId}:${entry.createdAt || ''}:${entry.version || 1}:submit`,
      })
      setRefreshTrabajos((k) => k + 1)
    }

    // Limpia el borrador para que el estudiante pueda continuar con la siguiente fase.
    setDraftFilesByTrabajo((prev) => ({ ...prev, [trabajoId]: null }))
    setDraftGithubLinks((prev) => ({ ...prev, [trabajoId]: '' }))
    setPrivateCommentDraftByTrabajo((prev) => ({ ...prev, [trabajoId]: '' }))

    if (!esDocente) {
      const teacherUserId = Number.parseInt(taller?.raw?.teacher_user_id, 10)
      const trabajoNombre = (trabajos || []).find((item) => String(item?.id) === String(trabajoId))?.name || 'una tarea'
      if (Number.isInteger(teacherUserId) && teacherUserId > 0) {
        createNotification({
          type: 'student_delivery',
          classId: taller?.id,
          assignmentId: trabajoId,
          moduleId: modulo?.id || null,
          recipientUserIds: [teacherUserId],
          text: `${usuario?.nombre || 'Un estudiante'} entrego avances en "${trabajoNombre}" (${clase.nombre}).`,
        })
      }
    }
  }

  const openTrabajoDetalle = (trabajoId) => {
    const id = Number.parseInt(trabajoId, 10)
    if (!id) return
    setTab('trabajo')
    if (!esDocente) {
      setStudentDetailTrabajoId(id)
      return
    }
    setSelectedTrabajoId(id)
    setExpandedTrabajoIds((prev) => ({ ...prev, [id]: true }))
  }

  const crearTrabajo = async () => {
    if (!taller?.id) return
    if (!formTrabajo.name.trim()) {
      setErrorTrabajo('Escribe el nombre del trabajo')
      return
    }
    if (!String(formTrabajo.problema || '').trim()) {
      setErrorTrabajo('El campo "Problema" es obligatorio')
      return
    }
    if (!String(formTrabajo.objetivos || '').trim()) {
      setErrorTrabajo('El campo "Objetivos" es obligatorio')
      return
    }
    if (!String(formTrabajo.alcance || '').trim()) {
      setErrorTrabajo('El campo "Alcance" es obligatorio')
      return
    }
    const templateTitle = String(criteriaTemplate?.title || '').trim()
    const templateColumns = Array.isArray(criteriaTemplate?.columns) ? criteriaTemplate.columns : []
    const templateRows = Array.isArray(criteriaTemplate?.rows) ? criteriaTemplate.rows : []
    if (!templateTitle || templateColumns.length === 0 || templateRows.length === 0) {
      setErrorTrabajo('Completa la plantilla de criterios de evaluacion')
      return
    }
    if (asignarPor === 'grupo' && gruposCrear.length < 2) {
      setErrorTrabajo('Debe haber al menos 2 grupos para continuar')
      return
    }
    const entregablesNormalizados = entregablesCrear
      .map((item) => ({
        id: item.id,
        fase: String(item?.fase || '').trim() || 'Fase',
        titulo: String(item?.titulo || '').trim(),
        fechaEntrega: String(item?.fechaEntrega || '').trim(),
      }))
      .filter((item) => item.titulo)
    const rubricaNormalizada = templateRows
      .map((row, rowIdx) => {
        const rowName = String(row?.name || '').trim() || `Nivel ${rowIdx + 1}`
        const cells = Array.isArray(row?.cells) ? row.cells : []
        const detail = templateColumns.map((col, colIdx) => {
          const colName = String(col?.name || '').trim() || `Criterio ${colIdx + 1}`
          const cellValue = String(cells[colIdx] || '').trim()
          return `${colName}: ${cellValue || '-'}`
        }).join(' | ')
        return {
          criterionId: String(row?.id || `c${rowIdx + 1}`),
          requirement: `${rowName} -> ${detail}`,
          points: Number(row?.points || 0),
        }
      })
      .filter((item) => item.requirement)

    setErrorTrabajo('')
    setCargandoCrear(true)
    try {
      const archivosBase64 = await Promise.all(
        (archivos || []).map(async (file) => ({
          name: file.name,
          mimetype: file.type,
          data: await readFileAsBase64(file),
        }))
      )
      const createdAssignmentId = await createAssignment({
        class_id: Number.parseInt(taller?.id, 10),
        module_id: Number.parseInt(modulo?.id, 10) || null,
        name: formTrabajo.name.trim(),
        teacher_name: clase.docente,
        descripcion: buildProjectDescription(formTrabajo),
        comentarios: [
          stripRubricaMarker(stripDeliverablesMarker(formTrabajo.comentarios || '')),
          `Puntos: ${formTrabajo.puntos || '100'}`,
          `Fecha de entrega: ${formTrabajo.fechaEntrega || 'Sin fecha'}`,
          entregablesNormalizados.length ? `${ENTREGABLES_MARKER}${JSON.stringify(entregablesNormalizados)}` : '',
          rubricaNormalizada.length ? `${RUBRICA_MARKER}${JSON.stringify(rubricaNormalizada)}` : '',
          `${RUBRICA_TEMPLATE_MARKER}${JSON.stringify(criteriaTemplate)}`,
        ].filter(Boolean).join('\n'),
        attachments: archivosBase64,
        grupos: asignarPor === 'grupo' ? gruposCrear.map(toStorageGroup) : [],
      })
      saveGroupsToStorage(createdAssignmentId, gruposCrear)
      if (esDocente) {
        const studentIds = (taller?.raw?.students || [])
          .map((student) => Number.parseInt(student?.user_id, 10))
          .filter((id) => Number.isInteger(id) && id > 0)
        if (studentIds.length > 0) {
          createNotification({
            type: 'new_assignment',
            classId: taller?.id,
            assignmentId: createdAssignmentId,
            moduleId: modulo?.id || null,
            recipientUserIds: studentIds,
            text: `${clase.docente || 'Tu maestro'} publico una nueva tarea en ${clase.nombre}: ${formTrabajo.name.trim()}.`,
          })
        }
      }
      setFormTrabajo({ name: '', problema: '', objetivos: '', alcance: '', criteriosEvaluacion: '', comentarios: '', puntos: '100', fechaEntrega: '' })
      setCriteriaTemplate(createCriteriaTemplateDraft())
      setGruposCrear([])
      setFormGrupoCrear(createEmptyGroupForm())
      setMostrarFormGrupoCrear(false)
      setArchivos([])
      setEntregablesCrear([])
      setRubricaCrear([])
      setMostrarRubricaCrear(false)
      setMostrarCrear(false)
      setModoEdicionTrabajoId(null)
      setRefreshTrabajos((k) => k + 1)
    } catch (err) {
      setErrorTrabajo(err.message || 'Error creando trabajo')
    } finally {
      setCargandoCrear(false)
    }
  }

  const abrirPopupGrupos = () => {
    const groupNumber = gruposCrear.length + 1
    setFormGrupoPopup({
      nombre: `Grupo ${groupNumber}`,
      selected: {},
      roles: {},
    })
    setErrorGrupoPopup('')
    setMostrarSelectorEstudiantesGrupo(false)
    setMostrarPopupGruposCrear(true)
  }

  const confirmarGrupoPopup = () => {
    const result = buildGroupFromForm(formGrupoPopup)
    if (!result.ok) {
      setErrorGrupoPopup(result.message)
      return
    }
    setGruposCrear((prev) => [...prev, result.group])
    const nextNumber = gruposCrear.length + 2
    setFormGrupoPopup({
      nombre: `Grupo ${nextNumber}`,
      selected: {},
      roles: {},
    })
    setMostrarSelectorEstudiantesGrupo(false)
    setErrorGrupoPopup('')
  }

  const abrirEditar = (trabajo) => {
    const sections = parseProjectDescriptionSections(trabajo?.descripcion || '')
    const cleanComments = getCleanTaskComments(trabajo?.comentarios || '')
    const pointsLine = cleanComments.split('\n').map((line) => String(line || '').trim()).find((line) => line.toLowerCase().startsWith('puntos:'))
    const dueLine = cleanComments.split('\n').map((line) => String(line || '').trim()).find((line) => line.toLowerCase().startsWith('fecha de entrega:'))
    const parsedTemplate = extractRubricaTemplateFromComments(trabajo?.comentarios || '')
    const existingGroups = readGroupsFromStorage(trabajo?.id)

    setModoEdicionTrabajoId(trabajo?.id || null)
    setMostrarCrear(true)
    setFormTrabajo({
      name: trabajo?.name || '',
      problema: sections.problema || '',
      objetivos: sections.objetivos || '',
      alcance: sections.alcance || '',
      criteriosEvaluacion: '',
      comentarios: cleanComments
        .split('\n')
        .filter((line) => {
          const t = String(line || '').trim().toLowerCase()
          return !t.startsWith('puntos:') && !t.startsWith('fecha de entrega:')
        })
        .join('\n')
        .trim(),
      puntos: pointsLine ? String(pointsLine.split(':').slice(1).join(':').trim() || '100') : '100',
      fechaEntrega: dueLine ? String(dueLine.split(':').slice(1).join(':').trim() || '') : '',
    })
    setEntregablesCrear(getTrabajoDeliverables(trabajo))
    setCriteriaTemplate(parsedTemplate && Array.isArray(parsedTemplate.columns) && Array.isArray(parsedTemplate.rows)
      ? parsedTemplate
      : getRubricaTemplateViewModel(trabajo))
    setGruposCrear(existingGroups)
    setAsignarPor(existingGroups.length > 0 ? 'grupo' : 'separado')
    setArchivos([])
    setErrorTrabajo('')
    return

    setEditarTrabajo(trabajo)
    setFormEditar({
      name: trabajo?.name || '',
      descripcion: trabajo?.descripcion || '',
      comentarios: trabajo?.comentarios || '',
    })
    setGruposEditar(readGroupsFromStorage(trabajo?.id))
    setFormGrupoEditar(createEmptyGroupForm())
    setMostrarFormGrupoEditar(false)
    setErrorGrupoEditar('')
    setErrorEditar('')
  }

  const guardarEdicion = async () => {
    if (!editarTrabajo?.id) return
    if (!formEditar.name.trim()) {
      setErrorEditar('Escribe el nombre del trabajo')
      return
    }
    setErrorEditar('')
    setCargandoEditar(true)
    try {
      await updateAssignment(editarTrabajo.id, {
        name: formEditar.name.trim(),
        descripcion: formEditar.descripcion || '',
        comentarios: formEditar.comentarios || '',
        module_id: modulo?.id || null,
        grupos: gruposEditar.map(toStorageGroup),
      })
      saveGroupsToStorage(editarTrabajo.id, gruposEditar)
      setEditarTrabajo(null)
      setRefreshTrabajos((k) => k + 1)
    } catch (err) {
      setErrorEditar(err.message || 'Error actualizando trabajo')
    } finally {
      setCargandoEditar(false)
    }
  }

  const pedirEliminar = (trabajo) => {
    setTrabajoEliminar(trabajo)
    setConfirmarEliminar(true)
  }

  const eliminarTrabajo = async () => {
    if (!trabajoEliminar?.id) return
    setCargandoEliminar(true)
    try {
      await deleteAssignment(trabajoEliminar.id)
      if (typeof window !== 'undefined') {
        localStorage.removeItem(getGrupoStorageKey(trabajoEliminar.id))
      }
      setConfirmarEliminar(false)
      setTrabajoEliminar(null)
      setRefreshTrabajos((k) => k + 1)
    } catch (err) {
      setErrorEditar(err.message || 'Error eliminando trabajo')
    } finally {
      setCargandoEliminar(false)
    }
  }

  const openWorkspaceFromTrabajo = (trabajo, section = 'fases_kanban') => {
    const assignmentId = Number.parseInt(trabajo?.id, 10)
    if (!assignmentId) return
    const project = {
      id: assignmentId,
      assignmentId,
      assignmentName: trabajo?.name || 'Tarea',
      title: trabajo?.name || 'Tarea',
      description: trabajo?.descripcion || 'Sin descripcion',
      createdAt: trabajo?.create_date || '',
      teacherName: clase.docente,
    }
    navigate(`/proyectos/workspace/${assignmentId}/${section}`, { state: { project } })
  }

  const guardarEdicionDesdePanel = async () => {
    const trabajoId = Number.parseInt(modoEdicionTrabajoId, 10)
    if (!trabajoId) return
    if (!formTrabajo.name.trim()) {
      setErrorTrabajo('Escribe el nombre del trabajo')
      return
    }
    if (!String(formTrabajo.problema || '').trim()) {
      setErrorTrabajo('El campo "Problema" es obligatorio')
      return
    }
    if (!String(formTrabajo.objetivos || '').trim()) {
      setErrorTrabajo('El campo "Objetivos" es obligatorio')
      return
    }
    if (!String(formTrabajo.alcance || '').trim()) {
      setErrorTrabajo('El campo "Alcance" es obligatorio')
      return
    }
    const templateColumns = Array.isArray(criteriaTemplate?.columns) ? criteriaTemplate.columns : []
    const templateRows = Array.isArray(criteriaTemplate?.rows) ? criteriaTemplate.rows : []
    if (!String(criteriaTemplate?.title || '').trim() || templateColumns.length === 0 || templateRows.length === 0) {
      setErrorTrabajo('Completa la plantilla de criterios de evaluacion')
      return
    }

    const entregablesNormalizados = entregablesCrear
      .map((item) => ({
        id: item.id,
        fase: String(item?.fase || '').trim() || 'Fase',
        titulo: String(item?.titulo || '').trim(),
        fechaEntrega: String(item?.fechaEntrega || '').trim(),
      }))
      .filter((item) => item.titulo)

    const rubricaNormalizada = templateRows
      .map((row, rowIdx) => {
        const rowName = String(row?.name || '').trim() || `Nivel ${rowIdx + 1}`
        const cells = Array.isArray(row?.cells) ? row.cells : []
        const detail = templateColumns.map((col, colIdx) => {
          const colName = String(col?.name || '').trim() || `Criterio ${colIdx + 1}`
          const cellValue = String(cells[colIdx] || '').trim()
          return `${colName}: ${cellValue || '-'}`
        }).join(' | ')
        return {
          criterionId: String(row?.id || `c${rowIdx + 1}`),
          requirement: `${rowName} -> ${detail}`,
          points: Number(row?.points || 0),
        }
      })
      .filter((item) => item.requirement)

    setErrorTrabajo('')
    setCargandoCrear(true)
    try {
      await updateAssignment(trabajoId, {
        class_id: Number.parseInt(taller?.id, 10),
        module_id: Number.parseInt(modulo?.id, 10) || null,
        name: formTrabajo.name.trim(),
        descripcion: buildProjectDescription(formTrabajo),
        comentarios: [
          stripRubricaMarker(stripDeliverablesMarker(formTrabajo.comentarios || '')),
          `Puntos: ${formTrabajo.puntos || '100'}`,
          `Fecha de entrega: ${formTrabajo.fechaEntrega || 'Sin fecha'}`,
          entregablesNormalizados.length ? `${ENTREGABLES_MARKER}${JSON.stringify(entregablesNormalizados)}` : '',
          rubricaNormalizada.length ? `${RUBRICA_MARKER}${JSON.stringify(rubricaNormalizada)}` : '',
          `${RUBRICA_TEMPLATE_MARKER}${JSON.stringify(criteriaTemplate)}`,
        ].filter(Boolean).join('\n'),
        grupos: gruposCrear.map(toStorageGroup),
      })
      saveGroupsToStorage(trabajoId, gruposCrear)
      setModoEdicionTrabajoId(null)
      setMostrarCrear(false)
      setFormTrabajo({ name: '', problema: '', objetivos: '', alcance: '', criteriosEvaluacion: '', comentarios: '', puntos: '100', fechaEntrega: '' })
      setCriteriaTemplate(createCriteriaTemplateDraft())
      setEntregablesCrear([])
      setGruposCrear([])
      setRefreshTrabajos((k) => k + 1)
    } catch (err) {
      setErrorTrabajo(err.message || 'Error actualizando trabajo')
    } finally {
      setCargandoCrear(false)
    }
  }

  const saveTeacherReview = async ({ trabajoId, studentId, currentDelivery, reviewStatusOverride = null }) => {
    if (!trabajoId || !studentId || !currentDelivery) return
    setSavingTeacherReview(true)
    try {
      const nextStatus = reviewStatusOverride || teacherReviewDraft.reviewStatus || 'pending'
      const rubricKey = `${trabajoId}_${studentId || 'na'}`
      const rubricStatus = teacherRubricStatusByKey?.[rubricKey] && typeof teacherRubricStatusByKey[rubricKey] === 'object'
        ? teacherRubricStatusByKey[rubricKey]
        : {}
      const currentFeedbackEvents = Array.isArray(currentDelivery?.feedbackEvents) ? currentDelivery.feedbackEvents : []
      const shouldAppendFeedbackEvent = nextStatus === 'returned' || nextStatus === 'approved'
      const nextFeedbackEvents = shouldAppendFeedbackEvent
        ? [
          ...currentFeedbackEvents,
          {
            id: `fb_evt_${Date.now()}`,
            type: nextStatus === 'returned' ? 'devolucion' : 'calificacion',
            message: nextStatus === 'returned'
              ? String(teacherReviewDraft.teacherFeedback || '').trim()
              : `Calificacion guardada: ${String(teacherReviewDraft.grade || '').trim() || 'sin nota'}`,
            createdAt: new Date().toISOString(),
          },
        ]
        : currentFeedbackEvents
      if (nextStatus === 'returned' && !String(teacherReviewDraft.teacherFeedback || '').trim()) {
        setErrorEditar('Debes escribir el motivo de devolucion antes de devolver la entrega.')
        setSavingTeacherReview(false)
        return
      }
      const groupMembers = getGroupMembersForStudent(trabajoId, studentId)
      const memberIds = new Set(groupMembers.map((member) => String(member?.id || '')).filter(Boolean))
      const sourceAssessments = (individualReviewDraftByMember && typeof individualReviewDraftByMember === 'object') ? individualReviewDraftByMember : {}
      const nextIndividualAssessments = Object.entries(sourceAssessments).reduce((acc, [memberId, draft]) => {
        if (!memberIds.has(String(memberId))) return acc
        const gradeValue = String(draft?.grade ?? '').trim()
        const evidenceValue = String(draft?.evidence ?? '').trim()
        const feedbackValue = String(draft?.feedback ?? '').trim()
        const roleValue = String(draft?.role ?? '').trim()
        acc[String(memberId)] = {
          grade: gradeValue,
          evidence: evidenceValue,
          feedback: feedbackValue,
          role: roleValue,
        }
        return acc
      }, {})
      const res = await fetch(`/api/projects/${trabajoId}/delivery`, {
        method: 'PUT',
        headers: authJsonHeaders,
        body: JSON.stringify({
          userId: Number(studentId),
          link: String(currentDelivery?.link || ''),
          studentName: String(currentDelivery?.studentName || ''),
          privateComment: String(currentDelivery?.privateComment || ''),
          versions: Array.isArray(currentDelivery?.versions) ? currentDelivery.versions : [],
          grade: teacherReviewDraft.grade,
          teacherFeedback: teacherReviewDraft.teacherFeedback,
          reviewStatus: nextStatus,
          rubricStatus,
          feedbackEvents: nextFeedbackEvents,
          individualAssessments: nextIndividualAssessments,
        }),
      })
      const data = await res.json()
      if (!res.ok || !data?.ok) throw new Error(data?.message || 'No se pudo guardar la revision.')
      const savedWorkspace = data?.workspace && typeof data.workspace === 'object' ? data.workspace : null
      if (savedWorkspace) {
        const nextDeliveries = Array.isArray(savedWorkspace?.deliveries) ? savedWorkspace.deliveries : []
        setWorkspaceDeliveriesByTrabajo((prev) => ({ ...prev, [trabajoId]: nextDeliveries }))
        setWorkspaceSummaryByTrabajo((prev) => ({ ...prev, [trabajoId]: { entregadas: nextDeliveries.length } }))
      }

      if (nextStatus === 'returned') {
        try {
          const workspace = await getProjectWorkspace(trabajoId)
          const safeWorkspace = workspace && typeof workspace === 'object' ? workspace : {}
          const feedbackHistory = Array.isArray(safeWorkspace.feedbackHistory) ? safeWorkspace.feedbackHistory : []
          const reason = String(teacherReviewDraft.teacherFeedback || '').trim()
          const studentLabel = String(currentDelivery?.studentName || `Estudiante ${studentId || ''}`).trim()
          const targetLabel = String(currentDelivery?.assignmentName || currentDelivery?.deliverableName || '').trim() || String((trabajos || []).find((item) => Number(item.id) === Number(trabajoId))?.name || 'Tarea').trim()
          const nextFeedbackHistory = [
            {
              id: `fb_auto_${Date.now()}`,
              student: studentLabel,
              target: targetLabel,
              reason,
              type: 'devolucion',
              origin: 'teacher_review_auto',
              createdAt: new Date().toISOString(),
            },
            ...feedbackHistory,
          ]
          await updateProjectWorkspace(trabajoId, {
            ...safeWorkspace,
            feedbackHistory: nextFeedbackHistory,
          })
        } catch {
          // No bloquea la devolucion: el flujo principal ya quedo guardado.
        }

        await registerAutoVersionRecord({
          trabajoId,
          student: String(currentDelivery?.studentName || `Estudiante ${studentId || ''}`).trim(),
          deliverable: String((trabajos || []).find((item) => Number(item.id) === Number(trabajoId))?.name || 'Tarea').trim(),
          changes: `Entrega devuelta por el maestro. Motivo: ${String(teacherReviewDraft.teacherFeedback || '').trim()}`,
          notes: 'Registro automatico al devolver entrega.',
          eventType: 'teacher_return',
          eventKey: `${trabajoId}:${Number(studentId)}:${String(currentDelivery?.updatedAt || currentDelivery?.reviewedAt || '')}:${String(teacherReviewDraft.teacherFeedback || '').trim()}:returned`,
        })
      }

      setRefreshTrabajos((k) => k + 1)
      setTeacherReviewDraft((prev) => ({ ...prev, reviewStatus: nextStatus }))
    } catch (err) {
      setErrorEditar(err?.message || 'No se pudo guardar la revision.')
    } finally {
      setSavingTeacherReview(false)
    }
  }

  const cancelStudentDelivery = async (trabajoId) => {
    if (!trabajoId || esDocente) return
    const userId = toNumericUserId(usuario?.id)
    const storageUserId = Number.isInteger(userId) && userId > 0 ? String(userId) : 'global'
    saveVersionedDeliveries(trabajoId, {}, storageUserId)
    setVersionedDeliveriesByTrabajo((prev) => ({ ...prev, [trabajoId]: {} }))
    setDraftGithubLinks((prev) => ({ ...prev, [trabajoId]: '' }))
    try {
      const userId = toNumericUserId(usuario?.id)
      if (!Number.isInteger(userId) || userId <= 0) return
      await fetch(`/api/projects/${trabajoId}/delivery`, {
        method: 'PUT',
        headers: authJsonHeaders,
        body: JSON.stringify({
          userId,
          studentName: usuario?.nombre || 'Estudiante',
          link: '',
          privateComment: '',
          versions: [],
        }),
      })
    } finally {
      setRefreshTrabajos((k) => k + 1)
    }
  }

  useEffect(() => {
    if (Number(studentDetailTrabajoId) <= 0) return
    const trabajo = (trabajos || []).find((item) => Number(item.id) === Number(studentDetailTrabajoId))
    if (!trabajo) return
    const detailStudentId = esDocente
      ? Number.parseInt(teacherDetailStudentId, 10)
      : toNumericUserId(usuario?.id)
    const targetUserId = getChatTargetUserId(trabajo, detailStudentId)
    if (!targetUserId) return
    const threadKey = getChatThreadKey(trabajo.id, targetUserId)
    let ignore = false

    const load = async () => {
      try {
        if (chatUnavailableByTrabajo?.[threadKey]) return
        setChatLoadingByTrabajo((prev) => ({ ...prev, [threadKey]: true }))
        const messages = await fetchDeliveryChatMessages({ trabajoId: trabajo.id, targetUserId })
        if (ignore) return
        setChatMessagesByTrabajo((prev) => ({ ...prev, [threadKey]: messages }))
        if (!lastNotifiedMessageIdRef.current?.[threadKey]) {
          const lastId = messages[messages.length - 1]?.id || null
          lastNotifiedMessageIdRef.current[threadKey] = lastId
          return
        }
        const latest = messages[messages.length - 1]
        const myUserId = toNumericUserId(usuario?.id)
        if (latest?.id && latest.id !== lastNotifiedMessageIdRef.current?.[threadKey] && Number(latest.authorUserId) !== myUserId) {
          createNotification({
            type: 'delivery_chat',
            classId: taller?.id,
            assignmentId: trabajo.id,
            moduleId: modulo?.id || null,
            recipientUserIds: [myUserId],
            text: `${latest.authorName || 'Docente'} te envio un mensaje en ${trabajo.name || 'la tarea'}.`,
          })
          lastNotifiedMessageIdRef.current[threadKey] = latest.id
        }
      } catch (err) {
        if (err?.code === 'CHAT_ENDPOINT_NOT_FOUND') {
          setChatUnavailableByTrabajo((prev) => ({ ...prev, [threadKey]: true }))
        }
      } finally {
        if (!ignore) setChatLoadingByTrabajo((prev) => ({ ...prev, [threadKey]: false }))
      }
    }

    load()
    const timer = setInterval(load, 4000)
    return () => { ignore = true; clearInterval(timer) }
  }, [esDocente, studentDetailTrabajoId, teacherDetailStudentId, trabajos, usuario?.id, taller?.id, modulo?.id, chatUnavailableByTrabajo])

  useEffect(() => {
    if (!esDocente || Number(studentDetailTrabajoId) <= 0) return
    const detailStudentId = Number.parseInt(teacherDetailStudentId, 10)
    if (!Number.isInteger(detailStudentId) || detailStudentId <= 0) return
    const reviewDelivery = getWorkspaceDeliveryByStudent(studentDetailTrabajoId, detailStudentId)
    if (!reviewDelivery) return
    const key = `${studentDetailTrabajoId}_${detailStudentId}`
    if (teacherRubricStatusByKey?.[key]) return
    setTeacherRubricStatusByKey((prev) => ({
      ...prev,
      [key]: (reviewDelivery?.rubricStatus && typeof reviewDelivery.rubricStatus === 'object') ? reviewDelivery.rubricStatus : {},
    }))
  }, [esDocente, studentDetailTrabajoId, teacherDetailStudentId, workspaceDeliveriesByTrabajo, teacherRubricStatusByKey])

  useEffect(() => {
    if (!esDocente || Number(studentDetailTrabajoId) <= 0) return
    const detailStudentId = Number.parseInt(teacherDetailStudentId, 10)
    if (!Number.isInteger(detailStudentId) || detailStudentId <= 0) return
    const reviewDelivery = getWorkspaceDeliveryByStudent(studentDetailTrabajoId, detailStudentId)
    const groupMembers = getGroupMembersForStudent(studentDetailTrabajoId, detailStudentId)
    const stored = (reviewDelivery?.individualAssessments && typeof reviewDelivery.individualAssessments === 'object')
      ? reviewDelivery.individualAssessments
      : {}
    const nextDraft = {}
    groupMembers.forEach((member) => {
      const memberId = String(member?.id || '').trim()
      if (!memberId) return
      const existing = stored?.[memberId] || {}
      nextDraft[memberId] = {
        grade: existing?.grade ?? '',
        evidence: existing?.evidence ?? '',
        feedback: existing?.feedback ?? '',
        role: existing?.role || member?.rol || '',
      }
    })
    setIndividualReviewDraftByMember(nextDraft)
  }, [esDocente, studentDetailTrabajoId, teacherDetailStudentId, workspaceDeliveriesByTrabajo])

  useEffect(() => {
    if (!esDocente || typeof window === 'undefined') return
    if (Number(studentDetailTrabajoId) > 0) return
    const raw = window.localStorage.getItem(DELIVERY_CONTEXT_KEY)
    if (!raw) return
    try {
      const parsed = JSON.parse(raw)
      const trabajoId = Number.parseInt(parsed?.trabajoId, 10)
      const studentId = Number.parseInt(parsed?.studentId, 10)
      const createdAt = Number(parsed?.createdAt || 0)
      const isFresh = Number.isFinite(createdAt) && (Date.now() - createdAt) < (1000 * 60 * 30)
      const existsTrabajo = (trabajos || []).some((item) => Number(item?.id) === trabajoId)
      if (isFresh && existsTrabajo && Number.isInteger(studentId) && studentId > 0) {
        setTab('trabajo')
        setStudentDetailTrabajoId(trabajoId)
        setTeacherDetailStudentId(String(studentId))
      }
    } catch {
      // noop
    } finally {
      window.localStorage.removeItem(DELIVERY_CONTEXT_KEY)
    }
  }, [esDocente, studentDetailTrabajoId, trabajos])
  return (
    <div className="px-8 pt-6 pb-8" style={{ '--accent': clase.color }}>
      {/* Tabs superiores */}
      <div className="flex items-center border-b border-slate-200 pb-2 mb-4">
        <div className="flex items-center gap-6">
          <button
            onClick={() => setTab('tablon')}
            className="text-sm font-semibold relative pb-2"
            style={{ color: tab === 'tablon' ? clase.color : '#8FADA9' }}
          >
            Tablon
            {tab === 'tablon' && (
              <span className="absolute left-0 -bottom-[9px] h-[3px] w-full rounded-full" style={{ background: 'var(--accent)' }} />
            )}
          </button>
          <button
            onClick={() => setTab('trabajo')}
            className="text-sm font-semibold relative pb-2"
            style={{ color: tab === 'trabajo' ? clase.color : '#8FADA9' }}
          >
            Trabajo de clase
            {tab === 'trabajo' && (
              <span className="absolute left-0 -bottom-[9px] h-[3px] w-full rounded-full" style={{ background: 'var(--accent)' }} />
            )}
          </button>
          <button
            onClick={() => setTab('personas')}
            className="text-sm font-semibold relative pb-2"
            style={{ color: tab === 'personas' ? clase.color : '#8FADA9' }}
          >
            Personas
            {tab === 'personas' && (
              <span className="absolute left-0 -bottom-[9px] h-[3px] w-full rounded-full" style={{ background: 'var(--accent)' }} />
            )}
          </button>
          <button
            onClick={() => setTab('recursos')}
            className="text-sm font-semibold relative pb-2"
            style={{ color: tab === 'recursos' ? clase.color : '#8FADA9' }}
          >
            Recursos
            {tab === 'recursos' && (
              <span className="absolute left-0 -bottom-[9px] h-[3px] w-full rounded-full" style={{ background: 'var(--accent)' }} />
            )}
          </button>
        </div>
      </div>

      {/* Hero */}
      {!(tab === 'trabajo' && Number(studentDetailTrabajoId) > 0) && (
        <div
          className="relative rounded-2xl overflow-hidden h-48 md:h-56"
          style={{
            backgroundImage: `linear-gradient(180deg, rgba(15,23,42,0.24) 0%, rgba(15,23,42,0.30) 100%), url(${clase.imagen})`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            boxShadow: 'none',
          }}
        >
          <div className="relative z-10 p-6">
            {modulo?.nombre && (
              <div className="inline-flex items-center rounded-full bg-white/20 px-2.5 py-1 text-[11px] font-semibold text-white mb-2">
                {modulo.nombre}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'tablon' && (
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-[260px_minmax(0,1fr)] gap-6">
          {/* Sidebar de entregas */}
          <div className="rounded-xl border border-[#b8e7e1] bg-gradient-to-b from-white to-[#f0fbf9] p-4 shadow-[0_16px_35px_-24px_rgba(15,118,110,0.45)]">
            <div className="text-sm font-semibold text-slate-800 mb-2">Proximas entregas</div>
            <div className="text-xs text-slate-400 mb-3">No dejes tareas para el final</div>
              <div className="flex flex-col gap-3">
                {entregas.map(item => (
                  <div
                    key={item.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => openTrabajoDetalle(item.id)}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') openTrabajoDetalle(item.id) }}
                    className="w-full text-left rounded-lg border border-[#cdebe7] bg-white/90 px-3 py-2 cursor-pointer transition-all hover:-translate-y-0.5 hover:border-[#1A9D87] hover:shadow-[0_14px_24px_-20px_rgba(15,118,110,0.8)]"
                  >
                    <div className="text-sm font-medium text-slate-700">{item.titulo}</div>
                    <div className="text-xs text-slate-400">
                      {item.fecha}  -  {' '}
                      <span className={item.estado === 'No entregado' ? 'font-semibold text-red-600' : ''}>
                        {item.estado}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            <button className="mt-4 w-full text-xs font-medium py-2 rounded-lg border border-[#b8e7e1] bg-white text-slate-600 transition hover:border-[#14b8a6] hover:text-[#0f766e]">
              Ver todo
            </button>
          </div>

          {/* Feed */}
          <div className="flex flex-col gap-4">
            <div className="rounded-xl border border-[#b8e7e1] bg-gradient-to-r from-white to-[#f0fbf9] p-4 shadow-[0_14px_30px_-24px_rgba(15,118,110,0.45)]">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2">
                  <div
                    className="h-10 w-10 rounded-full overflow-hidden flex items-center justify-center"
                    style={{ background: '#E4F6F3', border: '1px solid #A8E4D8' }}
                  >
                    {avatarUrl && avatarErrorFor !== avatarUrl ? (
                      <img
                        src={avatarUrl}
                        alt="Foto de perfil"
                        className="w-full h-full object-cover"
                        onError={() => setAvatarErrorFor(avatarUrl)}
                      />
                    ) : (
                      <span className="text-xs font-semibold text-[#1C2B2A]">
                        {(usuario?.nombre || 'U').trim().charAt(0).toUpperCase()}
                      </span>
                    )}
                  </div>
                  {esDocente && (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#E4F6F3] text-[#1C2B2A] border border-[#A8E4D8]">
                      Docente
                    </span>
                  )}
                </div>
                <div className="flex-1">
                  <input
                    placeholder="Comparte un anuncio con tu clase"
                    className="w-full bg-white border border-[#b8e7e1] rounded-lg px-3 py-2 text-sm text-slate-700 focus:border-[#14b8a6] focus:outline-none"
                  />
                </div>
                <button className="text-sm font-medium px-4 py-2 rounded-lg" style={{ background: 'var(--accent)', color: accentTextColor }}>
                  Nuevo anuncio
                </button>
              </div>
            </div>

            {feedEntries.length === 0 && (
              <div className="rounded-xl border border-[#b8e7e1] bg-white p-4 shadow-[0_10px_24px_-20px_rgba(15,118,110,0.45)] text-sm text-slate-500">
                Aun no hay publicaciones en el tablon.
              </div>
            )}

            {feedEntries.map((a) => (
              <div
                key={a.id}
                role="button"
                tabIndex={0}
                onClick={() => openTrabajoDetalle(a.assignmentId)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') openTrabajoDetalle(a.assignmentId) }}
                className="w-full text-left rounded-xl border border-[#b8e7e1] bg-white p-4 shadow-[0_12px_28px_-22px_rgba(15,118,110,0.55)] cursor-pointer transition-all hover:-translate-y-0.5 hover:border-[#1A9D87] hover:shadow-[0_18px_32px_-20px_rgba(15,118,110,0.65)]"
              >
                <div className="flex items-start gap-3">
                  <div
                    className="h-10 w-10 rounded-full flex items-center justify-center"
                    style={{ background: clase.color, color: accentTextColor }}
                  >
                    <IconFile />
                  </div>
                  <div className="flex-1">
                    <div className="text-sm text-slate-700">
                      <span className="font-semibold">{a.teacherName || clase.docente}</span> ha publicado una nueva tarea: {a.assignmentName || 'Tarea'}
                    </div>
                    <div className="text-xs text-slate-400 mt-1">{a.createdAt ? new Date(a.createdAt).toLocaleString() : ''}</div>
                  </div>
                  <span className="hover:opacity-80" style={{ color: clase.color }}>
                    <IconMore />
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'trabajo' && (
        <div className="mt-4">
          {Number(studentDetailTrabajoId) > 0 ? null : (
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base md:text-lg font-semibold text-slate-800">Trabajos de clase</h3>
            {esDocente && (
              <button
                onClick={abrirCrearTrabajo}
                className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-white font-semibold text-base"
                style={{ background: '#14B8A6' }}
              >
                <span className="text-xl leading-none">+</span>
                Crear
              </button>
            )}
          </div>
          )}
          {Number(studentDetailTrabajoId) > 0 ? null : <div className="mt-5 border-t border-slate-300" />}

          {Number(studentDetailTrabajoId) > 0 && (() => {
            const trabajo = (trabajos || []).find((item) => Number(item.id) === Number(studentDetailTrabajoId))
            if (!trabajo) return null
            const deliverables = getTrabajoDeliverables(trabajo)
            const rubrica = getTrabajoRubrica(trabajo)
            const rubricaTemplateModel = getRubricaTemplateViewModel(trabajo)
            const deliveryClosedForStudent = isDeliveryClosedForStudent(trabajo)
            const detailStudentId = esDocente ? Number.parseInt(teacherDetailStudentId, 10) : toNumericUserId(usuario?.id)
            const targetUserId = getChatTargetUserId(trabajo, detailStudentId)
            const threadKey = getChatThreadKey(trabajo.id, targetUserId)
            const chatMessages = chatMessagesByTrabajo?.[threadKey] || []
            const chatLoading = Boolean(chatLoadingByTrabajo?.[threadKey])
            const chatUnavailable = Boolean(chatUnavailableByTrabajo?.[threadKey])
            const reviewDelivery = esDocente && detailStudentId ? getWorkspaceDeliveryByStudent(trabajo.id, detailStudentId) : null
            const featuredItems = Array.isArray(workspaceFeaturedByTrabajo?.[trabajo.id]) ? workspaceFeaturedByTrabajo[trabajo.id] : []
            const currentDeliveryFeatureKey = reviewDelivery ? getDeliveryFeatureKey(trabajo.id, reviewDelivery) : ''
            const isCurrentDeliveryFeatured = Boolean(currentDeliveryFeatureKey) && featuredItems.some((item) => String(item?.deliveryKey || '') === currentDeliveryFeatureKey)
            const teacherDeliveries = esDocente
              ? (Array.isArray(workspaceDeliveriesByTrabajo?.[trabajo.id]) ? workspaceDeliveriesByTrabajo[trabajo.id] : [])
              : []
            const teacherFeedbackHistory = esDocente
              ? (Array.isArray(workspaceFeedbackHistoryByTrabajo?.[trabajo.id]) ? workspaceFeedbackHistoryByTrabajo[trabajo.id] : [])
              : []
            const teacherActionKey = `${trabajo.id}_${detailStudentId || 'na'}`
            const teacherActionMode = teacherActionModeByStudent?.[teacherActionKey] || ''
            const infoTabKey = `${trabajo.id}_${detailStudentId || 'na'}`
            const activeInfoTab = deliveryInfoTabByKey?.[infoTabKey] || 'historial'
            const rubricStatus = (teacherRubricStatusByKey?.[teacherActionKey] && typeof teacherRubricStatusByKey[teacherActionKey] === 'object')
              ? teacherRubricStatusByKey[teacherActionKey]
              : {}
            const rubricPositiveTotal = rubrica.reduce((sum, criterion, idx) => {
              const key = String(criterion.criterionId || `c${idx + 1}`)
              const state = Number(rubricStatus?.[key] || 0)
              return state > 0 ? sum + (Number(criterion.points || 0) || 0) : sum
            }, 0)
            const reviewStatus = String(reviewDelivery?.reviewStatus || '').toLowerCase()
            const isReturned = reviewStatus === 'returned'
            const isApproved = reviewStatus === 'approved'
            const reviewGroupMembers = getGroupMembersForStudent(trabajo.id, detailStudentId)
            const studentDelivery = !esDocente ? getWorkspaceDeliveryByStudent(trabajo.id, detailStudentId) : null
            const infoDelivery = esDocente ? reviewDelivery : studentDelivery
            const teacherFeedbackEventsAggregate = esDocente
              ? teacherDeliveries.flatMap((delivery, idx) => {
                const direct = Array.isArray(delivery?.feedbackEvents) ? delivery.feedbackEvents : []
                if (direct.length > 0) return direct
                if (String(delivery?.reviewStatus || '').toLowerCase() === 'returned' && String(delivery?.teacherFeedback || '').trim()) {
                  return [{
                    id: `fallback_evt_teacher_${trabajo.id}_${idx}`,
                    type: 'devolucion',
                    message: String(delivery?.teacherFeedback || '').trim(),
                    createdAt: delivery?.reviewedAt || delivery?.submittedAt || new Date().toISOString(),
                  }]
                }
                return []
              })
              : []
            const infoFeedbackEventsBase = Array.isArray(infoDelivery?.feedbackEvents) ? infoDelivery.feedbackEvents : []
            const currentFallbackEvent = (String(infoDelivery?.reviewStatus || '').toLowerCase() === 'returned' && String(infoDelivery?.teacherFeedback || '').trim())
              ? [{
                id: `fallback_evt_${trabajo.id}_${detailStudentId || 'na'}`,
                type: 'devolucion',
                message: String(infoDelivery?.teacherFeedback || '').trim(),
                createdAt: infoDelivery?.reviewedAt || infoDelivery?.submittedAt || new Date().toISOString(),
              }]
              : []
            const infoFeedbackEvents = esDocente
              ? [
                  ...teacherFeedbackEventsAggregate,
                  ...teacherFeedbackHistory.map((evt, idx) => ({
                    id: evt?.id || `fh_${trabajo.id}_${idx}`,
                    type: evt?.type || 'devolucion',
                    message: evt?.reason || evt?.message || '',
                    createdAt: evt?.createdAt || '',
                  })),
                  ...infoFeedbackEventsBase,
                  ...currentFallbackEvent,
                ]
                  .filter((evt) => String(evt?.message || '').trim())
                  .sort((a, b) => new Date(b?.createdAt || 0).getTime() - new Date(a?.createdAt || 0).getTime())
              : (infoFeedbackEventsBase.length > 0 ? infoFeedbackEventsBase : currentFallbackEvent)
            const studentReviewStatus = String(studentDelivery?.reviewStatus || '').toLowerCase()
            const isStudentReturned = studentReviewStatus === 'returned'
            const hasTeacherReturnedAtLeastOnce = Array.isArray(studentDelivery?.feedbackEvents)
              ? studentDelivery.feedbackEvents.some((event) => String(event?.type || '').toLowerCase() === 'devolucion')
              : false
            const alreadyDelivered = hasStudentDelivery(trabajo.id)
            const nextPendingDeliverable = deliverables.find((deliverable) => {
              const versions = versionedDeliveriesByTrabajo?.[trabajo.id]?.[deliverable.id] || []
              return versions.length === 0
            }) || null
            const allDeliverablesCompleted = deliverables.length > 0 ? !nextPendingDeliverable : alreadyDelivered
            const canSubmitBase = !esDocente && !deliveryClosedForStudent && !allDeliverablesCompleted
            const targetDeliverableId = nextPendingDeliverable?.id || deliverables?.[0]?.id || 'general'
            const targetVersions = versionedDeliveriesByTrabajo?.[trabajo.id]?.[targetDeliverableId] || []
            const repoDeliveredForTarget = targetVersions.some((entry) => String(entry?.type || '').toLowerCase() === 'github')
            const fileDeliveredForTarget = targetVersions.some((entry) => String(entry?.type || '').toLowerCase() === 'file')
            const canSubmitFile = canSubmitBase && !fileDeliveredForTarget
            const canSubmitRepo = canSubmitBase && !repoDeliveredForTarget
            const selectedFile = draftFilesByTrabajo?.[trabajo.id]
            const selectedFileVisual = selectedFile ? getFileTypeVisual(selectedFile.name, selectedFile.type) : null
            const deliveryZoneLoading = Boolean(workspaceLoadingByTrabajo?.[trabajo.id])
            return (
              <div className="mt-0 w-full min-h-[calc(100vh-120px)] rounded-2xl border border-[#9fded7] bg-gradient-to-br from-[#e9f8f6] via-[#d7f3ef] to-[#c7ece6] p-4 md:p-6 shadow-[0_24px_60px_-24px_rgba(15,118,110,0.35)]">
                <div className="flex items-center justify-between gap-3 rounded-xl border border-[#0f766e]/30 bg-gradient-to-r from-[#0f766e] via-[#0d9488] to-[#14b8a6] px-4 py-3 md:px-5 md:py-4 shadow-lg">
                  <div>
                    <div className="text-xl md:text-2xl font-semibold text-white">{trabajo.name || 'Tarea'}</div>
                    <div className="mt-1 text-xs md:text-sm text-[#ccfbf1]">Zona de entrega</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setStudentDetailTrabajoId(null)
                      setTeacherDetailStudentId(null)
                    }}
                    className="rounded-lg border border-white/40 bg-white/15 px-3 py-1.5 text-sm font-semibold text-white backdrop-blur hover:bg-white/25"
                  >
                    Volver
                  </button>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
                  <div className="lg:col-span-5 rounded-2xl border border-[#b8e7e1] bg-white/90 p-4 md:p-5 shadow-[0_14px_35px_-22px_rgba(13,148,136,0.35)] backdrop-blur">
                    <div className="inline-flex items-center rounded-full border border-[#99d9d0] bg-[#e6f7f4] px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-[#0f766e]">
                      Resumen
                    </div>
                    <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
                      <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Fecha de entrega</div>
                      <div className="mt-1 text-sm font-semibold text-slate-800">{getDueDateLabelFromComments(trabajo.comentarios || '')}</div>
                    </div>
                    <div className="mt-4 rounded-xl border border-slate-200 bg-white p-3">
                      <div className="text-xs font-semibold uppercase tracking-wide text-slate-600 mb-2">Entregables</div>
                      {deliverables.length === 0 && <div className="text-xs text-slate-500">No hay entregables definidos.</div>}
                      <div className="space-y-2">
                        {deliverables.map((deliverable) => {
                          const versions = versionedDeliveriesByTrabajo?.[trabajo.id]?.[deliverable.id] || []
                          return (
                            <div key={deliverable.id} className="rounded-lg border border-slate-200 bg-gradient-to-r from-white to-slate-50 p-2.5">
                              <div className="text-xs font-semibold text-slate-700">{deliverable.fase}: {deliverable.titulo}</div>
                              <div className="mt-1 text-[11px] text-slate-500">Fecha de fase: {deliverable.fechaEntrega || 'Sin fecha'}</div>
                              <div className="mt-1 text-[11px] text-slate-500">{versions.length} entrega(s)</div>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  </div>

                  <div className={`lg:col-span-7 rounded-2xl border p-4 md:p-5 shadow-[0_20px_45px_-28px_rgba(15,118,110,0.45)] ${deliveryClosedForStudent ? 'border-slate-300 bg-gradient-to-b from-[#f1f5f9] to-[#e5e7eb]' : 'border-[#9fded7] bg-gradient-to-b from-[#d3f1ed] to-[#eaf9f6]'}`}>
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <div className="text-base font-semibold text-slate-800">Zona de entrega</div>
                      {esDocente && reviewDelivery && (
                        <button
                          type="button"
                          onClick={() => toggleFeaturedDelivery({ trabajo, delivery: reviewDelivery })}
                          disabled={updatingFeaturedKey === currentDeliveryFeatureKey}
                          className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold ${isCurrentDeliveryFeatured ? 'border-amber-300 bg-amber-50 text-amber-700' : 'border-slate-300 bg-white text-slate-700'} disabled:opacity-60`}
                          title={isCurrentDeliveryFeatured ? 'Quitar de galeria' : 'Marcar como finalista en galeria'}
                        >
                          {isCurrentDeliveryFeatured ? '★ Finalista' : '☆ Marcar finalista'}
                        </button>
                      )}
                      {!esDocente && infoDelivery && (
                        <button
                          type="button"
                          onClick={() => downloadDeliveryPdf({
                            trabajo,
                            delivery: infoDelivery,
                            feedbackEvents: infoFeedbackEvents,
                            claseNombre: clase?.nombre,
                            viewerName: usuario?.nombre,
                          })}
                          className="rounded-md border border-[#0f766e] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0f766e] hover:bg-[#ecfdf9]"
                        >
                          Descargar
                        </button>
                      )}
                      {esDocente && reviewDelivery && (
                        <button
                          type="button"
                          onClick={() => downloadDeliveryPdf({
                            trabajo,
                            delivery: reviewDelivery,
                            feedbackEvents: infoFeedbackEvents,
                            claseNombre: clase?.nombre,
                            viewerName: usuario?.nombre,
                          })}
                          className="rounded-md border border-[#0f766e] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0f766e] hover:bg-[#ecfdf9]"
                        >
                          Descargar
                        </button>
                      )}
                    </div>
                    {deliveryZoneLoading && (
                      <div className="mb-3 rounded-lg border border-[#9fded7] bg-[#ecfaf7] px-3 py-2 text-xs font-semibold text-[#0f766e]">
                        Cargando zona de entrega...
                      </div>
                    )}
                    <div className="mb-3 rounded-lg border border-slate-200 bg-white p-2">
                      <div className="flex flex-wrap items-center gap-2">
                        {[
                          { id: 'historial', label: 'Historial' },
                          { id: 'bitacora', label: 'Bitacora' },
                          { id: 'resultados', label: 'Resultados' },
                        ].map((tabItem) => (
                          <button
                            key={tabItem.id}
                            type="button"
                            onClick={() => setDeliveryInfoTabByKey((prev) => ({ ...prev, [infoTabKey]: tabItem.id }))}
                            className={`rounded-md px-2.5 py-1 text-xs font-semibold ${activeInfoTab === tabItem.id ? 'bg-[#0f766e] text-white' : 'border border-slate-300 bg-white text-slate-700'}`}
                          >
                            {tabItem.label}
                          </button>
                        ))}
                      </div>
                      {activeInfoTab === 'historial' && (
                        <div className="mt-2 space-y-2">
                          {infoFeedbackEvents.length > 0 ? infoFeedbackEvents.map((evt) => (
                            <div key={evt.id || `${evt.type}_${evt.createdAt}`} className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2">
                              <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">{evt.type === 'devolucion' ? 'Devolucion' : 'Calificacion'}</div>
                              <div className="text-xs text-slate-700">{evt.message || 'Sin detalle'}</div>
                              <div className="text-[11px] text-slate-500 mt-1">{evt.createdAt ? new Date(evt.createdAt).toLocaleString() : ''}</div>
                            </div>
                          )) : <div className="text-xs text-slate-500">Sin devoluciones/calificaciones registradas.</div>}
                        </div>
                      )}
                      {activeInfoTab === 'bitacora' && (
                        <div className="mt-2 space-y-2">
                          {(Array.isArray(infoDelivery?.versions) ? infoDelivery.versions : []).map((entry, idx) => (
                            <div key={`${entry?.createdAt || idx}_${entry?.version || idx}`} className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2">
                              <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">Entrega de fase</div>
                              <div className="text-xs text-slate-700">
                                {(infoDelivery?.studentName || 'Estudiante')} entrego {entry?.label || `version ${entry?.version || idx + 1}`}
                              </div>
                              <div className="text-[11px] text-slate-500 mt-1">{entry?.createdAt ? new Date(entry.createdAt).toLocaleString() : ''}</div>
                            </div>
                          ))}
                          {(!Array.isArray(infoDelivery?.versions) || infoDelivery.versions.length === 0) && (
                            <div className="text-xs text-slate-500">Sin registros de entregas en bitacora.</div>
                          )}
                        </div>
                      )}
                      {activeInfoTab === 'resultados' && (
                        <div className="mt-2 grid grid-cols-1 md:grid-cols-2 gap-2">
                          <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
                            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">Rubrica</div>
                            <div>Total acumulado: {rubricPositiveTotal}</div>
                          </div>
                          <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
                            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">Calificacion</div>
                            <div>{String(infoDelivery?.grade || teacherReviewDraft.grade || 'Sin calificar')}</div>
                          </div>
                          <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
                            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">Total devoluciones</div>
                            <div>{infoFeedbackEvents.filter((e) => e?.type === 'devolucion').length}</div>
                          </div>
                          <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
                            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">Estado</div>
                            <div>{String(infoDelivery?.reviewStatus || 'pending')}</div>
                          </div>
                        </div>
                      )}
                    </div>
                    {!esDocente && (
                      <div className="mb-3 rounded-lg border border-[#b8e7e1] bg-white p-3">
                        <div className="mb-2 text-sm font-semibold text-slate-700">Rubrica de evaluacion</div>
                        <div className="text-[11px] text-slate-500 mb-2">{rubricaTemplateModel?.title || 'Matriz de evaluacion del proyecto'}</div>
                        <div className="overflow-x-auto rounded-md border border-slate-200">
                          <table className="min-w-[640px] w-full text-xs">
                            <thead>
                              <tr className="bg-[#ecfaf7] text-slate-700">
                                <th className="px-2 py-2 text-left">Nivel</th>
                                {(rubricaTemplateModel?.columns || []).map((col) => (
                                  <th key={col.id} className="px-2 py-2 text-left">{col?.name || 'Criterio'}</th>
                                ))}
                                <th className="px-2 py-2 text-left">Puntos</th>
                              </tr>
                            </thead>
                            <tbody>
                              {(rubricaTemplateModel?.rows || []).map((row) => (
                                <tr key={row.id} className="border-t border-slate-100">
                                  <td className="px-2 py-2 font-semibold text-slate-700">{row?.name || 'Nivel'}</td>
                                  {(Array.isArray(row?.cells) ? row.cells : []).map((cell, idx) => (
                                    <td key={`${row.id}_${idx}`} className="px-2 py-2 text-slate-600">{String(cell || '-')}</td>
                                  ))}
                                  <td className="px-2 py-2 text-slate-700">{Number(row?.points || 0) || 0}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                      {esDocente && reviewDelivery && (
                        <div className="mb-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                            <div className="text-sm font-semibold text-slate-700">Archivos enviados por el estudiante</div>
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  saveDeliveryContext(trabajo.id, detailStudentId)
                                  navigate('/retroalimentacion', {
                                    state: {
                                      fromDeliveryZone: true,
                                      fromPath: location.pathname,
                                      classId: taller?.id,
                                      assignmentId: trabajo.id,
                                      studentId: detailStudentId,
                                    },
                                  })
                                }}
                                className="rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-100"
                              >
                                Ir a devolucion
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  saveDeliveryContext(trabajo.id, detailStudentId)
                                  navigate('/versiones', {
                                    state: {
                                      fromDeliveryZone: true,
                                      fromPath: location.pathname,
                                      classId: taller?.id,
                                      assignmentId: trabajo.id,
                                      studentId: detailStudentId,
                                    },
                                  })
                                }}
                                className="rounded-md border border-[#0f766e] bg-[#ecfdf9] px-2.5 py-1 text-[11px] font-semibold text-[#0f766e] hover:bg-[#d1fae5]"
                              >
                                Ir a control de versiones
                              </button>
                            </div>
                          </div>
                          {(!Array.isArray(reviewDelivery?.versions) || reviewDelivery.versions.length === 0) && !String(reviewDelivery?.link || '').trim() && (
                            <div className="text-xs text-slate-500">Aun no hay archivos o enlaces enviados.</div>
                          )}
                          <div className="space-y-2">
                            {String(reviewDelivery?.link || '').trim() && (
                              <div className="rounded-md border border-slate-200 bg-white px-3 py-2">
                                <div className="text-[11px] text-slate-500">Repositorio principal</div>
                                <a
                                  href={String(reviewDelivery.link).trim()}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-xs font-semibold text-[#0f766e] underline break-all"
                                >
                                  {String(reviewDelivery.link).trim()}
                                </a>
                              </div>
                            )}
                            {(Array.isArray(reviewDelivery?.versions) ? reviewDelivery.versions : []).map((entry, idx) => {
                              const isGithub = entry?.type === 'github'
                              const hasFileData = Boolean(String(entry?.data || '').trim())
                              const hasFileName = Boolean(String(entry?.fileName || '').trim())
                              const fileName = String(entry?.fileName || '').trim()
                              const lowerName = fileName.toLowerCase()
                              const isPdf = lowerName.endsWith('.pdf')
                              const isDocx = lowerName.endsWith('.docx') || lowerName.endsWith('.doc')
                              const isPowerBi = lowerName.endsWith('.pbix') || lowerName.endsWith('.pbit')
                              const fileTypeLabel = isPdf ? 'PDF' : isDocx ? 'DOCX' : isPowerBi ? 'Power BI' : 'Archivo'
                              const createdLabel = entry?.createdAt
                                ? new Date(entry.createdAt).toLocaleString()
                                : 'Sin fecha'
                              return (
                                <div key={`${entry?.version || idx}_${entry?.createdAt || idx}`} className="rounded-md border border-slate-200 bg-white px-3 py-2">
                                  <div className="flex items-center justify-between gap-2">
                                    <div className="text-xs font-semibold text-slate-700">
                                      {entry?.label || `Entrega v${entry?.version || idx + 1}`}
                                    </div>
                                    <div className="text-[11px] text-slate-500">{fileTypeLabel} - {createdLabel}</div>
                                  </div>
                                  {isGithub && String(entry?.url || '').trim() && (
                                    <a
                                      href={String(entry.url).trim()}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="mt-1 inline-block text-xs font-semibold text-[#0f766e] underline break-all"
                                    >
                                      Abrir enlace GitHub
                                    </a>
                                  )}
                                  {!isGithub && hasFileData && (
                                    <div className="mt-1 flex flex-wrap gap-2">
                                      <a
                                        href={String(entry.data)}
                                        download={String(entry?.fileName || `entrega_v${entry?.version || idx + 1}`)}
                                        className="inline-block rounded-md border border-[#0f766e] bg-[#ecfdf9] px-2 py-1 text-xs font-semibold text-[#0f766e]"
                                      >
                                        Descargar
                                      </a>
                                    </div>
                                  )}
                                  {!isGithub && !hasFileData && (
                                    <div className="mt-1 text-[11px] text-slate-500">
                                      Archivo registrado (sin adjunto recuperable en esta vista).
                                    </div>
                                  )}
                                </div>
                              )
                            })}
                          </div>
                        </div>
                      )}
                      {deliveryClosedForStudent && (
                        <div className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                          No entregado. La fecha de entrega vencio y la tarea se cerro.
                        </div>
                      )}
                      {allDeliverablesCompleted && !esDocente && (
                        <div className="mb-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
                          Todas las fases fueron entregadas. El maestro ya puede ver tu entrega completa.
                        </div>
                      )}
                      {!allDeliverablesCompleted && nextPendingDeliverable && !esDocente && (
                        <div className="mb-3 rounded-lg border border-cyan-200 bg-cyan-50 px-3 py-2 text-xs font-semibold text-cyan-800">
                          Siguiente fase a entregar: {nextPendingDeliverable.fase} - {nextPendingDeliverable.titulo}
                        </div>
                      )}
                      {!esDocente && String(studentDelivery?.reviewStatus || '') === 'returned' && String(studentDelivery?.teacherFeedback || '').trim() && (
                        <button
                          type="button"
                          onClick={() => {
                            setPrivateCommentDraftByTrabajo((prev) => ({
                              ...prev,
                              [`_show_reason_${trabajo.id}`]: !prev?.[`_show_reason_${trabajo.id}`],
                            }))
                          }}
                          className="mb-3 w-full rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-left shadow-sm transition hover:bg-amber-100"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-amber-800">Devolucion del maestro</span>
                            <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-amber-500" />
                          </div>
                          <div className="mt-1 text-[11px] text-amber-700">Haz clic para ver el motivo de la devolucion.</div>
                          {Boolean(privateCommentDraftByTrabajo?.[`_show_reason_${trabajo.id}`]) && (
                            <div className="mt-2 rounded-lg border border-amber-200 bg-white px-3 py-2 text-xs text-slate-700">
                              {studentDelivery.teacherFeedback}
                            </div>
                          )}
                        </button>
                      )}
                      {!esDocente && <label className={`group block rounded-2xl border-2 border-dashed p-6 text-center transition-all ${!canSubmitFile ? 'cursor-not-allowed border-slate-300 bg-slate-200 opacity-80 shadow-[inset_0_0_0_1px_rgba(148,163,184,0.25)]' : 'cursor-pointer border-[#14b8a6] bg-white shadow-[0_16px_32px_-24px_rgba(15,118,110,0.5)] hover:-translate-y-0.5 hover:border-[#0f766e] hover:shadow-[0_20px_45px_-24px_rgba(15,118,110,0.65)]'}`}>
                        <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-[#14b8a6] to-[#0f766e] text-white shadow-md">
                          <span className="text-lg leading-none">+</span>
                        </div>
                        <div className="text-sm font-semibold text-[#0F766E] tracking-wide">Subir archivo</div>
                        <div className="mt-1 text-xs text-slate-600">
                          {!canSubmitFile
                            ? (esDocente ? 'Vista docente: solo lectura' : allDeliverablesCompleted ? 'Todas las fases ya fueron entregadas' : 'Entrega cerrada por vencimiento')
                            : 'Haz clic para adjuntar archivo'}
                        </div>
                        <input
                          type="file"
                          className="hidden"
                          disabled={!canSubmitFile}
                          onChange={(e) => {
                            const file = e.target.files?.[0]
                            if (!file || !canSubmitFile) return
                            setDraftFilesByTrabajo((prev) => ({ ...prev, [trabajo.id]: file }))
                            e.target.value = ''
                          }}
                        />
                      </label>}
                      {!esDocente && selectedFile?.name && (
                        <div className="mt-2 rounded-lg border border-[#b8e7e1] bg-white px-3 py-2 text-xs text-slate-600">
                          <div className="flex items-center gap-2">
                            <span className={`inline-flex min-w-[34px] items-center justify-center rounded-md px-1.5 py-1 text-[10px] font-bold ${selectedFileVisual.bg} ${selectedFileVisual.fg}`}>{selectedFileVisual.icon}</span>
                            <div>
                              <div className="font-semibold text-slate-700">{selectedFile.name}</div>
                              <div className="text-[11px] text-slate-500">{selectedFileVisual.label}</div>
                            </div>
                          </div>
                        </div>
                      )}
                      {!esDocente && hasTeacherReturnedAtLeastOnce && <div className="mt-3 rounded-xl border border-[#b8e7e1] bg-white p-3">
                        <div className="text-xs font-semibold uppercase tracking-wide text-slate-600 mb-2">Descripcion de cambios para reentrega</div>
                        <textarea
                          value={privateCommentDraftByTrabajo?.[trabajo.id] || ''}
                          onChange={(e) => setPrivateCommentDraftByTrabajo((prev) => ({ ...prev, [trabajo.id]: e.target.value }))}
                          rows={3}
                          placeholder="Explica que cambiaste en esta version..."
                          className="w-full rounded-lg border border-[#9fded7] bg-white px-3 py-2 text-xs text-slate-700 focus:border-[#14b8a6] focus:outline-none"
                        />
                      </div>}
                      {!esDocente && <button
                        type="button"
                        disabled={!canSubmitFile || !draftFilesByTrabajo?.[trabajo.id]}
                        onClick={async () => {
                          const file = draftFilesByTrabajo?.[trabajo.id]
                          const changes = String(privateCommentDraftByTrabajo?.[trabajo.id] || '').trim()
                          if (!file || !canSubmitFile) return
                          await appendVersionedDelivery({
                            trabajoId: trabajo.id,
                            deliverableId: targetDeliverableId,
                            mode: 'file',
                            file,
                            privateComment: changes,
                          })
                        }}
                        className="mt-2 w-full rounded-lg bg-gradient-to-r from-[#14b8a6] to-[#0f766e] px-3 py-2 text-xs font-semibold text-white shadow-md transition hover:from-[#0d9488] hover:to-[#115e59] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {allDeliverablesCompleted || fileDeliveredForTarget ? 'Entregado' : 'Entregar archivo'}
                      </button>}
                      {alreadyDelivered && !esDocente && (
                        <button
                          type="button"
                          onClick={() => cancelStudentDelivery(trabajo.id)}
                          className="mt-2 w-full rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-100"
                        >
                          Cancelar entrega
                        </button>
                      )}
                      {!esDocente && <div className="mt-4 rounded-xl border border-[#b8e7e1] bg-white/90 p-3">
                        <div className="text-xs font-semibold uppercase tracking-wide text-slate-600 mb-2">Entrega por repositorio</div>
                        <input
                          value={draftGithubLinks?.[trabajo.id] || ''}
                          onChange={(e) => setDraftGithubLinks((prev) => ({ ...prev, [trabajo.id]: e.target.value }))}
                          placeholder="https://github.com/usuario/repo"
                          disabled={!canSubmitRepo}
                          className="w-full rounded-lg border border-[#9fded7] bg-white px-3 py-2 text-xs text-slate-700 focus:border-[#14b8a6] focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={!canSubmitRepo}
                          onClick={async () => {
                            const changes = String(privateCommentDraftByTrabajo?.[trabajo.id] || '').trim()
                            if (!canSubmitRepo) return
                            await appendVersionedDelivery({
                              trabajoId: trabajo.id,
                              deliverableId: targetDeliverableId,
                              mode: 'github',
                              githubUrl: draftGithubLinks?.[trabajo.id] || '',
                              privateComment: changes,
                            })
                          }}
                          className="mt-2 w-full rounded-lg bg-gradient-to-r from-[#14b8a6] to-[#0f766e] px-3 py-2 text-xs font-semibold text-white shadow-md transition hover:from-[#0d9488] hover:to-[#115e59] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {repoDeliveredForTarget ? 'Entregado' : 'Entregar enlace GitHub'}
                        </button>
                      </div>}
                      <div id={`chat-section-${trabajo.id}`} className="mt-4 flex flex-col rounded-xl border border-[#b8e7e1] bg-white p-3 shadow-[0_10px_30px_-24px_rgba(15,118,110,0.45)]">
                        <div className="text-sm font-semibold text-slate-700 mb-2">Chat privado</div>
                        <div className={`${esDocente && reviewDelivery ? 'order-2 mt-4' : ''}`}>
                        <div className="mb-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-800">
                          Esta conversacion debe ser estrictamente profesional. Los mensajes son monitoreados por el director.
                        </div>
                        <div className="h-44 overflow-y-auto rounded-lg border border-[#d6efeb] bg-[#f8fdfc] p-2">
                          {chatUnavailable && <div className="text-[11px] text-amber-700">Chat no disponible temporalmente. Reinicia el backend para habilitarlo.</div>}
                          {chatLoading && <div className="text-[11px] text-slate-500">Cargando mensajes...</div>}
                          {!chatLoading && chatMessages.length === 0 && <div className="text-[11px] text-slate-500">No hay mensajes aun.</div>}
                          <div className="space-y-2">
                            {chatMessages.map((msg) => {
                              const mine = Number(msg?.authorUserId) === Number(usuario?.id)
                              return (
                                <div key={msg?.id || `${msg?.createdAt}_${msg?.authorUserId}`} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                                  <div className={`max-w-[82%] rounded-2xl px-3 py-2 text-xs shadow-sm ${mine ? 'bg-gradient-to-r from-[#14b8a6] to-[#0f766e] text-white' : 'bg-white border border-[#cfe9e4] text-slate-700'}`}>
                                    <div className={`font-semibold mb-0.5 ${mine ? 'text-white/90' : 'text-[#0f766e]'}`}>{msg?.authorName || 'Usuario'}</div>
                                    <div className="whitespace-pre-wrap break-words">{msg?.text || ''}</div>
                                    <div className={`mt-1 text-[10px] ${mine ? 'text-white/80' : 'text-slate-400'}`}>
                                      {msg?.createdAt ? new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                                    </div>
                                  </div>
                                </div>
                              )
                            })}
                          </div>
                        </div>
                        <div className="mt-2 flex gap-2">
                          <input
                            value={chatDraftByTrabajo?.[threadKey] || ''}
                            onChange={(e) => setChatDraftByTrabajo((prev) => ({ ...prev, [threadKey]: e.target.value }))}
                            placeholder="Escribe un mensaje..."
                            className="flex-1 rounded-lg border border-[#9fded7] bg-[#f2fbf9] px-3 py-2 text-sm text-slate-700 focus:border-[#14b8a6] focus:bg-white focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              const text = String(chatDraftByTrabajo?.[threadKey] || '').trim()
                              if (!text || !targetUserId || chatUnavailable) return
                              try {
                                const sent = await sendDeliveryChatMessage({ trabajoId: trabajo.id, targetUserId, text })
                                if (sent) {
                                  setChatDraftByTrabajo((prev) => ({ ...prev, [threadKey]: '' }))
                                  setChatMessagesByTrabajo((prev) => ({ ...prev, [threadKey]: [...(prev?.[threadKey] || []), sent] }))
                                  const recipientUserId = Number.parseInt(targetUserId, 10)
                                  const teacherUserId = Number.parseInt(taller?.raw?.teacher_user_id, 10)
                                  const intendedRecipientId = esDocente ? recipientUserId : teacherUserId
                                  if (intendedRecipientId > 0) {
                                    createNotification({
                                      type: 'delivery_chat',
                                      classId: taller?.id,
                                      assignmentId: trabajo.id,
                                      moduleId: modulo?.id || null,
                                      recipientUserIds: [intendedRecipientId],
                                      text: `${usuario?.nombre || 'Estudiante'} te envio un mensaje en ${trabajo.name || 'la tarea'}.`,
                                    })
                                  }
                                }
                              } catch {
                                // noop
                              }
                            }}
                            className="rounded-lg bg-gradient-to-r from-[#14b8a6] to-[#0f766e] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50 disabled:cursor-not-allowed"
                            disabled={chatUnavailable}
                          >
                            Enviar
                          </button>
                        </div>
                        </div>
                        {esDocente && reviewDelivery && (
                          <div className="order-1 mt-3 border-t border-slate-200 pt-3">
                            <div className="text-sm font-semibold text-slate-700 mb-2">Revision del maestro</div>
                            {rubrica.length > 0 && (
                              <div className="mb-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                                <div className="mb-2 flex items-center justify-between gap-2">
                                  <div className="text-xs font-semibold uppercase tracking-wide text-slate-600">Rubrica de evaluacion</div>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const bodyRows = rubrica.map((criterion, idx) => {
                                        const key = String(criterion.criterionId || `c${idx + 1}`)
                                        const state = Number(rubricStatus?.[key] || 0)
                                        const statusLabel = state > 0 ? 'Cumplido' : state < 0 ? 'No cumplido' : 'Sin evaluar'
                                        const points = state > 0 ? Number(criterion.points || 0) || 0 : 0
                                        return `<tr><td style="padding:6px 4px;border-bottom:1px solid #e2e8f0">${criterion.index}</td><td style="padding:6px 4px;border-bottom:1px solid #e2e8f0">${criterion.requirement}</td><td style="padding:6px 4px;border-bottom:1px solid #e2e8f0">${criterion.points}</td><td style="padding:6px 4px;border-bottom:1px solid #e2e8f0">${statusLabel}</td><td style="padding:6px 4px;border-bottom:1px solid #e2e8f0">${points}</td></tr>`
                                      }).join('')
                                      const html = `<!doctype html><html><head><meta charset="utf-8"/><title>Rubrica</title><style>body{font-family:Arial;padding:24px;color:#0f172a}header{border-bottom:3px solid #0f766e;padding-bottom:8px;margin-bottom:16px}table{width:100%;border-collapse:collapse;font-size:13px}footer{position:fixed;bottom:10px;left:24px;right:24px;border-top:1px solid #cbd5e1;padding-top:8px;font-size:12px;color:#475569}</style></head><body><header><h2>TaskLine - Rubrica de evaluacion</h2><div>${trabajo.name || 'Tarea'} | ${reviewDelivery?.studentName || 'Estudiante'}</div></header><table><thead><tr><th style="text-align:left;border-bottom:1px solid #cbd5e1">#</th><th style="text-align:left;border-bottom:1px solid #cbd5e1">Requerimiento</th><th style="text-align:left;border-bottom:1px solid #cbd5e1">Puntos</th><th style="text-align:left;border-bottom:1px solid #cbd5e1">Estado</th><th style="text-align:left;border-bottom:1px solid #cbd5e1">Puntos acumulados</th></tr></thead><tbody>${bodyRows}</tbody></table><p style="margin-top:12px;font-weight:700">Total acumulado: ${rubricPositiveTotal}</p><footer>TaskLine | Reporte generado ${new Date().toLocaleString()}</footer></body></html>`
                                      const w = window.open('', '_blank', 'width=920,height=720')
                                      if (!w) return
                                      w.document.write(html)
                                      w.document.close()
                                      w.focus()
                                      w.print()
                                    }}
                                    className="rounded-md border border-[#0f766e] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0f766e]"
                                  >
                                    Descargar rubrica PDF
                                  </button>
                                </div>
                                <div className="grid grid-cols-[70px_minmax(0,1fr)_90px_90px] gap-2 text-[11px] font-semibold uppercase tracking-wide text-slate-600 mb-2">
                                  <div>Enum.</div>
                                  <div>Requerimiento</div>
                                  <div>Puntos</div>
                                  <div>Estado</div>
                                </div>
                                <div className="space-y-2">
                                  {rubrica.map((criterion, idx) => {
                                    const key = String(criterion.criterionId || `c${idx + 1}`)
                                    const state = Number(rubricStatus?.[key] || 0)
                                    return (
                                      <div key={key} className="grid grid-cols-[70px_minmax(0,1fr)_90px_90px] gap-2">
                                        <div className="rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-700">{criterion.index}</div>
                                        <div className="rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-700">{criterion.requirement}</div>
                                        <div className="rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-700">{criterion.points}</div>
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            const timerKey = `${teacherActionKey}_${key}`
                                            if (e.detail === 1) {
                                              if (rubricClickTimersRef.current?.[timerKey]) clearTimeout(rubricClickTimersRef.current[timerKey])
                                              rubricClickTimersRef.current[timerKey] = setTimeout(() => {
                                                setTeacherRubricStatusByKey((prev) => ({
                                                  ...prev,
                                                  [teacherActionKey]: {
                                                    ...(prev?.[teacherActionKey] || {}),
                                                    [key]: -1,
                                                  },
                                                }))
                                              }, 210)
                                            }
                                            if (e.detail === 2) {
                                              if (rubricClickTimersRef.current?.[timerKey]) clearTimeout(rubricClickTimersRef.current[timerKey])
                                              setTeacherRubricStatusByKey((prev) => ({
                                                ...prev,
                                                [teacherActionKey]: {
                                                  ...(prev?.[teacherActionKey] || {}),
                                                  [key]: 1,
                                                },
                                              }))
                                            }
                                          }}
                                          className={`rounded-md border px-2 py-1.5 text-xs font-semibold ${state > 0 ? 'border-emerald-300 bg-emerald-50 text-emerald-700' : state < 0 ? 'border-red-300 bg-red-50 text-red-700' : 'border-slate-300 bg-white text-slate-500'}`}
                                          title="Un clic = X (no cumplido). Doble clic = cotejo positivo."
                                        >
                                          {state > 0 ? '✔' : state < 0 ? 'X' : '-'}
                                        </button>
                                      </div>
                                    )
                                  })}
                                </div>
                                <div className="mt-3 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700">
                                  Puntos totales acumulados (solo cotejo positivo): {rubricPositiveTotal}
                                </div>
                              </div>
                            )}
                            <div className="mt-3 flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => setTeacherActionModeByStudent((prev) => ({ ...prev, [teacherActionKey]: 'grade' }))}
                                className="rounded-md bg-[#0f766e] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                              >
                                {isApproved ? 'Calificado' : 'Calificar'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setTeacherActionModeByStudent((prev) => ({ ...prev, [teacherActionKey]: 'return' }))}
                                className="rounded-md bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                              >
                                {isReturned ? 'Devuelto' : 'Devolver'}
                              </button>
                            </div>

                            {teacherActionMode === 'grade' && (
                              <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Calificacion (0-100)</label>
                                <input
                                  type="number"
                                  min="0"
                                  max="100"
                                  value={teacherReviewDraft.grade}
                                  onChange={(e) => setTeacherReviewDraft((prev) => ({ ...prev, grade: e.target.value }))}
                                  className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
                                />
                                {reviewGroupMembers.length > 0 && (
                                  <div className="mt-3 rounded-md border border-slate-200 bg-white p-2.5">
                                    <div className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                                      Evaluacion individual por integrante
                                    </div>
                                    <div className="space-y-2">
                                      {reviewGroupMembers.map((member) => {
                                        const memberId = String(member?.id || '')
                                        const memberDraft = individualReviewDraftByMember?.[memberId] || {}
                                        return (
                                          <div key={`individual-assessment-${memberId}`} className="rounded-md border border-slate-200 bg-slate-50 p-2">
                                            <div className="mb-1 text-xs font-semibold text-slate-700">
                                              {member?.nombre || `Estudiante ${memberId}`} · Rol: {member?.rol || memberDraft?.role || 'Sin rol'}
                                            </div>
                                            <div className="grid gap-2 md:grid-cols-3">
                                              <input
                                                type="number"
                                                min="0"
                                                max="100"
                                                placeholder="Nota individual"
                                                value={memberDraft?.grade ?? ''}
                                                onChange={(e) => {
                                                  const value = e.target.value
                                                  setIndividualReviewDraftByMember((prev) => ({
                                                    ...prev,
                                                    [memberId]: {
                                                      ...(prev?.[memberId] || {}),
                                                      role: member?.rol || prev?.[memberId]?.role || '',
                                                      grade: value,
                                                    },
                                                  }))
                                                }}
                                                className="rounded-md border border-slate-300 px-2 py-1.5 text-xs"
                                              />
                                              <input
                                                type="text"
                                                placeholder="Evidencia del aporte"
                                                value={memberDraft?.evidence ?? ''}
                                                onChange={(e) => {
                                                  const value = e.target.value
                                                  setIndividualReviewDraftByMember((prev) => ({
                                                    ...prev,
                                                    [memberId]: {
                                                      ...(prev?.[memberId] || {}),
                                                      role: member?.rol || prev?.[memberId]?.role || '',
                                                      evidence: value,
                                                    },
                                                  }))
                                                }}
                                                className="rounded-md border border-slate-300 px-2 py-1.5 text-xs md:col-span-2"
                                              />
                                            </div>
                                            <textarea
                                              rows={2}
                                              placeholder="Retroalimentacion individual"
                                              value={memberDraft?.feedback ?? ''}
                                              onChange={(e) => {
                                                const value = e.target.value
                                                setIndividualReviewDraftByMember((prev) => ({
                                                  ...prev,
                                                  [memberId]: {
                                                    ...(prev?.[memberId] || {}),
                                                    role: member?.rol || prev?.[memberId]?.role || '',
                                                    feedback: value,
                                                  },
                                                }))
                                              }}
                                              className="mt-2 w-full rounded-md border border-slate-300 px-2 py-1.5 text-xs resize-none"
                                            />
                                          </div>
                                        )
                                      })}
                                    </div>
                                  </div>
                                )}
                                <button
                                  type="button"
                                  disabled={savingTeacherReview}
                                  onClick={() => saveTeacherReview({
                                    trabajoId: trabajo.id,
                                    studentId: detailStudentId,
                                    currentDelivery: reviewDelivery,
                                    reviewStatusOverride: 'approved',
                                  })}
                                  className="mt-3 rounded-md bg-[#0f766e] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                                >
                                  {savingTeacherReview ? 'Guardando...' : isApproved ? 'Calificado' : 'Guardar calificacion'}
                                </button>
                              </div>
                            )}

                            {teacherActionMode === 'return' && (
                              <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3">
                                <label className="block text-[11px] font-semibold text-amber-800 mb-1">Motivo de devolucion</label>
                                <textarea
                                  value={teacherReviewDraft.teacherFeedback}
                                  onChange={(e) => setTeacherReviewDraft((prev) => ({ ...prev, teacherFeedback: e.target.value }))}
                                  rows={3}
                                  className="w-full rounded-md border border-amber-300 bg-white px-2 py-1.5 text-sm resize-none"
                                  placeholder="Explica por que se devuelve y que debe corregir..."
                                />
                                <button
                                  type="button"
                                  disabled={savingTeacherReview}
                                  onClick={() => saveTeacherReview({
                                    trabajoId: trabajo.id,
                                    studentId: detailStudentId,
                                    currentDelivery: reviewDelivery,
                                    reviewStatusOverride: 'returned',
                                  })}
                                  className="mt-3 rounded-md bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                                >
                                  {savingTeacherReview ? 'Guardando...' : isReturned ? 'Devuelto' : 'Devolver entrega'}
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                  </div>
                </div>
              </div>
            )
          })()}

          {cargandoTrabajos && <div className="mt-6 text-sm text-slate-500">Cargando tareas...</div>}

          {!cargandoTrabajos && trabajos.length === 0 && (
            <div className="py-14 flex flex-col items-center text-center">
              <div className="w-20 h-14 rounded-lg border-2 border-slate-300 bg-slate-100 relative mb-4">
                <div className="absolute -bottom-3 -right-6 w-12 h-12 rounded-full bg-slate-300" />
                <div className="absolute -bottom-1.5 -left-2 w-10 h-2.5 rounded bg-slate-300" />
              </div>
              <p className="text-2xl text-slate-700 font-medium">Aqui podras asignar trabajos</p>
              <p className="mt-2 max-w-xl text-slate-500 text-lg">
                Puedes anadir tareas y otros trabajos para la clase y, despues, organizarlos por temas
              </p>
            </div>
          )}

          {Number(studentDetailTrabajoId) > 0 ? null : (!cargandoTrabajos && trabajos.length > 0 && (
            <div className="mt-3 space-y-2">
              {trabajosOrdenados.map((trabajo) => {
                const dueLabel = getDueDateLabelFromComments(trabajo.comentarios || '')
                const entregadas = Number(workspaceSummaryByTrabajo?.[trabajo.id]?.entregadas || 0)
                const teacherDeliveryRecords = Array.isArray(workspaceDeliveriesByTrabajo?.[trabajo.id]) ? workspaceDeliveriesByTrabajo[trabajo.id] : []
                const calificadas = teacherDeliveryRecords.filter((delivery) => String(delivery?.reviewStatus || '').toLowerCase() === 'approved').length
                const asignadasPendientes = Math.max(assignedCount - entregadas, 0)
                const studentDelivered = hasStudentDelivery(trabajo.id) ? 1 : 0
                const studentAssignedPending = Math.max(1 - studentDelivered, 0)
                const deliverables = getTrabajoDeliverables(trabajo)
                const rubricaTemplateModel = getRubricaTemplateViewModel(trabajo)
                const teacherReturnEvents = teacherDeliveryRecords.flatMap((delivery, idx) => {
                  const direct = Array.isArray(delivery?.feedbackEvents) ? delivery.feedbackEvents : []
                  if (direct.length > 0) {
                    return direct.map((evt) => ({ ...evt, studentName: delivery?.studentName || 'Estudiante' }))
                  }
                  if (String(delivery?.reviewStatus || '').toLowerCase() === 'returned' && String(delivery?.teacherFeedback || '').trim()) {
                    return [{
                      id: `fallback_return_${trabajo.id}_${idx}`,
                      type: 'devolucion',
                      message: String(delivery?.teacherFeedback || '').trim(),
                      createdAt: delivery?.reviewedAt || delivery?.submittedAt || new Date().toISOString(),
                      studentName: delivery?.studentName || 'Estudiante',
                    }]
                  }
                  return []
                }).sort((a, b) => new Date(b?.createdAt || 0).getTime() - new Date(a?.createdAt || 0).getTime())
                const isExpanded = Boolean(expandedTrabajoIds?.[trabajo.id]) || Number(selectedTrabajoId) === Number(trabajo.id)
                const deliveryClosedForStudent = isDeliveryClosedForStudent(trabajo)
                return (
                  <div key={trabajo.id} className={`rounded-lg border overflow-hidden shadow-[0_14px_28px_-24px_rgba(15,118,110,0.5)] transition-all hover:-translate-y-0.5 ${deliveryClosedForStudent ? 'border-red-400 shadow-[0_0_0_1px_rgba(248,113,113,0.55),0_0_22px_rgba(239,68,68,0.35),0_14px_28px_-24px_rgba(15,118,110,0.5)] hover:shadow-[0_0_0_1px_rgba(248,113,113,0.7),0_0_28px_rgba(239,68,68,0.45),0_18px_30px_-24px_rgba(15,118,110,0.55)]' : 'border-[#9fded7] hover:shadow-[0_18px_30px_-24px_rgba(15,118,110,0.55)]'} bg-gradient-to-b from-[#f9fefd] to-[#eaf9f6]`}>
                    <div className={`flex items-center justify-between gap-2 px-2.5 py-2 border-b ${deliveryClosedForStudent ? 'border-red-300' : 'border-[#9fded7]'} bg-gradient-to-r from-[#d2eeea] via-[#c4e7e1] to-[#b6ddd6]`}>
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="h-7 w-7 rounded-full bg-slate-100 border border-slate-300 flex items-center justify-center text-slate-600 shrink-0">
                          <IconFile />
                        </div>
                        <span className="text-sm md:text-base font-medium text-slate-700 truncate">{trabajo.name || 'Tarea'}</span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[10px] md:text-[11px] leading-none text-slate-500">Publicado: {getPublishedTime(trabajo.create_date)}</span>
                        {esDocente && (
                          <>
                            <button
                              type="button"
                              onClick={() => abrirEditar(trabajo)}
                              className="rounded-md border border-[#0f766e] bg-white px-2 py-0.5 text-[10px] font-semibold text-[#0f766e]"
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              onClick={() => pedirEliminar(trabajo)}
                              className="rounded-md border border-red-300 bg-white px-2 py-0.5 text-[10px] font-semibold text-red-600"
                            >
                              Eliminar
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="p-2.5">
                      <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_auto_auto] gap-2.5 items-start">
                        <div>
                          {deliveryClosedForStudent && (
                            <div className="mb-1.5 inline-flex items-center rounded-full border border-red-200 bg-red-50 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-red-700">
                              Sin entregar
                            </div>
                          )}
                          <div className="text-sm md:text-base font-semibold text-slate-700">{dueLabel}</div>
                          <button
                            type="button"
                            onClick={() => {
                              if (esDocente) {
                                setExpandedTrabajoIds((prev) => ({ ...prev, [trabajo.id]: !isExpanded }))
                                return
                              }
                              openTrabajoDetalle(trabajo.id)
                            }}
                            className="mt-2 rounded-md border border-[#0f766e] px-2.5 py-1 text-[11px] font-semibold text-[#0f766e] bg-white transition hover:bg-[#ecfdf9]"
                          >
                            {esDocente ? (isExpanded ? 'Ocultar detalle' : 'Ver detalle') : 'Detalles'}
                          </button>
                        </div>
                        <>
                          <div className="md:border-l md:pl-4 border-slate-400 text-center min-w-[80px]">
                            <button
                              type="button"
                              onClick={() => {
                                if (!esDocente) return
                                setTeacherRosterModal({ trabajoId: trabajo.id, type: 'entregadas' })
                              }}
                              className="w-full"
                            >
                              <div className="text-xl md:text-2xl leading-none text-slate-700">{esDocente ? entregadas : studentDelivered}</div>
                              <div className="text-xs text-slate-600 hover:text-[#0B69A9]">Entregadas</div>
                            </button>
                          </div>
                          <div className="md:border-l md:pl-4 border-slate-400 text-center min-w-[80px]">
                            <button
                              type="button"
                              onClick={() => {
                                if (!esDocente) return
                                setTeacherRosterModal({ trabajoId: trabajo.id, type: 'asignadas' })
                              }}
                              className="w-full"
                            >
                              <div className="text-xl md:text-2xl leading-none text-slate-700">{esDocente ? asignadasPendientes : studentAssignedPending}</div>
                              <div className="text-xs text-slate-600 hover:text-[#0B69A9]">Asignadas</div>
                            </button>
                          </div>
                          <div className="md:border-l md:pl-4 border-slate-400 text-center min-w-[80px]">
                            <button
                              type="button"
                              onClick={() => {
                                if (!esDocente) return
                                setTeacherRosterModal({ trabajoId: trabajo.id, type: 'calificadas' })
                              }}
                              className="w-full"
                            >
                              <div className="text-xl md:text-2xl leading-none text-slate-700">{esDocente ? calificadas : 0}</div>
                              <div className="text-xs text-slate-600 hover:text-[#0B69A9]">Calificadas</div>
                            </button>
                          </div>
                        </>

                        {esDocente && (
                          <>
                            {isExpanded && (
                          <div className="md:col-span-3 mt-1 rounded-xl border border-[#BFE7E0] bg-gradient-to-r from-white to-[#f2fbf9] p-3">
                            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Detalle de la tarea</div>
                            <div className="mt-2 text-sm text-slate-700">{trabajo.descripcion || 'Sin descripcion'}</div>

                            <div className="mt-3 grid grid-cols-1 lg:grid-cols-2 gap-3">
                              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                                <div className="text-xs font-semibold text-slate-600 mb-2">Entregables</div>
                                {deliverables.length === 0 && (
                                  <div className="text-xs text-slate-500">No hay entregables definidos.</div>
                                )}
                                <div className="space-y-2">
                                  {deliverables.map((deliverable) => {
                                    const versions = versionedDeliveriesByTrabajo?.[trabajo.id]?.[deliverable.id] || []
                                    return (
                                      <div key={deliverable.id} className="rounded-md border border-slate-200 bg-white p-2">
                                        <div className="text-xs font-semibold text-slate-700">{deliverable.fase}: {deliverable.titulo}</div>
                                        <div className="text-[11px] text-slate-500 mt-1">Fecha de fase: {deliverable.fechaEntrega || 'Sin fecha'}</div>
                                        <div className="text-[11px] text-slate-500 mt-1">{versions.length} entrega(s)</div>
                                      </div>
                                    )
                                  })}
                                </div>
                              </div>

                              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                                <div className="mb-2 flex items-center justify-between gap-2">
                                  <div className="text-xs font-semibold text-slate-600">Template de rubrica</div>
                                  <button
                                    type="button"
                                    onClick={() => downloadRubricaTemplate(trabajo)}
                                    className="rounded-md border border-[#0f766e] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0f766e] hover:bg-[#ecfdf9]"
                                  >
                                    Descargar rubrica
                                  </button>
                                </div>
                                <div className="text-[11px] text-slate-500 mb-2">Vista docente: la entrega se realiza desde el panel del estudiante.</div>
                                <div className="overflow-x-auto rounded-md border border-slate-200 bg-white">
                                  <table className="min-w-[620px] w-full text-xs">
                                    <thead>
                                      <tr className="bg-[#ecfaf7] text-slate-700">
                                        <th className="px-2 py-2 text-left">Nivel</th>
                                        {(rubricaTemplateModel?.columns || []).map((col) => (
                                          <th key={col.id} className="px-2 py-2 text-left">{col?.name || 'Criterio'}</th>
                                        ))}
                                        <th className="px-2 py-2 text-left">Puntos</th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {(rubricaTemplateModel?.rows || []).map((row) => (
                                        <tr key={row.id} className="border-t border-slate-100">
                                          <td className="px-2 py-2 font-semibold text-slate-700">{row?.name || 'Nivel'}</td>
                                          {(Array.isArray(row?.cells) ? row.cells : []).map((cell, idx) => (
                                            <td key={`${row.id}_${idx}`} className="px-2 py-2 text-slate-600">{String(cell || '-')}</td>
                                          ))}
                                          <td className="px-2 py-2 text-slate-700">{Number(row?.points || 0) || 0}</td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            </div>

                            <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                              <div className="text-xs font-semibold text-slate-600 mb-2">Registro de devoluciones</div>
                              {teacherReturnEvents.length === 0 && (
                                <div className="text-xs text-slate-500">Aun no hay devoluciones registradas para esta tarea.</div>
                              )}
                              <div className="space-y-2">
                                {teacherReturnEvents.map((evt, idx) => (
                                  <div key={evt?.id || `evt_${idx}`} className="rounded-md border border-slate-200 bg-white px-3 py-2">
                                    <div className="flex items-center justify-between gap-2">
                                      <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                                        {String(evt?.type || '').toLowerCase() === 'devolucion' ? 'Devolucion' : 'Calificacion'}
                                      </div>
                                      <div className="text-[11px] text-slate-500">{evt?.createdAt ? new Date(evt.createdAt).toLocaleString() : ''}</div>
                                    </div>
                                    <div className="mt-1 text-xs text-slate-700"><span className="font-semibold">{evt?.studentName || 'Estudiante'}:</span> {evt?.message || 'Sin detalle'}</div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </div>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                )
                })}
            </div>
          ))}
        </div>
      )}

      {esDocente && Number(teacherRosterModal?.trabajoId) > 0 && (() => {
        const trabajo = (trabajos || []).find((item) => Number(item.id) === Number(teacherRosterModal.trabajoId))
        if (!trabajo) return null
        const deliveredUserIds = new Set(
          (Array.isArray(workspaceDeliveriesByTrabajo?.[trabajo.id]) ? workspaceDeliveriesByTrabajo[trabajo.id] : [])
            .map((item) => String(item?.userId))
            .filter(Boolean)
        )
        const gradedUserIds = new Set(
          (Array.isArray(workspaceDeliveriesByTrabajo?.[trabajo.id]) ? workspaceDeliveriesByTrabajo[trabajo.id] : [])
            .filter((item) => String(item?.reviewStatus || '').toLowerCase() === 'approved')
            .map((item) => String(item?.userId))
            .filter(Boolean)
        )
        const hasDelivered = (student) => (
          deliveredUserIds.has(String(student?.userId || '')) || deliveredUserIds.has(String(student?.id || ''))
        )
        const hasGraded = (student) => (
          gradedUserIds.has(String(student?.userId || '')) || gradedUserIds.has(String(student?.id || ''))
        )
        const students = teacherRosterModal.type === 'entregadas'
          ? availableStudents.filter((student) => hasDelivered(student))
          : teacherRosterModal.type === 'calificadas'
            ? availableStudents.filter((student) => hasGraded(student))
            : availableStudents.filter((student) => !hasDelivered(student))
        const rosterSubtitle = teacherRosterModal.type === 'entregadas'
          ? 'Estudiantes que entregaron'
          : teacherRosterModal.type === 'calificadas'
            ? 'Estudiantes con entrega calificada'
            : 'Estudiantes pendientes por entregar'

        return (
          <div className="fixed inset-0 z-[85] flex items-center justify-center" style={{ background: 'rgba(15,23,42,0.45)' }}>
            <div className="w-[min(1100px,95vw)] rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between gap-3 border-b border-slate-200 pb-3">
                <div>
                  <div className="text-lg font-semibold text-slate-800">{trabajo.name || 'Tarea'}</div>
                  <div className="text-sm text-slate-600">{rosterSubtitle}</div>
                </div>
                <button type="button" onClick={() => setTeacherRosterModal({ trabajoId: null, type: null })} className="rounded-md border border-slate-300 px-3 py-1.5 text-sm">
                  Cerrar
                </button>
              </div>

              <div className="mt-4 flex flex-wrap gap-3">
                {students.map((student) => (
                  <div key={`${teacherRosterModal.type}_${student.id}`} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 flex items-center gap-3">
                    {student.avatarUrl && avatarErrorFor !== student.id ? (
                      <img
                        src={student.avatarUrl}
                        alt={student.nombre}
                        className="h-10 w-10 rounded-full object-cover border border-slate-200"
                        onError={() => setAvatarErrorFor(String(student.id))}
                      />
                    ) : (
                      <div className="h-10 w-10 rounded-full bg-[#E4F6F3] text-[#1C2B2A] border border-[#A8E4D8] flex items-center justify-center text-xs font-bold">
                        {(student.nombre || 'E').trim().charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="flex items-center gap-2">
                      <div className="text-sm font-medium text-slate-700">{student.nombre}</div>
                      {(() => {
                        const delivered = hasDelivered(student)
                        const graded = hasGraded(student)
                        const statusLabel = graded ? 'Calificada' : delivered ? 'Entregada' : 'Asignada'
                        const statusClass = graded
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          : delivered
                            ? 'border-sky-200 bg-sky-50 text-sky-700'
                            : 'border-amber-200 bg-amber-50 text-amber-700'
                        return (
                          <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusClass}`}>
                            {statusLabel}
                          </span>
                        )
                      })()}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const deliveryStudentId = student?.userId || student?.id
                        const d = getWorkspaceDeliveryByStudent(trabajo.id, deliveryStudentId)
                        setTeacherReviewDraft({
                          grade: d?.grade ?? '',
                          teacherFeedback: d?.teacherFeedback || '',
                          reviewStatus: d?.reviewStatus || 'pending',
                        })
                        setTeacherRubricStatusByKey((prev) => ({
                          ...prev,
                          [`${trabajo.id}_${deliveryStudentId || 'na'}`]: (d?.rubricStatus && typeof d.rubricStatus === 'object') ? d.rubricStatus : {},
                        }))
                        setTeacherRosterModal({ trabajoId: null, type: null })
                        setTab('trabajo')
                        setTeacherDetailStudentId(deliveryStudentId)
                        setStudentDetailTrabajoId(trabajo.id)
                      }}
                      className="rounded-md bg-[#14B8A6] px-2.5 py-1 text-xs font-semibold text-white"
                    >
                      Ver tarea
                    </button>
                  </div>
                ))}
                {students.length === 0 && <div className="text-sm text-slate-500">No hay estudiantes en esta lista.</div>}
              </div>
            </div>
          </div>
        )
      })()}

      {tab === 'recursos' && (
        <div className="mt-4">
          {esDocente && (
            <div className="rounded-xl border border-[#b8e7e1] bg-gradient-to-r from-white to-[#eefaf8] p-4 mb-4 shadow-[0_12px_28px_-22px_rgba(15,118,110,0.55)]">
              <div className="text-sm font-semibold text-slate-700 mb-3">Subir recurso</div>
              <div className="grid grid-cols-1 md:grid-cols-[1fr_220px_auto] gap-2">
                <input type="file" onChange={(e) => setResourceFile(e.target.files?.[0] || null)} className="rounded-md border border-slate-200 p-2 text-sm" />
                <input value={resourceCategory} onChange={(e) => setResourceCategory(e.target.value)} className="rounded-md border border-slate-200 p-2 text-sm" placeholder="Categoría" />
                <button
                  onClick={async () => {
                    if (!resourceFile) return
                    try {
                      const bytes = await resourceFile.arrayBuffer()
                      const uint = new Uint8Array(bytes)
                      let binary = ''
                      for (let i = 0; i < uint.length; i += 1) binary += String.fromCharCode(uint[i])
                      const base64 = window.btoa(binary)
                      const response = await fetch(`/api/resources/class/${taller.id}`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          usuario,
                          category: resourceCategory || 'General',
                          file: {
                            name: resourceFile.name,
                            mimetype: resourceFile.type || 'application/octet-stream',
                            data: base64,
                          },
                        }),
                      })
                      const payload = await response.json()
                      if (!response.ok || !payload?.ok) throw new Error(payload?.message || 'Error subiendo recurso')
                      setResourceFile(null)
                      setRefreshTrabajos((k) => k + 1)
                    } catch (err) {
                      setResourceError(err.message || 'Error subiendo recurso')
                    }
                  }}
                  className="rounded-md px-3 py-2 text-sm font-semibold text-white"
                  style={{ background: clase.color }}
                >
                  Subir
                </button>
              </div>
            </div>
          )}
          {resourceError && <div className="text-xs text-red-500 mb-2">{resourceError}</div>}
          <div className="rounded-xl border border-[#b8e7e1] bg-white p-4 shadow-[0_16px_32px_-24px_rgba(15,118,110,0.45)]">
            <div className="text-sm font-semibold text-slate-700 mb-3">Repositorio de recursos</div>
            <div className="space-y-2">
              {resources.map((resource) => (
                <div key={resource.id} className="rounded-md border border-[#cbeae5] bg-gradient-to-r from-[#f7fdfc] to-white p-3 flex items-center justify-between gap-3 transition hover:border-[#14b8a6] hover:shadow-[0_12px_24px_-20px_rgba(15,118,110,0.6)]">
                  <div>
                    <div className="text-sm text-slate-700 font-medium">{getFileTypeIcon(resource.name, resource.mimetype)} {resource.name}</div>
                    <div className="text-xs text-slate-500">{resource.category} · {resource.create_date ? new Date(resource.create_date).toLocaleString() : ''}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <a href={resource.url} target="_blank" rel="noreferrer" className="text-xs font-semibold" style={{ color: clase.color }}>Ver/Descargar</a>
                    {esDocente && (
                      <button
                        onClick={async () => {
                          const response = await fetch(`/api/resources/${resource.id}?classId=${encodeURIComponent(String(taller?.id || ''))}`, {
                            method: 'DELETE',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ usuario }),
                          })
                          const payload = await response.json()
                          if (!response.ok || !payload?.ok) {
                            setResourceError(payload?.message || 'No se pudo eliminar')
                            return
                          }
                          setRefreshTrabajos((k) => k + 1)
                        }}
                        className="text-xs text-red-600 font-semibold"
                      >
                        Eliminar
                      </button>
                    )}
                  </div>
                </div>
              ))}
              {!resources.length && <div className="text-xs text-slate-500">Aún no hay recursos en este taller.</div>}
            </div>
          </div>
        </div>
      )}

      {tab === 'personas' && (
        <div className="mt-6 rounded-xl border border-[#b8e7e1] bg-gradient-to-b from-white to-[#f0fbf9] p-6 shadow-[0_16px_35px_-25px_rgba(15,118,110,0.5)]">
          <div className="space-y-4">
            <div className="rounded-xl border border-[#BFE7E0] bg-gradient-to-r from-[#f4fbfa] to-[#e8f7f4] p-4">
              <div className="flex items-center gap-3">
                <div className="h-12 w-12 rounded-full bg-[#1C2B2A] text-white flex items-center justify-center text-sm font-bold">
                  {(clase.docente || 'D').trim().charAt(0).toUpperCase()}
                </div>
                <div>
                  <div className="text-sm font-semibold text-slate-800">{clase.docente || 'Docente'}</div>
                  <div className="text-xs text-slate-500">Maestro del taller</div>
                </div>
              </div>
            </div>

            <div className="h-px bg-slate-300" />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {availableStudents.map((student) => (
                <div key={`person-${student.id}`} className="rounded-xl border border-[#cbeae5] bg-white p-3 transition hover:-translate-y-0.5 hover:border-[#14b8a6] hover:shadow-[0_14px_26px_-20px_rgba(15,118,110,0.6)]">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-full bg-[#E4F6F3] text-[#1C2B2A] border border-[#A8E4D8] flex items-center justify-center text-xs font-bold">
                      {(student.nombre || 'E').trim().charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-slate-800">{student.nombre}</div>
                      <div className="text-xs text-slate-500">Estudiante del taller</div>
                    </div>
                  </div>
                </div>
              ))}
              {availableStudents.length === 0 && (
                <div className="md:col-span-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-sm text-slate-500">
                  Aun no hay estudiantes aceptados en este taller.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {mostrarCrear && (
        <div className="absolute inset-0 z-40 bg-[#f6f8fb]">
          <div className="h-16 px-5 border-b border-[#9BDDD4] bg-white flex items-center justify-between">
            <div className="flex items-center gap-4">
              <button onClick={() => { setMostrarCrear(false); setModoEdicionTrabajoId(null) }} className="text-slate-400 hover:text-slate-600 text-lg leading-none" aria-label="Cerrar">x</button>
              <h3 className="text-2xl font-semibold text-slate-800">Tarea</h3>
            </div>
            <button
              onClick={modoEdicionTrabajoId ? guardarEdicionDesdePanel : crearTrabajo}
              disabled={cargandoCrear}
              className="rounded-full px-5 py-2 text-base font-semibold shadow-sm"
              style={{ background: '#14B8A6', color: '#fff', opacity: cargandoCrear ? 0.7 : 1 }}
            >
              {cargandoCrear ? (modoEdicionTrabajoId ? 'Guardando...' : 'Creando...') : (modoEdicionTrabajoId ? 'Guardar cambios' : 'Crear tarea')}
            </button>
          </div>

          <div className="h-[calc(100vh-64px)] grid grid-cols-1 xl:grid-cols-[1fr_380px]">
            <div className="p-6 overflow-y-auto bg-[#F8FCFB]">
              <div className="rounded-2xl border border-[#77CFC2] bg-white p-5">
                <label className="block text-base text-slate-600 mb-2">Titulo *</label>
                <input
                  name="name"
                  value={formTrabajo.name}
                  onChange={(e) => setFormTrabajo({ ...formTrabajo, name: e.target.value })}
                  className="w-full bg-[#ECF7F5] border-b-4 border-[#14B8A6] px-4 py-3 text-base outline-none"
                />
                <p className="mt-2 text-sm text-slate-500">*Obligatorio</p>
                <div className="mt-5 rounded-2xl border border-[#a9e6dd] bg-gradient-to-br from-[#f2fcfa] to-white p-4 shadow-[0_18px_30px_-26px_rgba(15,118,110,0.6)]">
                  <div className="mb-3 text-sm font-semibold uppercase tracking-wide text-[#0f766e]">Ficha obligatoria del proyecto</div>
                  <div className="grid grid-cols-1 gap-3">
                    <div className="rounded-xl border border-[#c8ebe5] bg-white/90 p-3">
                      <label className="block text-sm font-semibold text-slate-700 mb-1">Problema *</label>
                      <textarea
                        value={formTrabajo.problema}
                        onChange={(e) => setFormTrabajo({ ...formTrabajo, problema: e.target.value })}
                        rows="3"
                        className="w-full bg-[#ECF7F5] border border-[#C9E9E3] rounded-xl px-3 py-2 text-sm outline-none resize-none"
                        placeholder="Describe el problema real que resolvera el proyecto"
                      />
                    </div>
                    <div className="rounded-xl border border-[#c8ebe5] bg-white/90 p-3">
                      <label className="block text-sm font-semibold text-slate-700 mb-1">Objetivos *</label>
                      <textarea
                        value={formTrabajo.objetivos}
                        onChange={(e) => setFormTrabajo({ ...formTrabajo, objetivos: e.target.value })}
                        rows="3"
                        className="w-full bg-[#ECF7F5] border border-[#C9E9E3] rounded-xl px-3 py-2 text-sm outline-none resize-none"
                        placeholder="Define los objetivos esperados"
                      />
                    </div>
                    <div className="rounded-xl border border-[#c8ebe5] bg-white/90 p-3">
                      <label className="block text-sm font-semibold text-slate-700 mb-1">Alcance *</label>
                      <textarea
                        value={formTrabajo.alcance}
                        onChange={(e) => setFormTrabajo({ ...formTrabajo, alcance: e.target.value })}
                        rows="3"
                        className="w-full bg-[#ECF7F5] border border-[#C9E9E3] rounded-xl px-3 py-2 text-sm outline-none resize-none"
                        placeholder="Que incluye y que no incluye este proyecto"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-[#77CFC2] bg-white p-5 mt-5">
                <h4 className="text-xl text-slate-800 mb-3">Adjuntar</h4>
                <input type="file" multiple onChange={onFilesChange} className="w-full text-sm" />
                {archivos.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {archivos.map((file) => (
                      <span key={file.name} className="text-sm px-3 py-1 rounded-full border border-slate-300 bg-slate-50 text-slate-600">
                        {getFileTypeIcon(file.name, file.type)} {file.name}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-[#77CFC2] bg-white p-5 mt-5">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="text-xl text-slate-800">Entregables por fase</h4>
                  <button
                    type="button"
                    onClick={addDeliverableDraft}
                    className="rounded-md bg-[#14B8A6] px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    + Agregar entregable
                  </button>
                </div>
                {entregablesCrear.length === 0 && (
                  <p className="text-sm text-slate-500">No hay entregables definidos todavia.</p>
                )}
                <div className="space-y-3">
                  {entregablesCrear.map((item, index) => (
                    <div key={item.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <div className="grid grid-cols-1 md:grid-cols-[140px_minmax(0,1fr)_170px_auto] gap-2">
                        <input
                          value={item.fase}
                          onChange={(e) => updateDeliverableDraft(item.id, 'fase', e.target.value)}
                          placeholder={`Fase ${index + 1}`}
                          className="rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs"
                        />
                        <input
                          value={item.titulo}
                          onChange={(e) => updateDeliverableDraft(item.id, 'titulo', e.target.value)}
                          placeholder="Nombre del entregable"
                          className="rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs"
                        />
                        <input
                          type="date"
                          value={item.fechaEntrega || ''}
                          onChange={(e) => updateDeliverableDraft(item.id, 'fechaEntrega', e.target.value)}
                          className="rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => removeDeliverableDraft(item.id)}
                          className="rounded-md border border-red-200 bg-white px-2 py-1.5 text-xs text-red-600"
                        >
                          Quitar
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-[#77CFC2] bg-white p-5 mt-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-xl text-slate-800">Template de criterios de evaluacion</h4>
                  <div className="flex gap-2">
                    <button type="button" onClick={addCriteriaColumn} className="rounded-md border border-[#14B8A6] bg-white px-3 py-1.5 text-xs font-semibold text-[#0f766e]">+ Columna</button>
                    <button type="button" onClick={addCriteriaRow} className="rounded-md bg-[#14B8A6] px-3 py-1.5 text-xs font-semibold text-white">+ Fila</button>
                  </div>
                </div>
                <input
                  value={criteriaTemplate.title}
                  onChange={(e) => updateCriteriaTitle(e.target.value)}
                  className="mb-3 w-full rounded-lg border border-[#bde8e1] bg-[#f3fcfa] px-3 py-2 text-sm font-semibold text-slate-700"
                  placeholder="Nombre general de la tabla"
                />
                <div className="overflow-x-auto rounded-xl border border-slate-200 bg-slate-50 p-2">
                  <table className="min-w-[760px] w-full border-separate border-spacing-2">
                    <thead>
                      <tr>
                        <th className="rounded-md bg-white p-2 text-left text-xs font-semibold text-slate-600">Casilla / Nivel</th>
                        {criteriaTemplate.columns.map((column) => (
                          <th key={column.id} className="rounded-md bg-white p-2">
                            <div className="flex items-center gap-1">
                              <input
                                value={column.name}
                                onChange={(e) => updateCriteriaColumn(column.id, e.target.value)}
                                className="w-full rounded-md border border-slate-200 px-2 py-1 text-xs"
                                placeholder="Nombre columna"
                              />
                              <button type="button" onClick={() => removeCriteriaColumn(column.id)} className="rounded-md border border-red-200 px-2 py-1 text-[11px] text-red-600">-</button>
                            </div>
                          </th>
                        ))}
                        <th className="rounded-md bg-white p-2 text-left text-xs font-semibold text-slate-600">Puntos</th>
                        <th className="rounded-md bg-white p-2" />
                      </tr>
                    </thead>
                    <tbody>
                      {criteriaTemplate.rows.map((row) => (
                        <tr key={row.id}>
                          <td className="rounded-md bg-white p-2">
                            <input value={row.name} onChange={(e) => updateCriteriaRowName(row.id, e.target.value)} className="w-full rounded-md border border-slate-200 px-2 py-1 text-xs" placeholder="Nombre de casilla" />
                          </td>
                          {criteriaTemplate.columns.map((column, colIndex) => (
                            <td key={`${row.id}_${column.id}`} className="rounded-md bg-white p-2">
                              <input
                                value={row?.cells?.[colIndex] || ''}
                                onChange={(e) => updateCriteriaCell(row.id, colIndex, e.target.value)}
                                className="w-full rounded-md border border-slate-200 px-2 py-1 text-xs"
                                placeholder="Contenido"
                              />
                            </td>
                          ))}
                          <td className="rounded-md bg-white p-2">
                            <input type="number" min="0" value={row.points} onChange={(e) => updateCriteriaRowPoints(row.id, e.target.value)} className="w-24 rounded-md border border-slate-200 px-2 py-1 text-xs" placeholder="0" />
                          </td>
                          <td className="rounded-md bg-white p-2">
                            <button type="button" onClick={() => removeCriteriaRow(row.id)} className="rounded-md border border-red-200 px-2 py-1 text-[11px] text-red-600">Quitar</button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div className="border-l border-[#9BDDD4] bg-[#F4FBFA] p-5 overflow-y-auto">
              <label className="block text-lg text-slate-700 mb-2">Para</label>
              <div className="rounded-lg bg-[#DBF1ED] px-4 py-2.5 text-sm text-slate-700 border border-[#BFE7E0]">{clase.nombre}</div>

              <label className="block text-lg text-slate-700 mt-5 mb-2">Asignar por</label>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setMostrarAsignarPorOpciones((prev) => !prev)}
                  className="w-full rounded-lg border border-[#91B5C9] bg-white px-4 py-2.5 text-left text-sm text-[#0F766E] flex items-center justify-between"
                >
                  <span>{asignarPor === 'grupo' ? 'Por grupo' : 'Por separado'}</span>
                  <span className="text-xs text-slate-500">{mostrarAsignarPorOpciones ? '▲' : '▼'}</span>
                </button>
                {mostrarAsignarPorOpciones && (
                  <div className="absolute z-20 mt-1 w-full rounded-lg border border-slate-200 bg-white shadow-md overflow-hidden">
                    <button
                      type="button"
                      onClick={() => {
                        setAsignarPor('separado')
                        setMostrarAsignarPorOpciones(false)
                      }}
                      className="w-full px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50"
                    >
                      Por separado
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAsignarPor('grupo')
                        setMostrarAsignarPorOpciones(false)
                        abrirPopupGrupos()
                      }}
                      className="w-full px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50"
                    >
                      Por grupo
                    </button>
                  </div>
                )}
              </div>

              {asignarPor === 'grupo' && (
                <div className="mt-3 rounded-lg border border-[#7DD3C8] bg-[#E8FAF7] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#0F766E]">Grupos configurados: {gruposCrear.length}</span>
                    <button
                      type="button"
                      onClick={abrirPopupGrupos}
                      className="rounded-md bg-[#14B8A6] px-2.5 py-1 text-xs font-semibold text-white"
                    >
                      Gestionar grupos
                    </button>
                  </div>
                </div>
              )}

              <label className="block text-lg text-slate-700 mt-5 mb-2">Puntos</label>
              <input
                type="number"
                min="0"
                step="1"
                value={formTrabajo.puntos}
                onChange={(e) => setFormTrabajo({ ...formTrabajo, puntos: e.target.value })}
                className="w-full rounded-lg bg-[#DBF1ED] px-4 py-2.5 text-sm text-slate-700 border border-[#BFE7E0] outline-none"
              />

              <label className="block text-lg text-slate-700 mt-5 mb-2">Fecha de entrega</label>
              <input
                type="date"
                value={formTrabajo.fechaEntrega}
                onChange={(e) => setFormTrabajo({ ...formTrabajo, fechaEntrega: e.target.value })}
                className="w-full rounded-lg bg-[#DBF1ED] px-4 py-2.5 text-sm text-slate-700 border border-[#BFE7E0] outline-none"
              />
            </div>
          </div>
        </div>
      )}

      {mostrarPopupGruposCrear && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center" style={{ background: 'rgba(15,23,42,0.5)' }}>
          <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-base font-semibold text-slate-800">Asignar por grupo</h4>
              <button
                type="button"
                onClick={() => setMostrarPopupGruposCrear(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                x
              </button>
            </div>

            <div className="rounded-xl border border-[#7DD3C8] bg-[#F1FCFA] p-4">
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-semibold text-slate-700">{formGrupoPopup.nombre || 'Grupo'}</span>
                <button
                  type="button"
                  onClick={() => setMostrarSelectorEstudiantesGrupo((prev) => !prev)}
                  className="h-8 w-8 rounded-full border border-[#14B8A6] text-[#0F766E] font-semibold"
                >
                  +
                </button>
              </div>

              {mostrarSelectorEstudiantesGrupo && (
                <div className="rounded-lg border border-slate-200 bg-white p-3">
                  <p className="text-xs font-medium text-slate-600 mb-2">Selecciona estudiantes de este taller</p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-52 overflow-y-auto pr-1">
                    {availableStudents.map((student) => (
                      <label key={student.id} className="flex items-center gap-2 rounded-md border border-slate-200 px-2 py-1.5 text-xs text-slate-700">
                        <input
                          type="checkbox"
                          checked={Boolean(formGrupoPopup.selected?.[student.id])}
                          onChange={(e) => {
                            const checked = e.target.checked
                            setFormGrupoPopup((prev) => ({
                              ...prev,
                              selected: { ...prev.selected, [student.id]: checked },
                              roles: normalizeRolesWithSingleLeader(
                                Object.entries({ ...prev.selected, [student.id]: checked })
                                  .filter(([, isSelected]) => Boolean(isSelected))
                                  .map(([id]) => id),
                                checked
                                  ? prev.roles
                                  : Object.fromEntries(Object.entries(prev.roles || {}).filter(([id]) => id !== student.id))
                              ),
                            }))
                          }}
                        />
                        {student.nombre}
                      </label>
                    ))}
                  </div>
                  <div className="mt-3 rounded-md border border-slate-200 bg-slate-50 p-2">
                    <p className="text-[11px] font-medium text-slate-600 mb-1">Lider del grupo (1)</p>
                    <div className="flex flex-wrap gap-2">
                      {availableStudents
                        .filter((student) => Boolean(formGrupoPopup.selected?.[student.id]))
                        .map((student) => {
                          const isLeader = (formGrupoPopup.roles?.[student.id] || 'Desarrollo') === 'Lider'
                          return (
                            <button
                              key={`leader-popup-${student.id}`}
                              type="button"
                              onClick={() => {
                                setFormGrupoPopup((prev) => {
                                  const selectedIds = Object.entries(prev.selected)
                                    .filter(([, isSelected]) => Boolean(isSelected))
                                    .map(([id]) => id)
                                  return {
                                    ...prev,
                                    roles: normalizeRolesWithSingleLeader(selectedIds, { ...prev.roles, [student.id]: 'Lider' }),
                                  }
                                })
                              }}
                              className={`rounded-full border px-2.5 py-1 text-[11px] ${
                                isLeader
                                  ? 'border-amber-300 bg-amber-50 text-amber-700'
                                  : 'border-slate-200 bg-white text-slate-600'
                              }`}
                            >
                              {student.nombre}
                            </button>
                          )
                        })}
                    </div>
                  </div>
                </div>
              )}

              {errorGrupoPopup && <p className="mt-2 text-xs text-red-600">{errorGrupoPopup}</p>}

              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={confirmarGrupoPopup}
                  className="rounded-lg bg-[#14B8A6] px-3 py-1.5 text-xs font-semibold text-white"
                >
                  Confirmar {formGrupoPopup.nombre || 'grupo'}
                </button>
              </div>
            </div>

            <div className="mt-4">
              <p className="text-sm font-semibold text-slate-700 mb-2">Grupos creados</p>
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {gruposCrear.map((group) => (
                  <div key={group.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-700">{group.nombre}</span>
                      <button
                        type="button"
                        onClick={() => setGruposCrear((prev) => prev.filter((item) => item.id !== group.id))}
                        className="text-xs font-semibold text-red-600"
                      >
                        Eliminar
                      </button>
                    </div>
                    <div className="mt-1 text-xs text-slate-500">
                      {group.integrantes.map((member) => member.nombre).join(', ') || 'Sin integrantes'}
                    </div>
                  </div>
                ))}
                {gruposCrear.length === 0 && (
                  <p className="text-xs text-slate-500">Aun no hay grupos creados.</p>
                )}
              </div>
            </div>

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setMostrarPopupGruposCrear(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {editarTrabajo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center" style={{ background: 'rgba(15,23,42,0.45)' }}>
          <div className="modal-surface w-full max-w-xl rounded-2xl bg-white border border-slate-200 p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <div className="text-sm font-semibold text-slate-800">Editar trabajo</div>
              <button onClick={() => setEditarTrabajo(null)} className="text-slate-400 hover:text-slate-600 text-lg leading-none" aria-label="Cerrar">x</button>
            </div>

            <label className="block text-xs font-medium text-slate-600 mb-1">Nombre del trabajo</label>
            <input
              value={formEditar.name}
              onChange={(e) => setFormEditar({ ...formEditar, name: e.target.value })}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm"
            />

            <label className="block text-xs font-medium text-slate-600 mt-4 mb-1">Descripcion</label>
            <textarea
              value={formEditar.descripcion}
              onChange={(e) => setFormEditar({ ...formEditar, descripcion: e.target.value })}
              rows="3"
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm"
            />

            <label className="block text-xs font-medium text-slate-600 mt-4 mb-1">Comentarios</label>
            <textarea
              value={formEditar.comentarios}
              onChange={(e) => setFormEditar({ ...formEditar, comentarios: e.target.value })}
              rows="3"
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm"
            />

            <GroupBuilderSection
              title="Grupos del trabajo"
              availableStudents={availableStudents}
              groups={gruposEditar}
              showForm={mostrarFormGrupoEditar}
              form={formGrupoEditar}
              roles={GROUP_ROLES}
              errorMessage={errorGrupoEditar}
              onToggleForm={() => {
                setMostrarFormGrupoEditar((prev) => !prev)
                setErrorGrupoEditar('')
              }}
              onNameChange={(value) => setFormGrupoEditar((prev) => ({ ...prev, nombre: value }))}
              onMemberToggle={(studentId, checked) => {
                setFormGrupoEditar((prev) => ({
                  ...prev,
                  selected: { ...prev.selected, [studentId]: checked },
                  roles: normalizeRolesWithSingleLeader(
                    Object.entries({ ...prev.selected, [studentId]: checked })
                      .filter(([, isSelected]) => Boolean(isSelected))
                      .map(([id]) => id),
                    checked
                      ? prev.roles
                      : Object.fromEntries(Object.entries(prev.roles).filter(([id]) => id !== studentId))
                  ),
                }))
              }}
              onRoleChange={(studentId, role) => {
                setFormGrupoEditar((prev) => {
                  const selectedIds = Object.entries(prev.selected)
                    .filter(([, isSelected]) => Boolean(isSelected))
                    .map(([id]) => id)
                  const nextRoles = role === 'Lider'
                    ? selectedIds.reduce((acc, id) => {
                      acc[id] = id === studentId ? 'Lider' : ((prev.roles?.[id] === 'Lider' || !prev.roles?.[id]) ? 'Desarrollo' : prev.roles[id])
                      return acc
                    }, {})
                    : { ...prev.roles, [studentId]: role }
                  return {
                    ...prev,
                    roles: normalizeRolesWithSingleLeader(selectedIds, nextRoles),
                  }
                })
              }}
              onMarkLeader={(studentId) => {
                setFormGrupoEditar((prev) => {
                  const selectedIds = Object.entries(prev.selected)
                    .filter(([, isSelected]) => Boolean(isSelected))
                    .map(([id]) => id)
                  return {
                    ...prev,
                    roles: normalizeRolesWithSingleLeader(selectedIds, { ...prev.roles, [studentId]: 'Lider' }),
                  }
                })
              }}
              onAddGroup={addGroupToEdit}
              onRemoveGroup={(groupId) => setGruposEditar((prev) => prev.filter((item) => item.id !== groupId))}
            />

            {errorEditar && <div className="text-red-500 text-xs mt-3">{errorEditar}</div>}

            <div className="mt-5 flex gap-2 justify-end">
              <button onClick={() => setEditarTrabajo(null)} className="text-sm font-medium px-4 py-2 rounded-lg border border-slate-200 text-slate-600">Cancelar</button>
              <button onClick={guardarEdicion} disabled={cargandoEditar} className="text-sm font-medium px-4 py-2 rounded-lg" style={{ background: 'var(--accent)', color: accentTextColor, opacity: cargandoEditar ? 0.7 : 1 }}>
                {cargandoEditar ? 'Guardando...' : 'Guardar cambios'}
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmarEliminar && (
        <div className="fixed inset-0 z-50 flex items-center justify-center" style={{ background: 'rgba(15,23,42,0.45)' }}>
          <div className="modal-surface w-full max-w-md rounded-2xl bg-white border border-slate-200 p-6 shadow-xl">
            <div className="text-sm font-semibold text-slate-800">Eliminar trabajo</div>
            <div className="text-sm text-slate-500 mt-2">¿Seguro que quieres eliminar el trabajo "{trabajoEliminar?.name}"? Esta accion no se puede deshacer.</div>
            <div className="mt-5 flex gap-2 justify-end">
              <button onClick={() => setConfirmarEliminar(false)} className="text-sm font-medium px-4 py-2 rounded-lg border border-slate-200 text-slate-600">Cancelar</button>
              <button onClick={eliminarTrabajo} disabled={cargandoEliminar} className="text-sm font-medium px-4 py-2 rounded-lg" style={{ background: '#C8930A', color: '#FAFEFE', opacity: cargandoEliminar ? 0.7 : 1 }}>
                {cargandoEliminar ? 'Eliminando...' : 'Eliminar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function GroupBuilderSection({
  title,
  availableStudents,
  groups,
  showForm,
  form,
  roles,
  errorMessage,
  onToggleForm,
  onNameChange,
  onMemberToggle,
  onRoleChange,
  onMarkLeader,
  onAddGroup,
  onRemoveGroup,
}) {
  const selectedStudents = availableStudents.filter((student) => Boolean(form?.selected?.[student.id]))

  return (
    <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="text-sm font-semibold text-slate-700">{title}</div>
        <button
          type="button"
          onClick={onToggleForm}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700"
        >
          + Crear grupo
        </button>
      </div>

      {showForm && (
        <div className="mt-3 rounded-lg border border-slate-200 bg-white p-3">
          <label className="block text-xs font-medium text-slate-600 mb-1">Nombre del grupo</label>
          <input
            value={form?.nombre || ''}
            onChange={(e) => onNameChange(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
          />

          <div className="mt-3">
            <div className="text-xs font-medium text-slate-600 mb-2">Estudiantes disponibles</div>
            <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
              {availableStudents.map((student) => {
                const checked = Boolean(form?.selected?.[student.id])
                return (
                  <label key={student.id} className="flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs text-slate-700">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => onMemberToggle(student.id, e.target.checked)}
                    />
                    {student.nombre}
                  </label>
                )
              })}
            </div>
          </div>

          {selectedStudents.length > 0 && (
            <div className="mt-3 space-y-2">
              {selectedStudents.map((student) => (
                <div key={`role-${student.id}`} className="flex items-center justify-between gap-3">
                  <span className="text-xs text-slate-600">{student.nombre}</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onMarkLeader?.(student.id)}
                      className={`rounded-md border px-2 py-1 text-[11px] ${
                        (form?.roles?.[student.id] || 'Desarrollo') === 'Lider'
                          ? 'border-amber-300 bg-amber-50 text-amber-700'
                          : 'border-slate-200 bg-slate-50 text-slate-600'
                      }`}
                    >
                      Lider
                    </button>
                    <select
                      value={form?.roles?.[student.id] || 'Desarrollo'}
                      onChange={(e) => onRoleChange(student.id, e.target.value)}
                      className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs"
                    >
                      {roles.map((role) => (
                        <option key={role} value={role}>{role}</option>
                      ))}
                    </select>
                  </div>
                </div>
              ))}
            </div>
          )}

          {errorMessage && <div className="mt-2 text-xs text-red-500">{errorMessage}</div>}

          <button
            type="button"
            onClick={onAddGroup}
            className="mt-3 rounded-lg bg-[#1C2B2A] px-3 py-1.5 text-xs font-semibold text-white"
          >
            Agregar grupo
          </button>
        </div>
      )}

      <div className="mt-3 grid grid-cols-1 gap-2">
        {groups.map((group) => (
          <div key={group.id} className="rounded-lg border border-slate-200 bg-white p-3">
            <div className="flex items-center justify-between gap-3">
              <div className="text-sm font-semibold text-slate-700">{group.nombre}</div>
              <button
                type="button"
                onClick={() => onRemoveGroup(group.id)}
                className="text-xs font-medium text-red-600"
              >
                Eliminar grupo
              </button>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {group.integrantes.map((member) => (
                <span
                  key={`${group.id}-${member.id}`}
                  className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] text-slate-600"
                >
                  {member.nombre} - {member.rol}
                </span>
              ))}
            </div>
          </div>
        ))}
        {groups.length === 0 && (
          <div className="text-xs text-slate-400">Aun no hay grupos agregados.</div>
        )}
      </div>
    </div>
  )
}

function IconFile() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
      <path d="M7 3h7l5 5v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z" stroke="currentColor" strokeWidth="1.6" />
      <path d="M14 3v5h5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}

function IconMore() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="5" r="1.6" fill="currentColor" />
      <circle cx="12" cy="12" r="1.6" fill="currentColor" />
      <circle cx="12" cy="19" r="1.6" fill="currentColor" />
    </svg>
  )
}















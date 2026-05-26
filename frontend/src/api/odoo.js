const ODOO_ATTACHMENT_RE = /\/ir\.attachment\/(\d+)\/datas(?:\?.*)?$/i
const BACKEND_UNAVAILABLE_MESSAGE = 'No se pudo conectar al backend (puerto 3001). Inicia run-backend.bat y vuelve a intentar.'
const RETRIABLE_STATUS_CODES = new Set([404, 502, 503, 504])

const sanitizeApiBase = (value) => String(value || '').trim().replace(/\/$/, '')

const getDefaultApiBase = () => {
  const fromEnv = sanitizeApiBase(import.meta.env.VITE_API_URL)
  if (fromEnv) return fromEnv

  if (typeof window !== 'undefined') {
    const host = String(window.location.hostname || '').toLowerCase()
    if (host === 'localhost' || host === '127.0.0.1') {
      return 'http://127.0.0.1:3001/api'
    }
  }

  return '/api'
}

const API_BASE_CANDIDATES = [
  getDefaultApiBase(),
  '/api',
  'http://127.0.0.1:3001/api',
  'http://localhost:3001/api',
].map(sanitizeApiBase).filter((value, index, array) => Boolean(value) && array.indexOf(value) === index)

let activeApiBase = API_BASE_CANDIDATES[0] || '/api'

const getApiBaseCandidates = () => {
  const current = sanitizeApiBase(activeApiBase) || '/api'
  return [current, ...API_BASE_CANDIDATES.filter((base) => base !== current)]
}

const resolveApiBase = () => sanitizeApiBase(activeApiBase) || '/api'

const withApiBase = (base, path) => {
  const normalizedPath = String(path).startsWith('/') ? String(path) : `/${String(path)}`
  return `${base}${normalizedPath}`
}

const requestJson = async (path, options = {}) => {
  let lastRetriableError = null
  let usuarioHeader = ''
  try {
    if (typeof window !== 'undefined') {
      usuarioHeader = localStorage.getItem('usuario') || ''
    }
  } catch {
    usuarioHeader = ''
  }

  for (const base of getApiBaseCandidates()) {
    try {
      const headers = { ...(options?.headers || {}) }
      if (usuarioHeader && !headers['x-sync-user']) {
        headers['x-sync-user'] = usuarioHeader
      }
      const res = await fetch(withApiBase(base, path), { ...options, headers })
      const raw = await res.text()
      let data = null
      try {
        data = raw ? JSON.parse(raw) : null
      } catch {
        data = null
      }

      if (RETRIABLE_STATUS_CODES.has(res.status)) {
        lastRetriableError = new Error(data?.message || BACKEND_UNAVAILABLE_MESSAGE)
        continue
      }

      if (!res.ok) {
        throw new Error(data?.message || `Error ${res.status}`)
      }

      if (!data || !data.ok) {
        lastRetriableError = new Error(data?.message || 'Respuesta invalida del backend')
        continue
      }

      activeApiBase = base
      return data
    } catch (err) {
      const message = String(err?.message || '')
      const isNetworkError =
        err instanceof TypeError ||
        message.includes('Failed to fetch') ||
        message.includes('NetworkError') ||
        message.includes('Load failed')

      if (!isNetworkError) {
        throw err
      }

      lastRetriableError = new Error(BACKEND_UNAVAILABLE_MESSAGE)
    }
  }

  throw lastRetriableError || new Error(BACKEND_UNAVAILABLE_MESSAGE)
}

const normalizeClassImageUrl = (url) => {
  if (!url) return url
  const match = String(url).match(ODOO_ATTACHMENT_RE)
  if (!match) return url
  return `${resolveApiBase()}/attachments/${match[1]}`
}

export const getUserAvatarUrl = (userId, version) => {
  if (!userId) return ''
  const suffix = version ? `?v=${version}` : ''
  return `${resolveApiBase()}/auth/avatar/${userId}${suffix}`
}

export const odooLogin = async (credentials) => {
  const payload = (typeof credentials === 'object' && credentials !== null)
    ? credentials
    : { email: '', password: '' }
  const data = await requestJson('/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  })
  return data.user
}

export const odooRegister = async (datos) => {
  const data = await requestJson('/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(datos)
  })
  return data.userId
}

export const getTeacherUsers = async () => {
  const data = await requestJson('/auth/teachers')
  return data.teachers || []
}

export const getClasses = async (options = {}) => {
  const includeAll = options?.includeAll ? '?includeAll=1' : ''
  const data = await requestJson(`/classes${includeAll}`)
  return (data.clases || []).map((c) => ({
    ...c,
    imagen_url: normalizeClassImageUrl(c.imagen_url),
  }))
}

export const createClass = async (payload) => {
  const data = await requestJson('/classes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  })
  return {
    id: data.id,
    class_code: data.class_code || '',
  }
}

export const updateClass = async (id, payload) => {
  await requestJson(`/classes/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  })
  return true
}

export const deleteClass = async (id) => {
  await requestJson(`/classes/${id}`, {
    method: 'DELETE'
  })
  return true
}

export const getModules = async (classId) => {
  const qs = classId ? `?classId=${classId}` : ''
  const data = await requestJson(`/modules${qs}`)
  return data.modulos || []
}

export const createModule = async (payload) => {
  const data = await requestJson('/modules', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  return data.id
}

export const updateModule = async (id, payload) => {
  await requestJson(`/modules/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  return true
}

export const deleteModule = async (id) => {
  await requestJson(`/modules/${id}`, {
    method: 'DELETE',
  })
  return true
}

export const getAssignments = async (classId, moduleId = null) => {
  const params = new URLSearchParams({ classId: String(classId) })
  if (moduleId) params.set('moduleId', String(moduleId))
  const data = await requestJson(`/assignments?${params.toString()}`)
  return data.trabajos
}

export const createAssignment = async (payload) => {
  const data = await requestJson('/assignments', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  })
  return data.id
}

export const getFeedEntries = async (classId) => {
  const qs = classId ? `?classId=${classId}` : ''
  const data = await requestJson(`/feed${qs}`)
  return data.entries || []
}

export const updateAssignment = async (id, payload) => {
  await requestJson(`/assignments/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  })
  return true
}

export const deleteAssignment = async (id) => {
  await requestJson(`/assignments/${id}`, {
    method: 'DELETE'
  })
  return true
}

export const getAttachmentUrl = (id) => `${resolveApiBase()}/attachments/${id}`

export const getProjectWorkspace = async (projectId) => {
  if (!projectId) throw new Error('projectId requerido')
  const data = await requestJson(`/projects/${projectId}/workspace`)
  return data.workspace || null
}

export const updateProjectWorkspace = async (projectId, workspace) => {
  if (!projectId) throw new Error('projectId requerido')
  const data = await requestJson(`/projects/${projectId}/workspace`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ workspace }),
  })
  return data.workspace || workspace
}

export const submitAdmission = async (payload) => {
  const data = await requestJson('/admissions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  })
  return data
}

export const getAdmissionTalleres = async () => {
  const data = await requestJson('/admissions/talleres')
  return data.talleres || []
}

export const getTeacherAdmissionRequests = async ({ teacherName, role }) => {
  const params = new URLSearchParams()
  if (teacherName) params.set('teacherName', teacherName)
  if (role) params.set('role', role)
  const qs = params.toString()
  const data = await requestJson(`/admissions/requests${qs ? `?${qs}` : ''}`)
  return data.admissions || []
}

export const decideAdmissionRequest = async (id, payload) => {
  const data = await requestJson(`/admissions/requests/${id}/decision`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  return data.admission
}

export const getStudentAdmissionRequests = async (email) => {
  const params = new URLSearchParams()
  params.set('email', email || '')
  const data = await requestJson(`/admissions/student?${params.toString()}`)
  return data.admissions || []
}

export const chooseAdmissionWorkshop = async (id, payload) => {
  const data = await requestJson(`/admissions/${id}/choose`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  return data.admission
}

export const sendTeacherApplicationDecisionEmail = async (payload) => {
  await requestJson('/teacher-applications/decision-email', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  return true
}

export const updateProfilePhoto = async (userId, fotoFile) => {
  await requestJson(`/auth/avatar/${userId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ foto_file: fotoFile }),
  })
  return true
}

export const getCommunityPosts = async () => {
  const data = await requestJson('/community/posts')
  return data.posts || []
}

export const createCommunityPost = async (userId, texto, autorName, autorAvatarUrl) => {
  const data = await requestJson('/community/posts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId, texto, autorName, autorAvatarUrl }),
  })
  return data.post
}

export const updateCommunityPost = async (postId, userId, texto) => {
  const data = await requestJson(`/community/posts/${postId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId, texto }),
  })
  return data.post
}

export const deleteOwnPost = async (postId, userId) => {
  await requestJson(`/community/posts/${postId}/own`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId }),
  })
}

export const togglePostLike = async (postId, userId) => {
  const data = await requestJson(`/community/posts/${postId}/like`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId }),
  })
  return data
}

export const getComments = async (postId) => {
  const data = await requestJson(`/community/posts/${postId}/comments`)
  return data.comments || []
}

export const createComment = async (postId, userId, texto, autorName, autorAvatarUrl, parentCommentId = null) => {
  const data = await requestJson(`/community/posts/${postId}/comments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId, texto, autorName, autorAvatarUrl, parentCommentId }),
  })
  return data.comment
}

export const updateComment = async (postId, commentId, userId, texto) => {
  const data = await requestJson(`/community/posts/${postId}/comments/${commentId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId, texto }),
  })
  return data.comment
}

export const deleteOwnComment = async (postId, commentId, userId) => {
  await requestJson(`/community/posts/${postId}/comments/${commentId}`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId }),
  })
}

export const deletePostModerator = async (postId, razon) => {
  await requestJson(`/community/posts/${postId}`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ razon }),
  })
}

export const deleteCommentModerator = async (commentId, razon) => {
  await requestJson(`/community/comments/${commentId}`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ razon }),
  })
}

export const getFollowSummary = async (userId) => {
  const query = userId ? `?userId=${encodeURIComponent(String(userId))}` : ''
  const data = await requestJson(`/community/follows/summary${query}`)
  return {
    topAccounts: Array.isArray(data?.topAccounts) ? data.topAccounts : [],
    followingUserIds: Array.isArray(data?.followingUserIds) ? data.followingUserIds : [],
  }
}

export const toggleFollowUser = async (userId, targetUserId) => {
  const data = await requestJson('/community/follows/toggle', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId, targetUserId }),
  })
  return {
    following: Boolean(data?.following),
    followers: Number(data?.followers || 0),
  }
}

export const listCommunityReports = async () => {
  const data = await requestJson('/community/reports')
  return Array.isArray(data?.reports) ? data.reports : []
}

export const createCommunityReport = async (payload) => {
  const data = await requestJson('/community/reports', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload || {}),
  })
  return data?.report || null
}

export const resolveCommunityReport = async (id, status, reviewedBy) => {
  const data = await requestJson(`/community/reports/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status, reviewedBy }),
  })
  return data?.report || null
}

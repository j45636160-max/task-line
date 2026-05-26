const axios = require('axios')
const fs = require('fs')
const path = require('path')
const nodemailer = require('nodemailer')

const ODOO_URL = process.env.ODOO_URL || 'http://localhost:8069'
const ODOO_DB = process.env.ODOO_DB || 'odoo'
const ODOO_ADMIN_LOGIN = process.env.ODOO_ADMIN_LOGIN || 'admin'
const ODOO_ADMIN_PASSWORD = process.env.ODOO_ADMIN_PASSWORD || 'admin'

const jsonRpc = async (url, body, sessionId) => {
  const headers = { 'Content-Type': 'application/json' }
  if (sessionId) headers.Cookie = `session_id=${sessionId}`
  return await axios.post(url, body, { headers })
}

const getSessionIdFromResponse = (res) => {
  const setCookie = res.headers['set-cookie'] || []
  const session = setCookie.find(c => c.startsWith('session_id='))
  if (!session) return null
  return session.split(';')[0].split('=')[1]
}

const authenticate = async (login, password, dbOverride) => {
  const res = await jsonRpc(`${ODOO_URL}/web/session/authenticate`, {
    jsonrpc: '2.0',
    method: 'call',
    params: { db: dbOverride || ODOO_DB, login, password },
  })

  const errorMessage = String(res?.data?.error?.data?.message || res?.data?.error?.message || '').trim()
  if (errorMessage) {
    if (/too many login failures/i.test(errorMessage)) {
      throw new Error('Odoo bloqueo temporalmente el acceso por demasiados intentos fallidos. Espera un momento e intenta de nuevo.')
    }
    if (/access denied|credenciales|wrong login|wrong password/i.test(errorMessage)) {
      throw new Error('Credenciales de Odoo invalidas. Revisa ODOO_DB, ODOO_ADMIN_LOGIN y ODOO_ADMIN_PASSWORD en backend/.env.')
    }
    throw new Error(errorMessage)
  }

  if (!res.data.result || !res.data.result.uid) {
    throw new Error('Credenciales incorrectas')
  }

  const sessionId = getSessionIdFromResponse(res)
  return { uid: res.data.result.uid, sessionId }
}

const callKw = async (sessionId, model, method, args = [], kwargs = {}) => {
  const res = await jsonRpc(`${ODOO_URL}/web/dataset/call_kw`, {
    jsonrpc: '2.0',
    method: 'call',
    params: { model, method, args, kwargs },
  }, sessionId)

  if (res.data.error) {
    throw new Error(res.data.error.data?.message || 'Error en Odoo')
  }
  return res.data.result
}

const normalizeBase64 = (data) => {
  if (!data) return ''
  return String(data).replace(/^data:.*;base64,/, '')
}

const DEFAULT_THEME_COLOR = '#D4A017'
const HEX_COLOR_RE = /^#([0-9a-fA-F]{6})$/
const ACADEMIC_PERIOD_START_MONTH = 8
const MODULE_COLOR_OVERRIDES_PATH = path.join(__dirname, '..', 'data', 'module-theme-colors.json')
const CLASS_METADATA_PATH = path.join(__dirname, '..', 'data', 'class-metadata.json')
const ADMISSIONS_WORKFLOW_PATH = path.join(__dirname, '..', 'data', 'admissions-workflow.json')
const USED_ACCESS_CODES_PATH = path.join(__dirname, '..', 'data', 'used-access-codes.json')

const readValidThemeColor = (value) => {
  const color = String(value || '').trim()
  return HEX_COLOR_RE.test(color) ? color.toUpperCase() : null
}

const normalizeThemeColor = (value) => {
  return readValidThemeColor(value) || DEFAULT_THEME_COLOR
}

const getCurrentAcademicPeriod = (date = new Date()) => {
  const year = date.getFullYear()
  const month = date.getMonth() + 1
  const startYear = month >= ACADEMIC_PERIOD_START_MONTH ? year : year - 1
  return `${startYear} - ${startYear + 1}`
}

const hasThemeColorFieldError = (error) => {
  const message = String(error?.message || '')
  return /theme_color|invalid field/i.test(message)
}

const hasAssignmentFieldError = (error) => {
  const message = String(error?.message || '')
  return /invalid field|descripcion|comentarios|module_id|attachment_ids/i.test(message)
}

const buildClassPayload = (data, includeThemeColor = true) => {
  const payload = {
    name: data.name,
    teacher_name: data.teacher_name,
    descripcion: data.descripcion,
  }
  if (data.periodo) payload.periodo = data.periodo
  if (data.imagen_url) payload.imagen_url = data.imagen_url
  if (includeThemeColor) payload.theme_color = normalizeThemeColor(data?.theme_color)
  return payload
}

const buildModuleCreatePayload = (data, includeThemeColor = true) => {
  const payload = {
    name: data.name,
    descripcion: data.descripcion || '',
    class_id: data.class_id,
  }
  if (includeThemeColor) payload.theme_color = normalizeThemeColor(data?.theme_color)
  return payload
}

const createAttachment = async (sessionId, file, resModel, resId) => {
  const datas = normalizeBase64(file?.data)
  if (!datas) return null
  const attId = await callKw(sessionId, 'ir.attachment', 'create', [[{
    name: file?.name || 'imagen',
    datas,
    mimetype: file?.mimetype || 'application/octet-stream',
    res_model: resModel,
    res_id: resId,
  }]])
  return attId
}

const attachmentUrl = (id) => `${ODOO_URL}/web/image/ir.attachment/${id}/datas`
const normalizeRecordId = (value) => Array.isArray(value) ? value[0] : value
const toPositiveIntFromAny = (value) => {
  if (Array.isArray(value)) return toPositiveIntFromAny(value[0])
  if (value && typeof value === 'object') {
    if (Object.prototype.hasOwnProperty.call(value, 'id')) return toPositiveIntFromAny(value.id)
    return null
  }
  const parsed = Number.parseInt(value, 10)
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null
}

const toText = (value) => {
  if (Array.isArray(value)) {
    return value
      .map((item) => (item == null ? '' : String(item)))
      .filter((item) => item.trim().length > 0)
      .join('\n')
      .trim()
  }
  if (value == null) return ''
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}

const getDefaultClassMetadataState = () => ({
  byClassId: {},
})

const readClassMetadataState = () => {
  try {
    if (!fs.existsSync(CLASS_METADATA_PATH)) return getDefaultClassMetadataState()
    const raw = fs.readFileSync(CLASS_METADATA_PATH, 'utf8')
    const parsed = JSON.parse(raw || '{}')
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return getDefaultClassMetadataState()
    const byClassId = parsed.byClassId && typeof parsed.byClassId === 'object' && !Array.isArray(parsed.byClassId)
      ? parsed.byClassId
      : {}
    return { byClassId }
  } catch {
    return getDefaultClassMetadataState()
  }
}

const writeClassMetadataState = (state) => {
  const safeState = state && typeof state === 'object' ? state : getDefaultClassMetadataState()
  const dir = path.dirname(CLASS_METADATA_PATH)
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(CLASS_METADATA_PATH, JSON.stringify(safeState, null, 2), 'utf8')
}

const readAdmissionsWorkflowState = () => {
  try {
    if (!fs.existsSync(ADMISSIONS_WORKFLOW_PATH)) return { admissions: [] }
    const raw = fs.readFileSync(ADMISSIONS_WORKFLOW_PATH, 'utf8')
    const parsed = JSON.parse(raw || '{}')
    const admissions = Array.isArray(parsed?.admissions) ? parsed.admissions : []
    return { admissions }
  } catch {
    return { admissions: [] }
  }
}

const normalizeDecision = (value) => {
  const parsed = String(value || '').trim().toLowerCase()
  if (parsed === 'accepted' || parsed === 'rejected' || parsed === 'pending') return parsed
  return 'pending'
}

const normalizePositiveInt = (value) => {
  const parsed = Number.parseInt(value, 10)
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null
}

const resolveAdmissionAcceptedChoices = (admission) => {
  const choices = Array.isArray(admission?.choices) ? admission.choices : []
  return choices
    .filter((choice) => normalizeDecision(choice?.decision) === 'accepted')
    .map((choice) => ({
      taller_id: normalizePositiveInt(choice?.taller_id),
      class_code: normalizeClassCode(choice?.class_code),
    }))
}

const admissionMatchesClass = ({ admission, classId, classCode }) => {
  const acceptedChoices = resolveAdmissionAcceptedChoices(admission)
  if (!acceptedChoices.length) return false
  const finalTallerId = normalizePositiveInt(admission?.final_taller_id)
  const normalizedClassCode = normalizeClassCode(classCode)

  const byId = acceptedChoices.some((choice) => choice.taller_id && choice.taller_id === classId)
  if (byId) return true

  const byCode = normalizedClassCode && acceptedChoices.some((choice) => choice.class_code && choice.class_code === normalizedClassCode)
  if (byCode) return true

  return Boolean(finalTallerId && finalTallerId === classId)
}

const normalizeClassCode = (value) => String(value || '').trim().toUpperCase()
const normalizeStudentCode = (value) => String(value || '').trim().toUpperCase().replace(/^#+/, '')

const randomCodePart = (len = 6) => Math.random().toString(36).substring(2, 2 + len).toUpperCase()

const createUniqueClassCode = (usedCodes = new Set()) => {
  for (let i = 0; i < 40; i += 1) {
    const candidate = `TLR-${randomCodePart(6)}`
    if (!usedCodes.has(candidate)) return candidate
  }
  return `TLR-${Date.now().toString(36).toUpperCase()}`
}

const collectUsedClassCodes = (state) => {
  const used = new Set()
  const byClassId = state?.byClassId || {}
  Object.values(byClassId).forEach((entry) => {
    const code = normalizeClassCode(entry?.class_code)
    if (code) used.add(code)
  })
  return used
}

const ensureClassMetadata = ({ state, classId, teacherName, teacherUserId }) => {
  const id = Number.parseInt(classId, 10)
  if (!Number.isInteger(id) || id <= 0) return { changed: false, classCode: '' }

  const safeState = state && typeof state === 'object' ? state : getDefaultClassMetadataState()
  if (!safeState.byClassId || typeof safeState.byClassId !== 'object') safeState.byClassId = {}

  const key = String(id)
  const current = safeState.byClassId[key] && typeof safeState.byClassId[key] === 'object'
    ? safeState.byClassId[key]
    : {}
  const usedCodes = collectUsedClassCodes(safeState)
  const currentCode = normalizeClassCode(current.class_code)
  const previousTeacherName = String(current.teacher_name || '').trim()
  const previousTeacherUserId = Number.isInteger(current.teacher_user_id) ? current.teacher_user_id : null
  const nowIso = new Date().toISOString()
  let changed = false
  let teacherNameChanged = false
  let teacherUserChanged = false

  let classCode = currentCode
  if (!classCode) {
    classCode = createUniqueClassCode(usedCodes)
    changed = true
  }

  const nextEntry = {
    ...current,
    class_code: classCode,
  }

  if (teacherName !== undefined) {
    const cleanTeacherName = String(teacherName || '').trim()
    if (nextEntry.teacher_name !== cleanTeacherName) {
      nextEntry.teacher_name = cleanTeacherName
      changed = true
      teacherNameChanged = previousTeacherName !== cleanTeacherName
    }
  }

  if (teacherUserId !== undefined) {
    const parsedTeacherId = Number.parseInt(teacherUserId, 10)
    const normalizedTeacherId = Number.isInteger(parsedTeacherId) && parsedTeacherId > 0 ? parsedTeacherId : null
    if ((nextEntry.teacher_user_id || null) !== normalizedTeacherId) {
      nextEntry.teacher_user_id = normalizedTeacherId
      changed = true
      teacherUserChanged = previousTeacherUserId !== normalizedTeacherId
    }
  }

  if (!nextEntry.assigned_at) {
    nextEntry.assigned_at = nowIso
    changed = true
  } else if (teacherNameChanged || teacherUserChanged) {
    nextEntry.assigned_at = nowIso
    changed = true
  }

  const normalizedCurrent = JSON.stringify(current)
  const normalizedNext = JSON.stringify(nextEntry)
  if (normalizedCurrent !== normalizedNext) changed = true

  if (changed) {
    safeState.byClassId[key] = nextEntry
  }

  return { changed, classCode, assignedAt: nextEntry.assigned_at || null }
}

const readModuleColorOverrides = () => {
  try {
    if (!fs.existsSync(MODULE_COLOR_OVERRIDES_PATH)) return {}
    const raw = fs.readFileSync(MODULE_COLOR_OVERRIDES_PATH, 'utf8')
    const parsed = JSON.parse(raw || '{}')
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed
    return {}
  } catch {
    return {}
  }
}

const writeModuleColorOverrides = (overrides) => {
  const safeOverrides = overrides && typeof overrides === 'object' ? overrides : {}
  const dir = path.dirname(MODULE_COLOR_OVERRIDES_PATH)
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(MODULE_COLOR_OVERRIDES_PATH, JSON.stringify(safeOverrides, null, 2), 'utf8')
}

const saveModuleColorOverride = (moduleId, color) => {
  const id = Number.parseInt(moduleId, 10)
  const parsedColor = readValidThemeColor(color)
  if (!Number.isInteger(id) || id <= 0 || !parsedColor) return
  const overrides = readModuleColorOverrides()
  overrides[String(id)] = parsedColor
  writeModuleColorOverrides(overrides)
}

const deleteModuleColorOverride = (moduleId) => {
  const id = Number.parseInt(moduleId, 10)
  if (!Number.isInteger(id) || id <= 0) return
  const overrides = readModuleColorOverrides()
  if (!(String(id) in overrides)) return
  delete overrides[String(id)]
  writeModuleColorOverrides(overrides)
}

const findWorkingDb = async () => {
  const res = await jsonRpc(`${ODOO_URL}/web/database/list`, {
    jsonrpc: '2.0',
    method: 'call',
    params: {},
  })
  const dbs = res.data.result || []
  for (const db of dbs) {
    try {
      const ok = await authenticate(ODOO_ADMIN_LOGIN, ODOO_ADMIN_PASSWORD, db)
      if (ok?.uid) return db
    } catch (err) {
      const msg = String(err?.message || '')
      if (
        /bloqueo temporalmente|too many login failures|credenciales de odoo invalidas|credenciales incorrectas/i.test(msg)
      ) {
        throw err
      }
      // try next database
    }
  }
  return null
}

const getAdminSession = async () => {
  let dbToUse = ODOO_DB
  try {
    await authenticate(ODOO_ADMIN_LOGIN, ODOO_ADMIN_PASSWORD)
  } catch {
    const found = await findWorkingDb()
    if (!found) throw new Error('No se encontro una base de datos valida en Odoo')
    dbToUse = found
  }
  const { sessionId } = await authenticate(ODOO_ADMIN_LOGIN, ODOO_ADMIN_PASSWORD, dbToUse)
  return { dbToUse, sessionId }
}

const parseRole = (comment, login) => {
  if (comment) {
    const match = String(comment).match(/rol\s*:\s*([^|]+)/i)
    if (match) return normalizeRoleInput(match[1])
  }
  if (String(login || '').trim().toLowerCase() === String(ODOO_ADMIN_LOGIN || '').trim().toLowerCase()) {
    return 'director'
  }
  return 'estudiante'
}

const parseStudentCode = (comment) => {
  if (!comment) return ''
  const match = String(comment).match(/codigo\s*:\s*([^|]+)/i)
  return match ? String(match[1] || '').trim() : ''
}

const parseBirthDate = (comment) => {
  if (!comment) return ''
  const match = String(comment).match(/nacimiento\s*:\s*([^|]+)/i)
  return match ? String(match[1] || '').trim() : ''
}

const normalizeRoleInput = (value) => {
  const raw = String(value || '').trim().toLowerCase()
  if (!raw) return ''
  if (raw === 'profesor' || raw === 'teacher') return 'docente'
  if (raw === 'student') return 'estudiante'
  return raw
}

const normalizeTextForCompare = (value) => String(value || '').trim().toLowerCase()
const normalizeEmail = (value) => String(value || '').trim().toLowerCase()

const normalizeDateForCompare = (value) => {
  const raw = String(value || '').trim()
  if (!raw) return ''
  const onlyDate = raw.split('T')[0]
  const match = onlyDate.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!match) return ''
  return `${match[1]}-${match[2]}-${match[3]}`
}

const readUsedAccessCodes = () => {
  try {
    if (!fs.existsSync(USED_ACCESS_CODES_PATH)) return []
    const raw = fs.readFileSync(USED_ACCESS_CODES_PATH, 'utf8')
    const parsed = JSON.parse(raw || '[]')
    return Array.isArray(parsed) ? parsed.map((item) => String(item || '').trim().toUpperCase()).filter(Boolean) : []
  } catch {
    return []
  }
}

const hasAtLeastOneAcceptedChoice = (admission) => {
  const choices = Array.isArray(admission?.choices) ? admission.choices : []
  const accepted = choices.filter((choice) => normalizeDecision(choice?.decision) === 'accepted')
  if (accepted.length === 0) return false
  if (accepted.length === 1) return true
  const finalTallerId = normalizePositiveInt(admission?.final_taller_id)
  return Boolean(finalTallerId && accepted.some((choice) => normalizePositiveInt(choice?.taller_id) === finalTallerId))
}

const loginUser = async (payloadOrEmail, passwordArg) => {
  const payload = typeof payloadOrEmail === 'object' && payloadOrEmail !== null
    ? payloadOrEmail
    : { email: payloadOrEmail, password: passwordArg }

  const email = String(payload.email || '').trim()
  const password = String(payload.password || '')
  if (!email || !password) {
    throw new Error('Correo y contrasena son obligatorios')
  }

  const { uid, sessionId } = await authenticate(email, password)
  const [user] = await callKw(sessionId, 'res.users', 'read', [[uid], ['name', 'login', 'email', 'comment', 'phone']])
  const role = parseRole(user?.comment, user?.login || email)
  const codigoUnico = parseStudentCode(user?.comment)
  const fechaNacimiento = parseBirthDate(user?.comment)

  const requestedRole = normalizeRoleInput(payload.rol)
  const roleMatches =
    !requestedRole ||
    requestedRole === role ||
    (requestedRole === 'docente' && role === 'director')

  if (!roleMatches) {
    throw new Error('El rol no coincide con la cuenta.')
  }

  const requestedName = normalizeTextForCompare(payload.nombreCompleto)
  if (requestedName && requestedName !== normalizeTextForCompare(user?.name)) {
    throw new Error('El nombre completo no coincide con la cuenta.')
  }

  const requestedCode = String(payload.codigoAsignado || payload.codigoUnico || '').trim()
  if (requestedCode && normalizeStudentCode(requestedCode) !== normalizeStudentCode(codigoUnico)) {
    throw new Error('El codigo asignado no coincide con la cuenta.')
  }

  const userBirthDate = normalizeDateForCompare(fechaNacimiento)
  const requestedBirthDate = normalizeDateForCompare(payload.fechaNacimiento)
  if (requestedBirthDate && requestedBirthDate !== userBirthDate) {
    throw new Error('La fecha de nacimiento no coincide con la cuenta.')
  }

  return {
    id: uid,
    nombre: user?.name || email,
    email: user?.email || email,
    rol: role,
    codigo_unico: codigoUnico,
    fecha_nacimiento: userBirthDate || null,
    telefono: user?.phone || '',
    avatar_url: `/api/auth/avatar/${uid}`,
  }
}

const registerUser = async (data) => {
  let dbToUse = ODOO_DB
  try {
    await authenticate(ODOO_ADMIN_LOGIN, ODOO_ADMIN_PASSWORD)
  } catch {
    const found = await findWorkingDb()
    if (!found) throw new Error('No se encontro una base de datos valida en Odoo')
    dbToUse = found
  }
  const role = normalizeRoleInput(data?.rol)
  const nombreCompleto = String(data?.nombreCompleto || '').trim()
  const email = String(data?.email || '').trim()
  const password = String(data?.password || '')
  const fechaNacimiento = normalizeDateForCompare(data?.fechaNacimiento)
  const codigoAsignado = String(data?.codigoAsignado || data?.codigoUnico || '').trim()

  if (!nombreCompleto) throw new Error('Nombre completo obligatorio')
  if (!email) throw new Error('Correo obligatorio')
  if (!password || password.length < 6) throw new Error('Contrasena invalida')
  if (!role) throw new Error('Rol obligatorio')
  if (!fechaNacimiento) throw new Error('Fecha de nacimiento obligatoria')
  if (!codigoAsignado && role !== 'director') throw new Error('Codigo asignado obligatorio')

  if (role === 'estudiante') {
    const admissions = readAdmissionsWorkflowState().admissions || []
    const normalizedEmail = normalizeEmail(email)
    const normalizedCode = normalizeStudentCode(codigoAsignado)
    const hasValidAdmissionCode = admissions.some((admission) => (
      normalizeEmail(admission?.email) === normalizedEmail &&
      normalizeStudentCode(admission?.student_code || '') === normalizedCode &&
      hasAtLeastOneAcceptedChoice(admission)
    ))
    if (!hasValidAdmissionCode) {
      throw new Error('Codigo asignado invalido para estudiante o solicitud no aprobada.')
    }
  }

  if (role === 'docente') {
    const allowedCodes = new Set(readUsedAccessCodes())
    const normalizedCode = String(codigoAsignado || '').trim().toUpperCase()
    if (!allowedCodes.has(normalizedCode)) {
      throw new Error('Codigo asignado invalido para docente.')
    }
  }

  const { sessionId } = await authenticate(ODOO_ADMIN_LOGIN, ODOO_ADMIN_PASSWORD, dbToUse)
  const existingUsers = await callKw(sessionId, 'res.users', 'search_read', [
    [['login', '=', email]],
    ['id'],
  ], { limit: 1 })
  if (Array.isArray(existingUsers) && existingUsers.length > 0) {
    throw new Error('Ya existe una cuenta registrada con ese correo.')
  }
  const comment = `rol:${role} | nacimiento:${fechaNacimiento} | codigo:${codigoAsignado}`
  const userId = await callKw(sessionId, 'res.users', 'create', [[{
    name: nombreCompleto,
    login: email,
    email,
    password,
    comment,
  }]])
  return userId
}

const PROJECT_WORKSPACE_PHASE_NAMES = ['Analisis', 'Diseno', 'Implementacion', 'Pruebas', 'Entrega']

const getDefaultProjectWorkspace = () => ({
  phases: PROJECT_WORKSPACE_PHASE_NAMES.map((name, index) => ({
    id: `phase_${index + 1}`,
    name,
    startDate: '',
    endDate: '',
    responsible: '',
    status: 'Pendiente',
  })),
  tasks: [],
  rubric: {
    criteria: [],
    evaluation: {
      scores: {},
      finalGrade: 0,
    },
  },
  kanbanMoves: [],
  updatedAt: new Date().toISOString(),
})

const sanitizeProjectId = (value) => {
  const parsed = Number.parseInt(value, 10)
  if (!Number.isInteger(parsed) || parsed <= 0) throw new Error('projectId invalido')
  return parsed
}

const getProjectWorkspaceConfigKey = (projectId) => `sync_lab.project_workspace.${sanitizeProjectId(projectId)}`

const parseProjectWorkspaceJson = (rawValue) => {
  if (!rawValue) return getDefaultProjectWorkspace()
  try {
    const parsed = JSON.parse(String(rawValue))
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return getDefaultProjectWorkspace()
    return {
      ...getDefaultProjectWorkspace(),
      ...parsed,
      phases: Array.isArray(parsed.phases) ? parsed.phases : getDefaultProjectWorkspace().phases,
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
      kanbanMoves: Array.isArray(parsed.kanbanMoves) ? parsed.kanbanMoves : [],
      rubric: {
        ...getDefaultProjectWorkspace().rubric,
        ...(parsed.rubric && typeof parsed.rubric === 'object' ? parsed.rubric : {}),
      },
      updatedAt: parsed.updatedAt || new Date().toISOString(),
    }
  } catch {
    return getDefaultProjectWorkspace()
  }
}

const getProjectWorkspace = async (projectId) => {
  const { sessionId } = await getAdminSession()
  const key = getProjectWorkspaceConfigKey(projectId)
  const rawValue = await callKw(sessionId, 'ir.config_parameter', 'get_param', [key])
  return parseProjectWorkspaceJson(rawValue)
}

const saveProjectWorkspace = async (projectId, workspace) => {
  const { sessionId } = await getAdminSession()
  const key = getProjectWorkspaceConfigKey(projectId)
  const safe = {
    ...getDefaultProjectWorkspace(),
    ...(workspace || {}),
    updatedAt: new Date().toISOString(),
  }
  await callKw(sessionId, 'ir.config_parameter', 'set_param', [key, JSON.stringify(safe)])
  return safe
}

const listClassResources = async (classId) => {
  const { sessionId } = await getAdminSession()
  const targetClassId = Number.parseInt(classId, 10)
  if (!Number.isInteger(targetClassId) || targetClassId <= 0) throw new Error('classId invalido')
  const rows = await callKw(sessionId, 'ir.attachment', 'search_read', [[
    ['res_model', '=', 'sync.class'],
    ['res_id', '=', targetClassId],
  ], ['id', 'name', 'mimetype', 'description', 'create_date']])
  return (rows || []).map((row) => ({
    id: row.id,
    name: row.name || 'archivo',
    mimetype: row.mimetype || 'application/octet-stream',
    category: String(row.description || '').trim() || 'General',
    create_date: row.create_date || null,
    url: `/api/attachments/${row.id}`,
  }))
}

const createClassResource = async ({ classId, file, category }) => {
  const { sessionId } = await getAdminSession()
  const targetClassId = Number.parseInt(classId, 10)
  if (!Number.isInteger(targetClassId) || targetClassId <= 0) throw new Error('classId invalido')
  const datas = normalizeBase64(file?.data)
  if (!datas) throw new Error('Archivo invalido')
  const id = await callKw(sessionId, 'ir.attachment', 'create', [[{
    name: file?.name || 'recurso',
    datas,
    mimetype: file?.mimetype || 'application/octet-stream',
    res_model: 'sync.class',
    res_id: targetClassId,
    description: String(category || 'General').trim() || 'General',
  }]])
  return id
}

const deleteClassResource = async (resourceId) => {
  const { sessionId } = await getAdminSession()
  const targetResourceId = Number.parseInt(resourceId, 10)
  if (!Number.isInteger(targetResourceId) || targetResourceId <= 0) throw new Error('resourceId invalido')
  await callKw(sessionId, 'ir.attachment', 'unlink', [[targetResourceId]])
  return true
}

const getUserEmailAndNameById = async (userId) => {
  const { sessionId } = await getAdminSession()
  const targetUserId = Number.parseInt(userId, 10)
  if (!Number.isInteger(targetUserId) || targetUserId <= 0) return null
  const [row] = await callKw(sessionId, 'res.users', 'read', [[targetUserId], ['id', 'name', 'email', 'login']])
  if (!row) return null
  return {
    id: row.id,
    nombre: row.name || '',
    email: String(row.email || row.login || '').trim(),
  }
}

const listTeacherUsers = async () => {
  const { sessionId } = await getAdminSession()
  const rows = await callKw(sessionId, 'res.users', 'search_read', [
    [],
    ['id', 'name', 'email', 'login', 'comment'],
  ])
  return (rows || [])
    .map((row) => {
      const role = parseRole(row?.comment, row?.login || row?.email || '')
      return {
        id: row.id,
        nombre: row.name || '',
        email: row.email || '',
        rol: role,
      }
    })
    .filter((row) => row.rol === 'docente')
    .sort((a, b) => String(a.nombre || '').localeCompare(String(b.nombre || ''), 'es', { sensitivity: 'base' }))
}

const listClasses = async () => {
  let dbToUse = ODOO_DB
  try {
    await authenticate(ODOO_ADMIN_LOGIN, ODOO_ADMIN_PASSWORD)
  } catch {
    const found = await findWorkingDb()
    if (!found) throw new Error('No se encontro una base de datos valida en Odoo')
    dbToUse = found
  }
  const { sessionId } = await authenticate(ODOO_ADMIN_LOGIN, ODOO_ADMIN_PASSWORD, dbToUse)
  let activeUsersByEmail = new Map()
  try {
    const users = await callKw(sessionId, 'res.users', 'search_read', [
      [['active', '=', true]],
      ['id', 'email'],
    ])
    activeUsersByEmail = new Map(
      (users || [])
        .map((user) => [
          String(user?.email || '').trim().toLowerCase(),
          Number.parseInt(user?.id, 10),
        ])
        .filter(([email, id]) => Boolean(email) && Number.isInteger(id) && id > 0)
    )
  } catch {
    activeUsersByEmail = new Map()
  }

  const baseFields = ['id', 'name', 'teacher_name', 'periodo', 'imagen_url', 'descripcion']
  const fieldsWithThemeColor = [...baseFields, 'theme_color']
  let classes = []
  try {
    classes = await callKw(sessionId, 'sync.class', 'search_read', [[], fieldsWithThemeColor])
  } catch (err) {
    if (!hasThemeColorFieldError(err)) throw err
    classes = await callKw(sessionId, 'sync.class', 'search_read', [[], baseFields])
  }

  const metadataState = readClassMetadataState()
  const admissionsState = readAdmissionsWorkflowState()
  let metadataChanged = false

  const mapped = (classes || []).map((item) => {
    const classId = normalizeRecordId(item?.id)
    const ensured = ensureClassMetadata({
      state: metadataState,
      classId,
      teacherName: item?.teacher_name || '',
    })
    if (ensured.changed) metadataChanged = true
    const meta = metadataState.byClassId?.[String(classId)] || {}
    const studentsByEmail = new Map()
    ;(admissionsState.admissions || [])
      .filter((admission) => admissionMatchesClass({
        admission,
        classId,
        classCode: normalizeClassCode(meta?.class_code),
      }))
      .forEach((admission) => {
        const fullName = `${String(admission?.nombre || '').trim()} ${String(admission?.apellido || '').trim()}`.trim()
        const email = String(admission?.email || '').trim().toLowerCase()
        const current = studentsByEmail.get(email)
        const nextStudent = {
          id: `adm_${admission.id}`,
          nombre: fullName || 'Estudiante',
          email,
          student_code: String(admission?.student_code || '').trim(),
          admission_id: admission.id,
          updated_at: String(admission?.updated_at || ''),
        }
        if (!current || String(current.updated_at || '') < nextStudent.updated_at) {
          studentsByEmail.set(email, nextStudent)
        }
      })
    const students = Array.from(studentsByEmail.values())
      .filter((student) => {
        const email = String(student?.email || '').trim().toLowerCase()
        if (!email) return false
        if (activeUsersByEmail.size === 0) return false
        return activeUsersByEmail.has(email)
      })
      .map((student) => ({
        ...student,
        user_id: activeUsersByEmail.get(String(student.email || '').trim().toLowerCase()) || null,
      }))
      .sort((a, b) => String(a.nombre || '').localeCompare(String(b.nombre || ''), 'es', { sensitivity: 'base' }))
      .map(({ updated_at, ...student }) => student)
    return {
      ...item,
      id: classId,
      periodo: item?.periodo || getCurrentAcademicPeriod(),
      theme_color: normalizeThemeColor(item?.theme_color),
      class_code: normalizeClassCode(meta?.class_code),
      teacher_user_id: Number.isInteger(meta?.teacher_user_id) ? meta.teacher_user_id : null,
      assigned_at: meta?.assigned_at || null,
      students,
    }
  })

  if (metadataChanged) {
    writeClassMetadataState(metadataState)
  }

  return mapped
}

const createClass = async (data) => {
  let dbToUse = ODOO_DB
  try {
    await authenticate(ODOO_ADMIN_LOGIN, ODOO_ADMIN_PASSWORD)
  } catch {
    const found = await findWorkingDb()
    if (!found) throw new Error('No se encontro una base de datos valida en Odoo')
    dbToUse = found
  }
  const { sessionId } = await authenticate(ODOO_ADMIN_LOGIN, ODOO_ADMIN_PASSWORD, dbToUse)
  const payloadData = {
    ...data,
    periodo: data?.periodo || getCurrentAcademicPeriod(),
  }
  const metadataState = readClassMetadataState()
  const imagenFile = data?.imagen_file
  if (imagenFile?.data) {
    let created
    try {
      created = await callKw(sessionId, 'sync.class', 'create', [[buildClassPayload(payloadData)]])
    } catch (err) {
      if (!hasThemeColorFieldError(err)) throw err
      created = await callKw(sessionId, 'sync.class', 'create', [[buildClassPayload(payloadData, false)]])
    }
    const classId = normalizeRecordId(created)
    const attId = await createAttachment(sessionId, imagenFile, 'sync.class', classId)
    if (attId) {
      await callKw(sessionId, 'sync.class', 'write', [[classId], { imagen_url: attachmentUrl(attId) }])
    }
    const ensured = ensureClassMetadata({
      state: metadataState,
      classId,
      teacherName: payloadData?.teacher_name || '',
      teacherUserId: payloadData?.teacher_id,
    })
    if (ensured.changed) writeClassMetadataState(metadataState)
    return classId
  }
  let created
  try {
    created = await callKw(sessionId, 'sync.class', 'create', [[buildClassPayload(payloadData)]])
  } catch (err) {
    if (!hasThemeColorFieldError(err)) throw err
    created = await callKw(sessionId, 'sync.class', 'create', [[buildClassPayload(payloadData, false)]])
  }
  const classId = normalizeRecordId(created)
  const ensured = ensureClassMetadata({
    state: metadataState,
    classId,
    teacherName: payloadData?.teacher_name || '',
    teacherUserId: payloadData?.teacher_id,
  })
  if (ensured.changed) writeClassMetadataState(metadataState)
  return classId
}

const updateClass = async (id, data) => {
  let dbToUse = ODOO_DB
  try {
    await authenticate(ODOO_ADMIN_LOGIN, ODOO_ADMIN_PASSWORD)
  } catch {
    const found = await findWorkingDb()
    if (!found) throw new Error('No se encontro una base de datos valida en Odoo')
    dbToUse = found
  }
  const { sessionId } = await authenticate(ODOO_ADMIN_LOGIN, ODOO_ADMIN_PASSWORD, dbToUse)
  const payload = buildClassPayload(data)
  if (data?.imagen_file?.data) {
    const attId = await createAttachment(sessionId, data.imagen_file, 'sync.class', id)
    if (attId) payload.imagen_url = attachmentUrl(attId)
  }
  try {
    const updated = await callKw(sessionId, 'sync.class', 'write', [[id], payload])
    const metadataState = readClassMetadataState()
    const ensured = ensureClassMetadata({
      state: metadataState,
      classId: id,
      teacherName: data?.teacher_name,
      teacherUserId: data?.teacher_id,
    })
    if (ensured.changed) writeClassMetadataState(metadataState)
    return updated
  } catch (err) {
    if (!hasThemeColorFieldError(err)) throw err
    const fallbackPayload = { ...payload }
    delete fallbackPayload.theme_color
    const updated = await callKw(sessionId, 'sync.class', 'write', [[id], fallbackPayload])
    const metadataState = readClassMetadataState()
    const ensured = ensureClassMetadata({
      state: metadataState,
      classId: id,
      teacherName: data?.teacher_name,
      teacherUserId: data?.teacher_id,
    })
    if (ensured.changed) writeClassMetadataState(metadataState)
    return updated
  }
}

const deleteClass = async (id) => {
  let dbToUse = ODOO_DB
  try {
    await authenticate(ODOO_ADMIN_LOGIN, ODOO_ADMIN_PASSWORD)
  } catch {
    const found = await findWorkingDb()
    if (!found) throw new Error('No se encontro una base de datos valida en Odoo')
    dbToUse = found
  }
  const { sessionId } = await authenticate(ODOO_ADMIN_LOGIN, ODOO_ADMIN_PASSWORD, dbToUse)
  const deleted = await callKw(sessionId, 'sync.class', 'unlink', [[id]])
  const metadataState = readClassMetadataState()
  if (metadataState.byClassId && metadataState.byClassId[String(id)]) {
    delete metadataState.byClassId[String(id)]
    writeClassMetadataState(metadataState)
  }
  return deleted
}

const listModules = async (classId = null) => {
  let dbToUse = ODOO_DB
  try {
    await authenticate(ODOO_ADMIN_LOGIN, ODOO_ADMIN_PASSWORD)
  } catch {
    const found = await findWorkingDb()
    if (!found) throw new Error('No se encontro una base de datos valida en Odoo')
    dbToUse = found
  }
  const { sessionId } = await authenticate(ODOO_ADMIN_LOGIN, ODOO_ADMIN_PASSWORD, dbToUse)
  const domain = classId ? [['class_id', '=', classId]] : []
  const baseFields = ['id', 'name', 'descripcion', 'class_id']
  const fieldsWithThemeColor = [...baseFields, 'theme_color']
  const overrides = readModuleColorOverrides()
  let modules = []
  try {
    modules = await callKw(sessionId, 'sync.module', 'search_read', [domain, fieldsWithThemeColor])
  } catch (err) {
    if (!hasThemeColorFieldError(err)) throw err
    modules = await callKw(sessionId, 'sync.module', 'search_read', [domain, baseFields])
  }
  return (modules || []).map((item) => ({
    id: item.id,
    name: item.name,
    descripcion: item.descripcion || '',
    class_id: item.class_id?.[0] || null,
    class_name: item.class_id?.[1] || '',
    theme_color: normalizeThemeColor(readValidThemeColor(item?.theme_color) || readValidThemeColor(overrides[String(item.id)])),
  }))
}

const createModule = async (data) => {
  let dbToUse = ODOO_DB
  try {
    await authenticate(ODOO_ADMIN_LOGIN, ODOO_ADMIN_PASSWORD)
  } catch {
    const found = await findWorkingDb()
    if (!found) throw new Error('No se encontro una base de datos valida en Odoo')
    dbToUse = found
  }
  const { sessionId } = await authenticate(ODOO_ADMIN_LOGIN, ODOO_ADMIN_PASSWORD, dbToUse)
  let created
  try {
    created = await callKw(sessionId, 'sync.module', 'create', [[buildModuleCreatePayload(data)]])
  } catch (err) {
    if (!hasThemeColorFieldError(err)) throw err
    created = await callKw(sessionId, 'sync.module', 'create', [[buildModuleCreatePayload(data, false)]])
  }
  const moduleId = normalizeRecordId(created)
  if (data?.theme_color !== undefined) {
    saveModuleColorOverride(moduleId, data.theme_color)
  }
  return moduleId
}

const updateModule = async (id, data) => {
  let dbToUse = ODOO_DB
  try {
    await authenticate(ODOO_ADMIN_LOGIN, ODOO_ADMIN_PASSWORD)
  } catch {
    const found = await findWorkingDb()
    if (!found) throw new Error('No se encontro una base de datos valida en Odoo')
    dbToUse = found
  }
  const { sessionId } = await authenticate(ODOO_ADMIN_LOGIN, ODOO_ADMIN_PASSWORD, dbToUse)
  const payload = {}
  if (typeof data.name === 'string') payload.name = data.name
  if (data.descripcion !== undefined) payload.descripcion = data.descripcion || ''
  if (data.class_id !== undefined) payload.class_id = data.class_id
  if (data.theme_color !== undefined) payload.theme_color = normalizeThemeColor(data.theme_color)
  if (!Object.keys(payload).length) return true
  try {
    await callKw(sessionId, 'sync.module', 'write', [[id], payload])
  } catch (err) {
    if (!hasThemeColorFieldError(err)) throw err
    const fallbackPayload = { ...payload }
    delete fallbackPayload.theme_color
    await callKw(sessionId, 'sync.module', 'write', [[id], fallbackPayload])
    if (payload.theme_color !== undefined) {
      saveModuleColorOverride(id, payload.theme_color)
    }
    return true
  }
  if (payload.theme_color !== undefined) {
    saveModuleColorOverride(id, payload.theme_color)
  }
  return true
}

const deleteModule = async (id) => {
  let dbToUse = ODOO_DB
  try {
    await authenticate(ODOO_ADMIN_LOGIN, ODOO_ADMIN_PASSWORD)
  } catch {
    const found = await findWorkingDb()
    if (!found) throw new Error('No se encontro una base de datos valida en Odoo')
    dbToUse = found
  }
  const { sessionId } = await authenticate(ODOO_ADMIN_LOGIN, ODOO_ADMIN_PASSWORD, dbToUse)
  const deleted = await callKw(sessionId, 'sync.module', 'unlink', [[id]])
  deleteModuleColorOverride(id)
  return deleted
}

const listAssignments = async (classId, moduleId = null) => {
  let dbToUse = ODOO_DB
  try {
    await authenticate(ODOO_ADMIN_LOGIN, ODOO_ADMIN_PASSWORD)
  } catch {
    const found = await findWorkingDb()
    if (!found) throw new Error('No se encontro una base de datos valida en Odoo')
    dbToUse = found
  }
  const { sessionId } = await authenticate(ODOO_ADMIN_LOGIN, ODOO_ADMIN_PASSWORD, dbToUse)
  const domain = [['class_id', '=', classId]]
  const parsedModuleId = Number.parseInt(moduleId, 10)
  const fullFields = ['id', 'name', 'descripcion', 'comentarios', 'create_date', 'attachment_ids', 'class_id', 'module_id']
  const fallbackFields = ['id', 'name', 'create_date', 'class_id', 'module_id']
  let ids = []
  try {
    ids = await callKw(sessionId, 'sync.assignment', 'search', [domain])
  } catch (err) {
    const message = String(err?.message || '').toLowerCase()
    if (!message.includes('unhashable type')) throw err
    const fallbackIds = await callKw(sessionId, 'sync.assignment', 'search', [[]])
    ids = Array.isArray(fallbackIds) ? fallbackIds : []
  }
  const safeIds = Array.isArray(ids)
    ? ids.map((id) => Number.parseInt(id, 10)).filter((id) => Number.isInteger(id) && id > 0)
    : []
  const trabajos = []
  for (const assignmentId of safeIds) {
    try {
      const rows = await callKw(sessionId, 'sync.assignment', 'read', [[assignmentId], fullFields])
      if (Array.isArray(rows) && rows[0]) trabajos.push(rows[0])
      continue
    } catch {}
    try {
      const rows = await callKw(sessionId, 'sync.assignment', 'read', [[assignmentId], fallbackFields])
      if (Array.isArray(rows) && rows[0]) trabajos.push(rows[0])
    } catch {
      // Skip corrupted rows to keep class panel usable.
    }
  }

  const parsedClassId = Number.parseInt(classId, 10)
  const classScopedTrabajos = (trabajos || []).filter((item) => {
    const itemClassId = Array.isArray(item?.class_id) ? Number.parseInt(item.class_id[0], 10) : Number.parseInt(item?.class_id, 10)
    return Number.isInteger(parsedClassId) && Number.isInteger(itemClassId) ? itemClassId === parsedClassId : true
  })

  const filteredTrabajos = (Number.isInteger(parsedModuleId) && parsedModuleId > 0)
    ? classScopedTrabajos.filter((item) => {
      const itemModuleId = Array.isArray(item?.module_id) ? Number.parseInt(item.module_id[0], 10) : null
      return !Number.isInteger(itemModuleId) || itemModuleId <= 0 || itemModuleId === parsedModuleId
    })
    : classScopedTrabajos

  const toAttachmentIdList = (value) => {
    if (!Array.isArray(value)) return []
    return value.flatMap((entry) => {
      const normalized = normalizeRecordId(entry)
      const parsed = Number.parseInt(normalized, 10)
      return Number.isInteger(parsed) && parsed > 0 ? [parsed] : []
    })
  }

  const attachmentIds = [...new Set(filteredTrabajos.flatMap((t) => toAttachmentIdList(t.attachment_ids)))]
  let attachmentsById = {}
  if (attachmentIds.length) {
    try {
      const attachments = await callKw(sessionId, 'ir.attachment', 'read', [attachmentIds, ['id', 'name', 'mimetype']])
      attachmentsById = (attachments || []).reduce((acc, att) => {
        acc[att.id] = att
        return acc
      }, {})
    } catch {
      attachmentsById = {}
    }
  }

  return filteredTrabajos.map(t => ({
    id: t.id,
    name: t.name,
    descripcion: t.descripcion || '',
    comentarios: t.comentarios || '',
    create_date: t.create_date,
    class_id: t.class_id?.[0] || classId,
    module_id: t.module_id?.[0] || null,
    attachments: toAttachmentIdList(t.attachment_ids).map((id) => attachmentsById[id]).filter(Boolean),
  }))
}

const createAssignment = async (data) => {
  const classId = toPositiveIntFromAny(data?.class_id)
  if (!Number.isInteger(classId) || classId <= 0) {
    throw new Error('class_id invalido para crear tarea')
  }
  const moduleId = toPositiveIntFromAny(data?.module_id)
  const taskName = String(data?.name || '').trim()
  if (!taskName) {
    throw new Error('El nombre de la tarea es obligatorio')
  }

  let dbToUse = ODOO_DB
  try {
    await authenticate(ODOO_ADMIN_LOGIN, ODOO_ADMIN_PASSWORD)
  } catch {
    const found = await findWorkingDb()
    if (!found) throw new Error('No se encontro una base de datos valida en Odoo')
    dbToUse = found
  }
  const { sessionId } = await authenticate(ODOO_ADMIN_LOGIN, ODOO_ADMIN_PASSWORD, dbToUse)
  const fullPayload = {
    name: taskName,
    descripcion: toText(data.descripcion),
    comentarios: toText(data.comentarios),
    class_id: classId,
    module_id: Number.isInteger(moduleId) && moduleId > 0 ? moduleId : false,
  }
  const fallbackPayload = {
    name: taskName,
    class_id: classId,
  }
  let created
  try {
    created = await callKw(sessionId, 'sync.assignment', 'create', [fullPayload])
  } catch (err) {
    const message = String(err?.message || '').toLowerCase()
    if (!hasAssignmentFieldError(err) && !message.includes('unhashable type')) throw err
    try {
      created = await callKw(sessionId, 'sync.assignment', 'create', [fallbackPayload])
    } catch (fallbackErr) {
      const fallbackMsg = String(fallbackErr?.message || '')
      throw new Error(`No se pudo crear la tarea en Odoo. ${fallbackMsg || 'Error desconocido.'}`)
    }
  }
  const assignmentId = normalizeRecordId(created)

  const sanitizeAttachmentName = (value, index = 0) => {
    const raw = String(value || '').trim()
    const fallback = `archivo_${index + 1}`
    const safe = (raw || fallback)
      .replace(/[<>:"/\\|?*\u0000-\u001F]+/g, '_')
      .replace(/\s+/g, ' ')
      .trim()
    return safe || fallback
  }

  const normalizeAttachmentBase64 = (value) => {
    const raw = String(value || '').trim()
    if (!raw) return ''
    return raw.replace(/^data:.*;base64,/, '').replace(/\s+/g, '')
  }

  const archivos = Array.isArray(data.attachments) ? data.attachments : []
  if (archivos.length) {
    const attachmentIds = []
    for (let index = 0; index < archivos.length; index += 1) {
      const file = archivos[index]
      const datas = normalizeAttachmentBase64(file?.data)
      if (!datas) continue
      try {
        const attId = await callKw(sessionId, 'ir.attachment', 'create', [[{
          name: sanitizeAttachmentName(file?.name, index),
          datas,
          mimetype: file?.mimetype || 'application/octet-stream',
          res_model: 'sync.assignment',
          res_id: assignmentId,
        }]])
        const normalizedAttachmentId = normalizeRecordId(attId)
        if (Number.isInteger(normalizedAttachmentId) && normalizedAttachmentId > 0) {
          attachmentIds.push(normalizedAttachmentId)
        }
      } catch {
        // Keep the assignment creation resilient: ignore one-off attachment failures.
      }
    }
    if (attachmentIds.length) {
      try {
        await callKw(sessionId, 'sync.assignment', 'write', [[assignmentId], { attachment_ids: [[6, 0, attachmentIds]] }])
      } catch {
        // In some Odoo variants this explicit write can fail; attachments are already linked by res_model/res_id.
      }
    }
  }

  return assignmentId
}

const updateAssignment = async (id, data) => {
  let dbToUse = ODOO_DB
  try {
    await authenticate(ODOO_ADMIN_LOGIN, ODOO_ADMIN_PASSWORD)
  } catch {
    const found = await findWorkingDb()
    if (!found) throw new Error('No se encontro una base de datos valida en Odoo')
    dbToUse = found
  }
  const { sessionId } = await authenticate(ODOO_ADMIN_LOGIN, ODOO_ADMIN_PASSWORD, dbToUse)
  const payload = {
    name: data.name,
    descripcion: data.descripcion || '',
    comentarios: data.comentarios || '',
  }
  if (data.module_id !== undefined) {
    payload.module_id = data.module_id || false
  }
  try {
    await callKw(sessionId, 'sync.assignment', 'write', [[id], payload])
  } catch (err) {
    if (!hasAssignmentFieldError(err)) throw err
    const fallbackPayload = {}
    if (typeof data.name === 'string') fallbackPayload.name = data.name
    await callKw(sessionId, 'sync.assignment', 'write', [[id], fallbackPayload])
  }
  return true
}

const deleteAssignment = async (id) => {
  let dbToUse = ODOO_DB
  try {
    await authenticate(ODOO_ADMIN_LOGIN, ODOO_ADMIN_PASSWORD)
  } catch {
    const found = await findWorkingDb()
    if (!found) throw new Error('No se encontro una base de datos valida en Odoo')
    dbToUse = found
  }
  const { sessionId } = await authenticate(ODOO_ADMIN_LOGIN, ODOO_ADMIN_PASSWORD, dbToUse)
  return await callKw(sessionId, 'sync.assignment', 'unlink', [[id]])
}

const getAttachment = async (id) => {
  let dbToUse = ODOO_DB
  try {
    await authenticate(ODOO_ADMIN_LOGIN, ODOO_ADMIN_PASSWORD)
  } catch {
    const found = await findWorkingDb()
    if (!found) throw new Error('No se encontro una base de datos valida en Odoo')
    dbToUse = found
  }
  const { sessionId } = await authenticate(ODOO_ADMIN_LOGIN, ODOO_ADMIN_PASSWORD, dbToUse)
  const [attachment] = await callKw(
    sessionId,
    'ir.attachment',
    'read',
    [[id], ['id', 'name', 'mimetype', 'datas']],
    { context: { bin_size: false } }
  )
  if (!attachment) throw new Error('Archivo no encontrado')
  return attachment
}

const getUserAvatar = async (id) => {
  const { sessionId } = await getAdminSession()
  const [user] = await callKw(
    sessionId,
    'res.users',
    'read',
    [[id], ['id', 'image_1920']],
    { context: { bin_size: false } }
  )
  if (!user || !user.image_1920) return null
  return {
    name: `avatar-${id}.jpg`,
    mimetype: 'image/jpeg',
    datas: user.image_1920,
  }
}

const updateUserAvatar = async (id, file) => {
  const datas = normalizeBase64(file?.data)
  if (!datas) {
    throw new Error('Imagen de perfil invalida')
  }
  const { sessionId } = await getAdminSession()
  await callKw(sessionId, 'res.users', 'write', [[id], { image_1920: datas }])
  return true
}

const shouldUseIpopsaPublicFallback = (error) => {
  const message = String(error?.message || '').toLowerCase()
  return (
    message.includes('no se encontro una base de datos valida en odoo') ||
    message.includes('not allowed to access') ||
    message.includes('no group currently allows this operation') ||
    message.includes('access') ||
    message.includes('econnrefused') ||
    message.includes('enotfound') ||
    message.includes('timeout') ||
    message.includes('socket hang up')
  )
}

const fetchIpopsaTalleresFromPublicRoute = async () => {
  const res = await axios.get(`${ODOO_URL}/ipopsa/talleres`, {
    headers: { Accept: 'application/json' },
    timeout: 12000,
  })
  const rows = Array.isArray(res?.data) ? res.data : []
  return rows.map((item) => ({
    id: Number(item?.id) || 0,
    name: String(item?.name || '').trim(),
    active: true,
    maestro_id: null,
    maestro_name: String(item?.maestro_name || '').trim(),
    class_code: normalizeClassCode(item?.class_code),
  })).filter((item) => item.id > 0 && item.name)
}

const createIpopsaAplicacionFromPublicRoute = async (payload) => {
  const res = await axios.post(
    `${ODOO_URL}/ipopsa/aplicacion`,
    {
      jsonrpc: '2.0',
      method: 'call',
      params: payload,
      id: Date.now(),
    },
    {
      headers: { 'Content-Type': 'application/json' },
      timeout: 12000,
    }
  )

  const body = res?.data || {}
  if (body?.error) {
    throw new Error(body.error?.data?.message || 'Error en Odoo')
  }
  const result = body?.result || body
  if (result?.error) {
    throw new Error(result.error)
  }
  const createdId = normalizeRecordId(result?.id)
  if (!createdId) {
    throw new Error('No se pudo crear la solicitud en Odoo')
  }
  return createdId
}

const createIpopsaAplicacionDirect = async ({ nombre, apellido, edad, razones, tallerIds }) => {
  const { sessionId } = await getAdminSession()
  const created = await callKw(sessionId, 'ipopsa.aplicacion', 'create', [[{
    name: nombre,
    apellido,
    edad,
    razones,
    taller_ids: [[6, 0, tallerIds]],
  }]])
  return normalizeRecordId(created)
}

const listIpopsaTalleres = async () => {
  try {
    const talleres = await listClasses()
    return (talleres || []).map((item) => ({
      id: item.id,
      name: item.name,
      active: true,
      maestro_id: Number.isInteger(item?.teacher_user_id) ? item.teacher_user_id : null,
      maestro_name: item.teacher_name || '',
      class_code: normalizeClassCode(item.class_code),
    }))
  } catch (err) {
    if (!shouldUseIpopsaPublicFallback(err)) throw err
    return await fetchIpopsaTalleresFromPublicRoute()
  }
}

const createIpopsaAplicacion = async (data) => {
  const nombre = String(data?.nombre || '').trim()
  const apellido = String(data?.apellido || '').trim()
  const razones = String(data?.razones || '').trim()
  const edad = Number.parseInt(data?.edad, 10)
  const tallerIds = Array.isArray(data?.taller_ids)
    ? [...new Set(data.taller_ids.map((id) => Number.parseInt(id, 10)).filter((id) => Number.isInteger(id) && id > 0))]
    : []

  if (!nombre) throw new Error('El nombre es obligatorio')
  if (!apellido) throw new Error('El apellido es obligatorio')
  if (!Number.isInteger(edad) || edad <= 0) throw new Error('La edad debe ser un numero valido')
  if (!razones) throw new Error('Las razones son obligatorias')
  if (!tallerIds.length) throw new Error('Debes seleccionar al menos un taller')
  if (tallerIds.length > 3) throw new Error('Solo puedes seleccionar hasta 3 talleres')

  return await createIpopsaAplicacionFromPublicRoute({
    nombre,
    apellido,
    edad,
    razones,
    taller_ids: tallerIds,
  })
}

const COMMUNITY_FALLBACK_PATH = path.join(__dirname, '..', 'data', 'community-fallback.json')

const getCommunityFallbackDefaultState = () => ({
  posts: [],
  comments: [],
  nextPostId: 1,
  nextCommentId: 1,
})

const shouldUseCommunityFallback = (error) => {
  const message = String(error?.message || '').toLowerCase()
  return (
    !message ||
    message.includes('base de datos valida en odoo') ||
    message.includes('error en odoo') ||
    message.includes('community.post') ||
    message.includes('community.comment') ||
    message.includes('invalid field') ||
    message.includes('econnrefused') ||
    message.includes('enotfound') ||
    message.includes('timeout') ||
    message.includes('socket hang up')
  )
}

const normalizePositiveId = (value) => {
  const id = Number.parseInt(value, 10)
  return Number.isInteger(id) && id > 0 ? id : null
}

let communityCommentSupportsParentIdCache = null

const supportsCommunityCommentParentId = async (sessionId) => {
  if (communityCommentSupportsParentIdCache !== null) return communityCommentSupportsParentIdCache
  try {
    const fields = await callKw(sessionId, 'community.comment', 'fields_get', [], {})
    communityCommentSupportsParentIdCache = Boolean(fields && typeof fields === 'object' && fields.parent_id)
    return communityCommentSupportsParentIdCache
  } catch {
    communityCommentSupportsParentIdCache = false
    return false
  }
}

const readCommunityFallbackState = () => {
  try {
    if (!fs.existsSync(COMMUNITY_FALLBACK_PATH)) return getCommunityFallbackDefaultState()
    const raw = fs.readFileSync(COMMUNITY_FALLBACK_PATH, 'utf8')
    const parsed = JSON.parse(raw || '{}')
    const state = getCommunityFallbackDefaultState()
    if (Array.isArray(parsed?.posts)) state.posts = parsed.posts
    if (Array.isArray(parsed?.comments)) state.comments = parsed.comments
    if (Number.isInteger(parsed?.nextPostId) && parsed.nextPostId > 0) state.nextPostId = parsed.nextPostId
    if (Number.isInteger(parsed?.nextCommentId) && parsed.nextCommentId > 0) state.nextCommentId = parsed.nextCommentId
    return state
  } catch {
    return getCommunityFallbackDefaultState()
  }
}

const writeCommunityFallbackState = (state) => {
  const safeState = {
    posts: Array.isArray(state?.posts) ? state.posts : [],
    comments: Array.isArray(state?.comments) ? state.comments : [],
    nextPostId: Number.isInteger(state?.nextPostId) && state.nextPostId > 0 ? state.nextPostId : 1,
    nextCommentId: Number.isInteger(state?.nextCommentId) && state.nextCommentId > 0 ? state.nextCommentId : 1,
  }
  const dir = path.dirname(COMMUNITY_FALLBACK_PATH)
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(COMMUNITY_FALLBACK_PATH, JSON.stringify(safeState, null, 2), 'utf8')
}

const toCommunityPostResponse = (post, comments) => ({
  id: post.id,
  texto: post.texto,
  autor_id: post.autor_id || null,
  autor_name: post.autor_name || 'Anonimo',
  autor_avatar_url: post.autor_avatar_url || (post.autor_id ? `/api/auth/avatar/${post.autor_id}` : ''),
  likes: post.likes || 0,
  like_user_ids: Array.isArray(post.like_user_ids) ? post.like_user_ids : [],
  comment_count: (comments || []).filter((c) => c.post_id === post.id && !c.eliminado).length,
  create_date: post.create_date,
})

const resolveFallbackAuthorName = (userId) => {
  const id = normalizePositiveId(userId)
  return id ? `Usuario ${id}` : 'Anonimo'
}

const listCommunityPostsFallback = () => {
  const state = readCommunityFallbackState()
  const activePosts = (state.posts || [])
    .filter((post) => !post.eliminado)
    .sort((a, b) => new Date(b.create_date).getTime() - new Date(a.create_date).getTime())
  return activePosts.map((post) => toCommunityPostResponse(post, state.comments || []))
}

const createCommunityPostFallback = ({ userId, texto, autorName, autorAvatarUrl }) => {
  const trimmedText = String(texto || '').trim()
  if (!trimmedText) throw new Error('El texto es obligatorio')
  const authorId = normalizePositiveId(userId)
  if (!authorId) throw new Error('Usuario requerido')

  const state = readCommunityFallbackState()
  const id = state.nextPostId
  const now = new Date().toISOString()
  const post = {
    id,
    texto: trimmedText,
    autor_id: authorId,
    autor_name: String(autorName || '').trim() || resolveFallbackAuthorName(authorId),
    autor_avatar_url: String(autorAvatarUrl || '').trim() || `/api/auth/avatar/${authorId}`,
    likes: 0,
    like_user_ids: [],
    create_date: now,
    eliminado: false,
    razon_eliminacion: '',
  }
  state.posts.push(post)
  state.nextPostId += 1
  writeCommunityFallbackState(state)
  return toCommunityPostResponse(post, state.comments || [])
}

const updateCommunityPostFallback = ({ postId, userId, texto }) => {
  const targetPostId = normalizePositiveId(postId)
  const targetUserId = normalizePositiveId(userId)
  const trimmedText = String(texto || '').trim()
  if (!targetPostId) throw new Error('Publicacion invalida')
  if (!targetUserId) throw new Error('Usuario requerido')
  if (!trimmedText) throw new Error('El texto es obligatorio')

  const state = readCommunityFallbackState()
  const post = (state.posts || []).find((item) => item.id === targetPostId && !item.eliminado)
  if (!post) throw new Error('Publicacion no encontrada')
  if (Number(post.autor_id) !== Number(targetUserId)) throw new Error('No puedes editar esta publicacion')
  post.texto = trimmedText
  writeCommunityFallbackState(state)
  return toCommunityPostResponse(post, state.comments || [])
}

const deleteOwnPostFallback = ({ postId, userId }) => {
  const targetPostId = normalizePositiveId(postId)
  const targetUserId = normalizePositiveId(userId)
  if (!targetPostId) throw new Error('Publicacion invalida')
  if (!targetUserId) throw new Error('Usuario requerido')

  const state = readCommunityFallbackState()
  const post = (state.posts || []).find((item) => item.id === targetPostId && !item.eliminado)
  if (!post) throw new Error('Publicacion no encontrada')
  if (Number(post.autor_id) !== Number(targetUserId)) throw new Error('No puedes eliminar esta publicacion')
  post.eliminado = true
  post.razon_eliminacion = 'eliminado por el autor'
  writeCommunityFallbackState(state)
  return true
}

const togglePostLikeFallback = (postId, userId) => {
  const targetPostId = normalizePositiveId(postId)
  const targetUserId = normalizePositiveId(userId)
  if (!targetPostId) throw new Error('Publicacion invalida')
  if (!targetUserId) throw new Error('Usuario requerido')

  const state = readCommunityFallbackState()
  const post = (state.posts || []).find((item) => item.id === targetPostId && !item.eliminado)
  if (!post) throw new Error('Publicacion no encontrada')

  const likedUsers = Array.isArray(post.like_user_ids) ? post.like_user_ids : []
  const hasLiked = likedUsers.includes(targetUserId)
  post.like_user_ids = hasLiked ? likedUsers.filter((id) => id !== targetUserId) : [...likedUsers, targetUserId]
  post.likes = post.like_user_ids.length
  writeCommunityFallbackState(state)
  return { liked: !hasLiked, likes: post.likes }
}

const listCommentsFallback = (postId) => {
  const targetPostId = normalizePositiveId(postId)
  if (!targetPostId) throw new Error('Publicacion invalida')
  const state = readCommunityFallbackState()
  return (state.comments || [])
    .filter((item) => item.post_id === targetPostId && !item.eliminado)
    .map((item) => ({
      id: item.id,
      texto: item.texto,
      autor_id: item.autor_id || null,
      autor_name: item.autor_name || 'Anonimo',
      autor_avatar_url: item.autor_avatar_url || (item.autor_id ? `/api/auth/avatar/${item.autor_id}` : ''),
      create_date: item.create_date,
      parent_comment_id: normalizePositiveId(item.parent_comment_id) || null,
    }))
}

const createCommentFallback = ({ postId, userId, texto, autorName, autorAvatarUrl, parentCommentId }) => {
  const targetPostId = normalizePositiveId(postId)
  const targetUserId = normalizePositiveId(userId)
  const targetParentCommentId = normalizePositiveId(parentCommentId)
  const trimmedText = String(texto || '').trim()
  if (!targetPostId) throw new Error('Publicacion invalida')
  if (!targetUserId) throw new Error('Usuario requerido')
  if (!trimmedText) throw new Error('El comentario no puede estar vacio')

  const state = readCommunityFallbackState()
  const post = (state.posts || []).find((item) => item.id === targetPostId && !item.eliminado)
  if (!post) throw new Error('Publicacion no encontrada')
  if (targetParentCommentId) {
    const parentComment = (state.comments || []).find((item) => item.id === targetParentCommentId && !item.eliminado)
    if (!parentComment || parentComment.post_id !== targetPostId) {
      throw new Error('Comentario padre no encontrado')
    }
  }

  const id = state.nextCommentId
  const now = new Date().toISOString()
  const comment = {
    id,
    post_id: targetPostId,
    parent_comment_id: targetParentCommentId || null,
    texto: trimmedText,
    autor_id: targetUserId,
    autor_name: String(autorName || '').trim() || resolveFallbackAuthorName(targetUserId),
    autor_avatar_url: String(autorAvatarUrl || '').trim() || `/api/auth/avatar/${targetUserId}`,
    create_date: now,
    eliminado: false,
    razon_eliminacion: '',
  }
  state.comments.push(comment)
  state.nextCommentId += 1
  writeCommunityFallbackState(state)
  return {
    id: comment.id,
    texto: comment.texto,
    autor_id: comment.autor_id,
    autor_name: comment.autor_name,
    autor_avatar_url: comment.autor_avatar_url || `/api/auth/avatar/${comment.autor_id}`,
    create_date: comment.create_date,
    parent_comment_id: normalizePositiveId(comment.parent_comment_id) || null,
  }
}

const updateCommentFallback = ({ postId, commentId, userId, texto }) => {
  const targetPostId = normalizePositiveId(postId)
  const targetCommentId = normalizePositiveId(commentId)
  const targetUserId = normalizePositiveId(userId)
  const trimmedText = String(texto || '').trim()
  if (!targetPostId) throw new Error('Publicacion invalida')
  if (!targetCommentId) throw new Error('Comentario invalido')
  if (!targetUserId) throw new Error('Usuario requerido')
  if (!trimmedText) throw new Error('El comentario no puede estar vacio')

  const state = readCommunityFallbackState()
  const comment = (state.comments || []).find((item) => item.id === targetCommentId && !item.eliminado)
  if (!comment || comment.post_id !== targetPostId) throw new Error('Comentario no encontrado')
  if (comment.autor_id !== targetUserId) throw new Error('No puedes editar este comentario')

  comment.texto = trimmedText
  writeCommunityFallbackState(state)
  return {
    id: comment.id,
    texto: comment.texto,
    autor_id: comment.autor_id,
    autor_name: comment.autor_name || 'Anonimo',
    autor_avatar_url: comment.autor_avatar_url || `/api/auth/avatar/${comment.autor_id}`,
    create_date: comment.create_date,
    parent_comment_id: normalizePositiveId(comment.parent_comment_id) || null,
  }
}

const deleteOwnCommentFallback = ({ postId, commentId, userId }) => {
  const targetPostId = normalizePositiveId(postId)
  const targetCommentId = normalizePositiveId(commentId)
  const targetUserId = normalizePositiveId(userId)
  if (!targetPostId) throw new Error('Publicacion invalida')
  if (!targetCommentId) throw new Error('Comentario invalido')
  if (!targetUserId) throw new Error('Usuario requerido')

  const state = readCommunityFallbackState()
  const comment = (state.comments || []).find((item) => item.id === targetCommentId && !item.eliminado)
  if (!comment || comment.post_id !== targetPostId) throw new Error('Comentario no encontrado')
  if (comment.autor_id !== targetUserId) throw new Error('No puedes eliminar este comentario')
  comment.eliminado = true
  comment.razon_eliminacion = 'eliminado por el autor'
  writeCommunityFallbackState(state)
  return true
}

const deletePostModeratorFallback = (postId, razon) => {
  const targetPostId = normalizePositiveId(postId)
  const reason = String(razon || '').trim()
  if (!targetPostId) throw new Error('Publicacion invalida')
  if (!reason) throw new Error('La razon es obligatoria')

  const state = readCommunityFallbackState()
  const post = (state.posts || []).find((item) => item.id === targetPostId && !item.eliminado)
  if (!post) throw new Error('Publicacion no encontrada')
  post.eliminado = true
  post.razon_eliminacion = reason
  writeCommunityFallbackState(state)
}

const deleteCommentModeratorFallback = (commentId, razon) => {
  const targetCommentId = normalizePositiveId(commentId)
  const reason = String(razon || '').trim()
  if (!targetCommentId) throw new Error('Comentario invalido')
  if (!reason) throw new Error('La razon es obligatoria')

  const state = readCommunityFallbackState()
  const comment = (state.comments || []).find((item) => item.id === targetCommentId && !item.eliminado)
  if (!comment) throw new Error('Comentario no encontrado')
  comment.eliminado = true
  comment.razon_eliminacion = reason
  writeCommunityFallbackState(state)
}

const listCommunityPosts = async () => {
  try {
    const { sessionId } = await getAdminSession()
    const posts = await callKw(sessionId, 'community.post', 'search_read', [
      [['eliminado', '=', false]],
      ['id', 'texto', 'autor_id', 'likes', 'like_user_ids', 'create_date', 'comment_ids']
    ])
    return (posts || []).map((p) => ({
      id: p.id,
      texto: p.texto,
      autor_id: p.autor_id?.[0] || null,
      autor_name: p.autor_id?.[1] || 'Anonimo',
      autor_avatar_url: p.autor_id?.[0] ? `/api/auth/avatar/${p.autor_id[0]}` : '',
      likes: p.likes || 0,
      like_user_ids: p.like_user_ids || [],
      comment_count: (p.comment_ids || []).length,
      create_date: p.create_date,
    }))
  } catch (err) {
    if (!shouldUseCommunityFallback(err)) throw err
    return listCommunityPostsFallback()
  }
}

const createCommunityPost = async ({ userId, texto, autorName, autorAvatarUrl }) => {
  if (!texto?.trim()) throw new Error('El texto es obligatorio')
  if (!userId) throw new Error('Usuario requerido')
  try {
    const { sessionId } = await getAdminSession()
    const id = await callKw(sessionId, 'community.post', 'create', [[{
      autor_id: userId,
      texto: texto.trim(),
    }]])
    const postId = normalizeRecordId(id)
    const [post] = await callKw(sessionId, 'community.post', 'read', [
      [postId], ['id', 'texto', 'autor_id', 'likes', 'create_date']
    ])
    return {
      id: post.id,
      texto: post.texto,
      autor_id: post.autor_id?.[0] || null,
      autor_name: post.autor_id?.[1] || 'Anonimo',
      autor_avatar_url: post.autor_id?.[0] ? `/api/auth/avatar/${post.autor_id[0]}` : '',
      likes: 0,
      like_user_ids: [],
      comment_count: 0,
      create_date: post.create_date,
    }
  } catch (err) {
    if (!shouldUseCommunityFallback(err)) throw err
    return createCommunityPostFallback({ userId, texto, autorName, autorAvatarUrl })
  }
}

const updateCommunityPost = async ({ postId, userId, texto }) => {
  const trimmedText = String(texto || '').trim()
  if (!trimmedText) throw new Error('El texto es obligatorio')
  if (!userId) throw new Error('Usuario requerido')
  try {
    const { sessionId } = await getAdminSession()
    const [post] = await callKw(sessionId, 'community.post', 'read', [
      [postId], ['id', 'texto', 'autor_id', 'likes', 'like_user_ids', 'create_date', 'comment_ids']
    ])
    if (!post || !post.id) throw new Error('Publicacion no encontrada')
    if (Number(post.autor_id?.[0] || 0) !== Number(userId)) throw new Error('No puedes editar esta publicacion')

    await callKw(sessionId, 'community.post', 'write', [[postId], { texto: trimmedText }])
    const [updated] = await callKw(sessionId, 'community.post', 'read', [
      [postId], ['id', 'texto', 'autor_id', 'likes', 'like_user_ids', 'create_date', 'comment_ids']
    ])
    return {
      id: updated.id,
      texto: updated.texto,
      autor_id: updated.autor_id?.[0] || null,
      autor_name: updated.autor_id?.[1] || 'Anonimo',
      autor_avatar_url: updated.autor_id?.[0] ? `/api/auth/avatar/${updated.autor_id[0]}` : '',
      likes: updated.likes || 0,
      like_user_ids: updated.like_user_ids || [],
      comment_count: (updated.comment_ids || []).length,
      create_date: updated.create_date,
    }
  } catch (err) {
    if (!shouldUseCommunityFallback(err)) throw err
    return updateCommunityPostFallback({ postId, userId, texto })
  }
}

const deleteOwnPost = async ({ postId, userId }) => {
  if (!userId) throw new Error('Usuario requerido')
  try {
    const { sessionId } = await getAdminSession()
    const [post] = await callKw(sessionId, 'community.post', 'read', [
      [postId], ['id', 'autor_id']
    ])
    if (!post || !post.id) throw new Error('Publicacion no encontrada')
    if (Number(post.autor_id?.[0] || 0) !== Number(userId)) throw new Error('No puedes eliminar esta publicacion')

    await callKw(sessionId, 'community.post', 'write', [[postId], {
      eliminado: true,
      razon_eliminacion: 'eliminado por el autor',
    }])
    return true
  } catch (err) {
    if (!shouldUseCommunityFallback(err)) throw err
    return deleteOwnPostFallback({ postId, userId })
  }
}

const togglePostLike = async (postId, userId) => {
  try {
    const { sessionId } = await getAdminSession()
    const [post] = await callKw(sessionId, 'community.post', 'read', [
      [postId], ['like_user_ids', 'likes']
    ])
    const likedUsers = post.like_user_ids || []
    const hasLiked = likedUsers.includes(userId)
    if (hasLiked) {
      await callKw(sessionId, 'community.post', 'write', [[postId], {
        like_user_ids: [[3, userId]],
        likes: Math.max(0, (post.likes || 0) - 1),
      }])
    } else {
      await callKw(sessionId, 'community.post', 'write', [[postId], {
        like_user_ids: [[4, userId]],
        likes: (post.likes || 0) + 1,
      }])
    }
    return { liked: !hasLiked, likes: hasLiked ? Math.max(0, (post.likes || 0) - 1) : (post.likes || 0) + 1 }
  } catch (err) {
    if (!shouldUseCommunityFallback(err)) throw err
    return togglePostLikeFallback(postId, userId)
  }
}

const listComments = async (postId) => {
  try {
    const { sessionId } = await getAdminSession()
    const hasParentField = await supportsCommunityCommentParentId(sessionId)
    const fields = hasParentField
      ? ['id', 'texto', 'autor_id', 'create_date', 'parent_id']
      : ['id', 'texto', 'autor_id', 'create_date']
    const comments = await callKw(sessionId, 'community.comment', 'search_read', [
      [['post_id', '=', postId], ['eliminado', '=', false]],
      fields
    ])
    return (comments || []).map((c) => ({
      id: c.id,
      texto: c.texto,
      autor_id: c.autor_id?.[0] || null,
      autor_name: c.autor_id?.[1] || 'Anonimo',
      autor_avatar_url: c.autor_id?.[0] ? `/api/auth/avatar/${c.autor_id[0]}` : '',
      create_date: c.create_date,
      parent_comment_id: hasParentField ? normalizePositiveId(c.parent_id?.[0]) : null,
    }))
  } catch (err) {
    if (!shouldUseCommunityFallback(err)) throw err
    return listCommentsFallback(postId)
  }
}

const createComment = async ({ postId, userId, texto, autorName, autorAvatarUrl, parentCommentId }) => {
  if (!texto?.trim()) throw new Error('El comentario no puede estar vacio')
  try {
    const { sessionId } = await getAdminSession()
    const hasParentField = await supportsCommunityCommentParentId(sessionId)
    const targetParentCommentId = normalizePositiveId(parentCommentId)
    const payload = {
      post_id: postId,
      autor_id: userId,
      texto: texto.trim(),
    }
    if (hasParentField && targetParentCommentId) {
      payload.parent_id = targetParentCommentId
    }
    const id = await callKw(sessionId, 'community.comment', 'create', [[payload]])
    const commentId = normalizeRecordId(id)
    const fields = hasParentField
      ? ['id', 'texto', 'autor_id', 'create_date', 'parent_id']
      : ['id', 'texto', 'autor_id', 'create_date']
    const [c] = await callKw(sessionId, 'community.comment', 'read', [
      [commentId], fields
    ])
    return {
      id: c.id,
      texto: c.texto,
      autor_id: c.autor_id?.[0] || null,
      autor_name: c.autor_id?.[1] || 'Anonimo',
      autor_avatar_url: c.autor_id?.[0] ? `/api/auth/avatar/${c.autor_id[0]}` : '',
      create_date: c.create_date,
      parent_comment_id: hasParentField ? normalizePositiveId(c.parent_id?.[0]) : null,
    }
  } catch (err) {
    if (!shouldUseCommunityFallback(err)) throw err
    return createCommentFallback({ postId, userId, texto, autorName, autorAvatarUrl, parentCommentId })
  }
}

const updateComment = async ({ postId, commentId, userId, texto }) => {
  const trimmedText = String(texto || '').trim()
  if (!trimmedText) throw new Error('El comentario no puede estar vacio')
  if (!userId) throw new Error('Usuario requerido')
  try {
    const { sessionId } = await getAdminSession()
    const hasParentField = await supportsCommunityCommentParentId(sessionId)
    const readFields = hasParentField
      ? ['id', 'post_id', 'autor_id', 'texto', 'create_date', 'parent_id']
      : ['id', 'post_id', 'autor_id', 'texto', 'create_date']
    const [comment] = await callKw(sessionId, 'community.comment', 'read', [
      [commentId], readFields
    ])
    if (!comment || !comment.id) throw new Error('Comentario no encontrado')
    if (Number(comment.post_id?.[0] || 0) !== Number(postId)) throw new Error('Comentario no encontrado')
    if (Number(comment.autor_id?.[0] || 0) !== Number(userId)) throw new Error('No puedes editar este comentario')

    await callKw(sessionId, 'community.comment', 'write', [[commentId], { texto: trimmedText }])
    const [updated] = await callKw(sessionId, 'community.comment', 'read', [
      [commentId], hasParentField
        ? ['id', 'texto', 'autor_id', 'create_date', 'parent_id']
        : ['id', 'texto', 'autor_id', 'create_date']
    ])
    return {
      id: updated.id,
      texto: updated.texto,
      autor_id: updated.autor_id?.[0] || null,
      autor_name: updated.autor_id?.[1] || 'Anonimo',
      autor_avatar_url: updated.autor_id?.[0] ? `/api/auth/avatar/${updated.autor_id[0]}` : '',
      create_date: updated.create_date,
      parent_comment_id: hasParentField ? normalizePositiveId(updated.parent_id?.[0]) : null,
    }
  } catch (err) {
    if (!shouldUseCommunityFallback(err)) throw err
    return updateCommentFallback({ postId, commentId, userId, texto })
  }
}

const deleteOwnComment = async ({ postId, commentId, userId }) => {
  if (!userId) throw new Error('Usuario requerido')
  try {
    const { sessionId } = await getAdminSession()
    const [comment] = await callKw(sessionId, 'community.comment', 'read', [
      [commentId], ['id', 'post_id', 'autor_id']
    ])
    if (!comment || !comment.id) throw new Error('Comentario no encontrado')
    if (Number(comment.post_id?.[0] || 0) !== Number(postId)) throw new Error('Comentario no encontrado')
    if (Number(comment.autor_id?.[0] || 0) !== Number(userId)) throw new Error('No puedes eliminar este comentario')
    await callKw(sessionId, 'community.comment', 'write', [[commentId], {
      eliminado: true,
      razon_eliminacion: 'eliminado por el autor',
    }])
    return true
  } catch (err) {
    if (!shouldUseCommunityFallback(err)) throw err
    return deleteOwnCommentFallback({ postId, commentId, userId })
  }
}

const deletePostModerator = async (postId, razon) => {
  if (!razon?.trim()) throw new Error('La razon es obligatoria')
  try {
    const { sessionId } = await getAdminSession()
    const [post] = await callKw(sessionId, 'community.post', 'read', [
      [postId], ['autor_id', 'texto']
    ])
    const autorId = post?.autor_id?.[0]
    if (autorId) {
      const [autor] = await callKw(sessionId, 'res.users', 'read', [[autorId], ['email', 'name']])
      if (autor?.email) {
        await callKw(sessionId, 'mail.mail', 'create', [[{
          subject: 'Tu publicacion fue eliminada',
          body_html: `<p>Hola ${autor.name},</p><p>Tu publicacion fue eliminada por la siguiente razon:</p><blockquote>${razon}</blockquote>`,
          email_to: autor.email,
        }]])
        await callKw(sessionId, 'mail.mail', 'send', [[]])
      }
    }
    await callKw(sessionId, 'community.post', 'write', [[postId], {
      eliminado: true,
      razon_eliminacion: razon.trim(),
    }])
  } catch (err) {
    if (!shouldUseCommunityFallback(err)) throw err
    deletePostModeratorFallback(postId, razon)
  }
}

const deleteCommentModerator = async (commentId, razon) => {
  if (!razon?.trim()) throw new Error('La razon es obligatoria')
  try {
    const { sessionId } = await getAdminSession()
    const [comment] = await callKw(sessionId, 'community.comment', 'read', [
      [commentId], ['autor_id', 'texto']
    ])
    const autorId = comment?.autor_id?.[0]
    if (autorId) {
      const [autor] = await callKw(sessionId, 'res.users', 'read', [[autorId], ['email', 'name']])
      if (autor?.email) {
        await callKw(sessionId, 'mail.mail', 'create', [[{
          subject: 'Tu comentario fue eliminado',
          body_html: `<p>Hola ${autor.name},</p><p>Tu comentario fue eliminado por la siguiente razon:</p><blockquote>${razon}</blockquote>`,
          email_to: autor.email,
        }]])
        await callKw(sessionId, 'mail.mail', 'send', [[]])
      }
    }
    await callKw(sessionId, 'community.comment', 'write', [[commentId], {
      eliminado: true,
      razon_eliminacion: razon.trim(),
    }])
  } catch (err) {
    if (!shouldUseCommunityFallback(err)) throw err
    deleteCommentModeratorFallback(commentId, razon)
  }
}

let mailModelAvailableCache = null

const hasModelAvailable = async (sessionId, modelName) => {
  const count = await callKw(sessionId, 'ir.model', 'search_count', [[['model', '=', modelName]]])
  return Number(count || 0) > 0
}

const ensureMailModelAvailable = async (sessionId) => {
  if (mailModelAvailableCache !== null) return mailModelAvailableCache
  try {
    mailModelAvailableCache = await hasModelAvailable(sessionId, 'mail.mail')
  } catch {
    mailModelAvailableCache = false
  }
  return mailModelAvailableCache
}

const getSmtpConfig = () => {
  const host = String(process.env.SMTP_HOST || 'smtp.gmail.com').trim()
  const port = Number.parseInt(process.env.SMTP_PORT || '465', 10)
  const secureEnv = String(process.env.SMTP_SECURE || '').trim().toLowerCase()
  const secure = secureEnv ? secureEnv === 'true' : port === 465
  const user = String(process.env.SMTP_USER || process.env.GMAIL_USER || '').trim()
  const pass = String(process.env.SMTP_PASS || process.env.GMAIL_APP_PASSWORD || '').trim()
  const from = String(process.env.SMTP_FROM || user || '').trim()
  return {
    host,
    port: Number.isInteger(port) && port > 0 ? port : 465,
    secure,
    user,
    pass,
    from,
  }
}

const canUseSmtpFallback = () => {
  const smtp = getSmtpConfig()
  return Boolean(smtp.user && smtp.pass && smtp.from)
}

const sendViaSmtp = async ({ to, subject, html }) => {
  const smtp = getSmtpConfig()
  if (!smtp.user || !smtp.pass || !smtp.from) {
    throw new Error('SMTP no configurado')
  }

  const transporter = nodemailer.createTransport({
    host: smtp.host,
    port: smtp.port,
    secure: smtp.secure,
    auth: {
      user: smtp.user,
      pass: smtp.pass,
    },
  })

  await transporter.sendMail({
    from: smtp.from,
    to,
    subject,
    html,
  })
}

const sendEmailNotification = async ({ to, subject, html }) => {
  const emailTo = String(to || '').trim()
  const emailSubject = String(subject || '').trim()
  const bodyHtml = String(html || '').trim()
  if (!emailTo) throw new Error('Correo de destino requerido')
  if (!emailSubject) throw new Error('Asunto requerido')
  if (!bodyHtml) throw new Error('Contenido de correo requerido')

  let odooError = ''
  try {
    const { sessionId } = await getAdminSession()
    const hasMailModel = await ensureMailModelAvailable(sessionId)
    if (!hasMailModel) {
      throw new Error('Odoo no tiene habilitado el modelo mail.mail.')
    }
    const created = await callKw(sessionId, 'mail.mail', 'create', [[{
      subject: emailSubject,
      body_html: bodyHtml,
      email_to: emailTo,
    }]])
    const mailId = normalizeRecordId(created)
    await callKw(sessionId, 'mail.mail', 'send', [[mailId]])
    return mailId
  } catch (error) {
    odooError = String(error?.message || '').trim()
  }

  if (canUseSmtpFallback()) {
    try {
      await sendViaSmtp({
        to: emailTo,
        subject: emailSubject,
        html: bodyHtml,
      })
      return 'smtp-sent'
    } catch (smtpError) {
      const smtpDetails = String(smtpError?.message || '').trim()
      throw new Error(`No se pudo enviar por Odoo ni SMTP. Odoo: ${odooError || 'sin detalle'}. SMTP: ${smtpDetails || 'sin detalle'}`)
    }
  }

  throw new Error(`No se pudo enviar por Odoo (${odooError || 'sin detalle'}) y no hay SMTP configurado. Define SMTP_USER y SMTP_PASS (o GMAIL_USER y GMAIL_APP_PASSWORD).`)
}
module.exports = {
  loginUser,
  registerUser,
  listTeacherUsers,
  listClasses,
  createClass,
  updateClass,
  deleteClass,
  listModules,
  createModule,
  updateModule,
  deleteModule,
  listAssignments,
  createAssignment,
  updateAssignment,
  deleteAssignment,
  getAttachment,
  getUserAvatar,
  updateUserAvatar,
  listIpopsaTalleres,
  createIpopsaAplicacion,
  listCommunityPosts,
  createCommunityPost,
  updateCommunityPost,
  deleteOwnPost,
  togglePostLike,
  listComments,
  createComment,
  updateComment,
  deleteOwnComment,
  deletePostModerator,
  deleteCommentModerator,
  sendEmailNotification,
  getProjectWorkspace,
  saveProjectWorkspace,
  listClassResources,
  createClassResource,
  deleteClassResource,
  getUserEmailAndNameById,
}


const express = require('express')
const fs = require('fs')
const path = require('path')
const {
  listIpopsaTalleres,
  createIpopsaAplicacion,
  sendEmailNotification,
} = require('../services/odoo')

const router = express.Router()

const ADMISSIONS_STATE_PATH = path.join(__dirname, '..', 'data', 'admissions-workflow.json')
const MAX_TALLERES = 3

const getDefaultState = () => ({ admissions: [], nextId: 1 })

const readState = () => {
  try {
    if (!fs.existsSync(ADMISSIONS_STATE_PATH)) return getDefaultState()
    const raw = fs.readFileSync(ADMISSIONS_STATE_PATH, 'utf8')
    const parsed = JSON.parse(raw || '{}')
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return getDefaultState()
    const admissions = Array.isArray(parsed.admissions) ? parsed.admissions : []
    const nextId = Number.isInteger(parsed.nextId) && parsed.nextId > 0 ? parsed.nextId : 1
    return { admissions, nextId }
  } catch { return getDefaultState() }
}

const writeState = (state) => {
  const safeState = state && typeof state === 'object' ? state : getDefaultState()
  const dir = path.dirname(ADMISSIONS_STATE_PATH)
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(ADMISSIONS_STATE_PATH, JSON.stringify(safeState, null, 2), 'utf8')
}

const normalizeText = (value) => String(value || '').trim()
const normalizeEmail = (value) => normalizeText(value).toLowerCase()
const normalizeDecision = (value) => {
  const parsed = normalizeText(value).toLowerCase()
  if (parsed === 'accepted' || parsed === 'rejected' || parsed === 'pending') return parsed
  return 'pending'
}
const normalizePositiveInt = (value) => {
  const parsed = Number.parseInt(value, 10)
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null
}
const normalizeTeacherName = (value) => normalizeText(value).toLowerCase()
const matchesTeacherName = (left, right) => normalizeTeacherName(left) && normalizeTeacherName(left) === normalizeTeacherName(right)
const randomCodePart = () => Math.random().toString(36).substring(2, 8).toUpperCase()
const generateStudentCode = () => `#IP-${randomCodePart()}`
const toClassCode = (tallerId) => `CLASE-${String(normalizePositiveInt(tallerId) || 0).padStart(3, '0')}`
const parseTallerIds = (rawIds) => {
  if (!Array.isArray(rawIds)) return []
  return [...new Set(rawIds.map((id) => normalizePositiveInt(id)).filter((id) => Number.isInteger(id) && id > 0))]
}
const getAcceptedChoices = (admission) => (admission?.choices || []).filter((c) => normalizeDecision(c?.decision) === 'accepted')
const getRejectedCount = (admission) => (admission?.choices || []).filter((c) => normalizeDecision(c?.decision) === 'rejected').length
const getDecidedCount = (admission) => (admission?.choices || []).filter((c) => normalizeDecision(c?.decision) !== 'pending').length

const computeAdmissionStatus = (admission) => {
  const total = Array.isArray(admission?.choices) ? admission.choices.length : 0
  if (total <= 0) return 'pending_review'
  const decided = getDecidedCount(admission)
  if (decided < total) return 'pending_review'
  const accepted = getAcceptedChoices(admission)
  if (accepted.length <= 0) return 'rejected'
  if (accepted.length === 1) return 'accepted'
  const finalTallerId = normalizePositiveInt(admission?.final_taller_id)
  if (finalTallerId && accepted.some((c) => c.taller_id === finalTallerId)) return 'accepted'
  return 'choice_required'
}

const resolveChosenChoice = (admission) => {
  const accepted = getAcceptedChoices(admission)
  if (accepted.length === 1) return accepted[0]
  const finalTallerId = normalizePositiveInt(admission?.final_taller_id)
  if (!finalTallerId) return null
  return accepted.find((c) => c.taller_id === finalTallerId) || null
}

const canTeacherDecideChoice = ({ role, teacherName, choice }) => {
  const normalizedRole = normalizeText(role).toLowerCase()
  if (normalizedRole === 'director') return false
  return matchesTeacherName(choice?.maestro_name, teacherName)
}

const toAdmissionResponse = (admission, { role = '', teacherName = '' } = {}) => {
  const status = computeAdmissionStatus(admission)
  const acceptedChoices = getAcceptedChoices(admission)
  const chosenChoice = resolveChosenChoice(admission)
  const classCode = chosenChoice ? (normalizeText(chosenChoice.class_code) || toClassCode(chosenChoice.taller_id)) : ''
  const decidedCount = getDecidedCount(admission)
  const totalChoices = Array.isArray(admission?.choices) ? admission.choices.length : 0
  return {
    id: admission.id,
    odoo_application_id: admission.odoo_application_id || null,
    nombre: admission.nombre,
    apellido: admission.apellido,
    edad: admission.edad,
    razones: admission.razones,
    email: admission.email,
    student_code: admission.student_code || '',
    status,
    decided_count: decidedCount,
    pending_count: Math.max(totalChoices - decidedCount, 0),
    rejected_count: getRejectedCount(admission),
    accepted_count: acceptedChoices.length,
    class_code: classCode,
    created_at: admission.created_at,
    updated_at: admission.updated_at,
    choices: (admission.choices || []).map((choice) => ({
      taller_id: choice.taller_id,
      taller_name: choice.taller_name,
      maestro_name: choice.maestro_name || '',
      decision: normalizeDecision(choice.decision),
      decided_at: choice.decided_at || null,
      can_decide: normalizeDecision(choice.decision) === 'pending' && canTeacherDecideChoice({ role, teacherName, choice }),
    })),
    accepted_options: status === 'choice_required'
      ? acceptedChoices.map((c) => ({
        taller_id: c.taller_id,
        taller_name: c.taller_name,
        maestro_name: c.maestro_name || '',
        class_code: normalizeText(c.class_code) || toClassCode(c.taller_id),
      }))
      : [],
  }
}

// ─── Email Templates ──────────────────────────────────────────────────────────

const buildBaseStudentEmail = (contentHtml) => `
<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>Task Line</title>
</head>
<body style="margin:0;padding:0;background-color:#0f1923;font-family:Georgia,serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#0f1923;padding:40px 16px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">
        <tr>
          <td style="background:linear-gradient(135deg,#1A2332 0%,#0f2030 100%);border-radius:12px 12px 0 0;padding:36px 40px 28px;border-bottom:2px solid #1A9D87;">
            <table width="100%" cellpadding="0" cellspacing="0"><tr>
              <td>
                <span style="font-family:Georgia,serif;font-size:28px;font-weight:700;color:#CBD5E1;">Task</span>
                <span style="font-family:Georgia,serif;font-size:28px;font-weight:700;color:#1A9D87;"> Line</span><br/>
                <span style="font-family:'Courier New',monospace;font-size:9px;letter-spacing:3px;color:#64748b;text-transform:uppercase;">TECHNICAL PROJECT PLATFORM</span>
              </td>
              <td align="right" valign="middle">
                <div style="width:44px;height:44px;background:linear-gradient(135deg,#1A9D87,#0d6b5a);border-radius:10px;display:inline-block;text-align:center;line-height:44px;">
                  <span style="color:#fff;font-size:22px;font-weight:bold;font-family:Georgia,serif;">T</span>
                </div>
              </td>
            </tr></table>
          </td>
        </tr>
        <tr><td style="background:#1A2332;padding:0;">${contentHtml}</td></tr>
        <tr>
          <td style="background:#111c29;border-radius:0 0 12px 12px;padding:24px 40px;border-top:1px solid #1e2d3d;">
            <p style="margin:0;font-family:'Courier New',monospace;font-size:10px;color:#3d5066;letter-spacing:1.5px;text-transform:uppercase;">© Task Line — Technical Project Platform</p>
            <p style="margin:6px 0 0;font-family:Georgia,serif;font-size:11px;color:#3d5066;">Este es un mensaje automático. Por favor no respondas a este correo.</p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`

const buildStudentAcceptedEmail = ({ fullName, tallerName, maestroName, classCode, studentCode }) =>
  buildBaseStudentEmail(`
    <table width="100%" cellpadding="0" cellspacing="0">
      <tr>
        <td style="background:linear-gradient(135deg,#0d2e26,#0f2a23);padding:32px 40px 24px;border-bottom:1px solid #1e3d30;">
          <table cellpadding="0" cellspacing="0"><tr>
            <td style="background:#1A9D87;width:4px;border-radius:2px;">&nbsp;</td>
            <td style="padding-left:16px;">
              <p style="margin:0;font-family:'Courier New',monospace;font-size:10px;letter-spacing:3px;color:#1A9D87;text-transform:uppercase;">SOLICITUD APROBADA</p>
              <h1 style="margin:8px 0 0;font-family:Georgia,serif;font-size:26px;color:#e2ede9;font-weight:700;line-height:1.2;">¡Felicidades, ${fullName}!</h1>
            </td>
          </tr></table>
        </td>
      </tr>
      <tr>
        <td style="padding:28px 40px 20px;">
          <p style="margin:0;font-family:Georgia,serif;font-size:15px;color:#94a3b8;line-height:1.7;">
            Tu solicitud fue <strong style="color:#1A9D87;">aprobada</strong> para el taller
            <strong style="color:#CBD5E1;">${tallerName}</strong>, a cargo de
            <strong style="color:#CBD5E1;">${maestroName}</strong>.
          </p>
        </td>
      </tr>
      <tr>
        <td style="padding:4px 40px 28px;">
          <table width="100%" cellpadding="0" cellspacing="0" style="background:linear-gradient(135deg,#1a1a2e,#16213e);border:1px solid #D4A017;border-radius:10px;">
            <tr><td style="padding:16px 32px 8px;text-align:center;">
              <span style="font-family:'Courier New',monospace;font-size:9px;letter-spacing:3px;color:#D4A017;text-transform:uppercase;">TUS CÓDIGOS DE ACCESO</span>
            </td></tr>
            <tr><td style="padding:8px 32px 4px;">
              <table width="100%" cellpadding="0" cellspacing="0"><tr>
                <td style="width:50%;padding:8px;text-align:center;border-right:1px solid #2a2a4a;">
                  <p style="margin:0 0 4px;font-family:'Courier New',monospace;font-size:9px;letter-spacing:2px;color:#64748b;text-transform:uppercase;">Código de clase</p>
                  <span style="font-family:'Courier New',monospace;font-size:22px;font-weight:700;color:#D4A017;letter-spacing:4px;">${classCode}</span>
                </td>
                <td style="width:50%;padding:8px;text-align:center;">
                  <p style="margin:0 0 4px;font-family:'Courier New',monospace;font-size:9px;letter-spacing:2px;color:#64748b;text-transform:uppercase;">Código de estudiante</p>
                  <span style="font-family:'Courier New',monospace;font-size:22px;font-weight:700;color:#D4A017;letter-spacing:4px;">${studentCode}</span>
                </td>
              </tr></table>
            </td></tr>
            <tr><td style="background:#D4A017;padding:10px 32px;border-radius:0 0 9px 9px;">
              <p style="margin:0;font-family:'Courier New',monospace;font-size:9px;letter-spacing:2px;color:#1a1200;text-transform:uppercase;text-align:center;">⚠ Guarda estos códigos — los necesitarás para acceder</p>
            </td></tr>
          </table>
        </td>
      </tr>
    </table>`)

const buildStudentRejectedEmail = ({ fullName }) =>
  buildBaseStudentEmail(`
    <table width="100%" cellpadding="0" cellspacing="0">
      <tr>
        <td style="background:linear-gradient(135deg,#1f1520,#1a1220);padding:32px 40px 24px;border-bottom:1px solid #2d1a1a;">
          <table cellpadding="0" cellspacing="0"><tr>
            <td style="background:#7f1d1d;width:4px;border-radius:2px;">&nbsp;</td>
            <td style="padding-left:16px;">
              <p style="margin:0;font-family:'Courier New',monospace;font-size:10px;letter-spacing:3px;color:#f87171;text-transform:uppercase;">SOLICITUD NO APROBADA</p>
              <h1 style="margin:8px 0 0;font-family:Georgia,serif;font-size:26px;color:#e2d5d5;font-weight:700;">Hola, ${fullName}</h1>
            </td>
          </tr></table>
        </td>
      </tr>
      <tr>
        <td style="padding:28px 40px;">
          <p style="margin:0 0 16px;font-family:Georgia,serif;font-size:15px;color:#94a3b8;line-height:1.7;">Gracias por tu interés en los talleres de Task Line.</p>
          <p style="margin:0 0 16px;font-family:Georgia,serif;font-size:15px;color:#94a3b8;line-height:1.7;">En esta ocasión ninguno de los talleres seleccionados pudo <strong style="color:#f87171;">aprobar</strong> tu solicitud.</p>
          <p style="margin:0;font-family:Georgia,serif;font-size:15px;color:#94a3b8;line-height:1.7;">Te animamos a intentarlo nuevamente en la próxima convocatoria.</p>
        </td>
      </tr>
      <tr>
        <td style="padding:0 40px 32px;">
          <table width="100%" cellpadding="0" cellspacing="0" style="background:#1e1a10;border:1px solid #3d3000;border-radius:10px;">
            <tr><td style="padding:20px 24px;">
              <p style="margin:0 0 6px;font-family:'Courier New',monospace;font-size:9px;letter-spacing:2px;color:#D4A017;text-transform:uppercase;">NOTA DE LA DIRECCIÓN</p>
              <p style="margin:0;font-family:Georgia,serif;font-size:13px;color:#78716c;line-height:1.6;font-style:italic;">"Valoramos tu participación. Sigue creciendo y vuelve a postularte pronto."</p>
            </td></tr>
          </table>
        </td>
      </tr>
    </table>`)

const buildStudentChoiceEmail = ({ fullName, acceptedChoices }) => {
  const optionsHtml = acceptedChoices.map((choice) => `
    <tr><td style="padding:8px 0;border-bottom:1px solid #1e2d3d;">
      <table cellpadding="0" cellspacing="0"><tr>
        <td style="width:8px;height:8px;background:#1A9D87;border-radius:50%;vertical-align:middle;">&nbsp;</td>
        <td style="padding-left:12px;font-family:Georgia,serif;font-size:14px;color:#CBD5E1;font-weight:700;">${choice.taller_name}</td>
        <td style="padding-left:8px;font-family:Georgia,serif;font-size:12px;color:#64748b;">— ${choice.maestro_name || 'Sin asignar'}</td>
      </tr></table>
    </td></tr>`).join('')
  return buildBaseStudentEmail(`
    <table width="100%" cellpadding="0" cellspacing="0">
      <tr>
        <td style="background:linear-gradient(135deg,#0f1a2e,#0a1628);padding:32px 40px 24px;border-bottom:1px solid #1e3050;">
          <table cellpadding="0" cellspacing="0"><tr>
            <td style="background:#3b82f6;width:4px;border-radius:2px;">&nbsp;</td>
            <td style="padding-left:16px;">
              <p style="margin:0;font-family:'Courier New',monospace;font-size:10px;letter-spacing:3px;color:#93c5fd;text-transform:uppercase;">ELECCIÓN REQUERIDA</p>
              <h1 style="margin:8px 0 0;font-family:Georgia,serif;font-size:26px;color:#dbeafe;font-weight:700;line-height:1.2;">¡Felicidades, ${fullName}!</h1>
            </td>
          </tr></table>
        </td>
      </tr>
      <tr>
        <td style="padding:28px 40px 20px;">
          <p style="margin:0;font-family:Georgia,serif;font-size:15px;color:#94a3b8;line-height:1.7;">Fuiste aceptado en <strong style="color:#93c5fd;">más de un taller</strong>. Debes elegir uno para confirmar tu inscripción.</p>
        </td>
      </tr>
      <tr>
        <td style="padding:4px 40px 28px;">
          <p style="margin:0 0 12px;font-family:'Courier New',monospace;font-size:10px;letter-spacing:2px;color:#1A9D87;text-transform:uppercase;">TALLERES DISPONIBLES</p>
          <table width="100%" cellpadding="0" cellspacing="0">${optionsHtml}</table>
        </td>
      </tr>
      <tr>
        <td style="padding:0 40px 32px;">
          <table width="100%" cellpadding="0" cellspacing="0" style="background:#1e1a10;border:1px solid #D4A017;border-radius:10px;">
            <tr><td style="padding:16px 24px;">
              <p style="margin:0 0 4px;font-family:'Courier New',monospace;font-size:9px;letter-spacing:2px;color:#D4A017;text-transform:uppercase;">ACCIÓN REQUERIDA</p>
              <p style="margin:0;font-family:Georgia,serif;font-size:13px;color:#94a3b8;line-height:1.6;">Ingresa a la plataforma Task Line para seleccionar tu taller final y recibir tus códigos de acceso.</p>
            </td></tr>
          </table>
        </td>
      </tr>
    </table>`)
}

// ─── Notificaciones ───────────────────────────────────────────────────────────

const sendAdmissionEmail = async ({ admission, subject, bodyHtml, stateKey }) => {
  const notifications = admission.notifications && typeof admission.notifications === 'object'
    ? admission.notifications : {}
  if (notifications[stateKey]) return

  let sent = false
  let errorMessage = ''
  try {
    await sendEmailNotification({ to: admission.email, subject, html: bodyHtml })
    sent = true
  } catch (error) {
    errorMessage = error?.message || 'No se pudo enviar el correo'
    console.error(`[admissions][email] solicitud=${admission.id} destino=${admission.email} estado=${stateKey} error=${errorMessage}`)
  }

  admission.email_log = Array.isArray(admission.email_log) ? admission.email_log : []
  admission.email_log.push({ type: stateKey, to: admission.email, subject, sent, error: errorMessage, created_at: new Date().toISOString() })
  admission.notifications = { ...notifications, [stateKey]: sent }
}

const runNotificationFlow = async (admission) => {
  const status = computeAdmissionStatus(admission)
  const fullName = `${admission.nombre} ${admission.apellido}`.trim()
  const acceptedChoices = getAcceptedChoices(admission)
  const chosenChoice = resolveChosenChoice(admission)
  const classCode = chosenChoice ? (normalizeText(chosenChoice.class_code) || toClassCode(chosenChoice.taller_id)) : ''
  const studentCode = admission.student_code || ''

  if (status === 'rejected') {
    await sendAdmissionEmail({
      admission,
      stateKey: 'rejected',
      subject: 'Resultado de tu solicitud — Task Line',
      bodyHtml: buildStudentRejectedEmail({ fullName }),
    })
    return
  }

  if (status === 'choice_required') {
    await sendAdmissionEmail({
      admission,
      stateKey: 'choice_required',
      subject: 'Tienes más de una aceptación de taller — Task Line',
      bodyHtml: buildStudentChoiceEmail({ fullName, acceptedChoices }),
    })
    return
  }

  if (status === 'accepted' && chosenChoice) {
    await sendAdmissionEmail({
      admission,
      stateKey: 'accepted',
      subject: '¡Tu solicitud fue aprobada! — Task Line',
      bodyHtml: buildStudentAcceptedEmail({
        fullName,
        tallerName: chosenChoice.taller_name,
        maestroName: chosenChoice.maestro_name || 'Sin asignar',
        classCode,
        studentCode,
      }),
    })
  }
}

// ─── Rutas ────────────────────────────────────────────────────────────────────

router.get('/talleres', async (req, res) => {
  try {
    const talleres = await listIpopsaTalleres()
    res.json({ ok: true, talleres })
  } catch (err) {
    res.status(500).json({ ok: false, message: err.message || 'No se pudieron cargar los talleres.' })
  }
})

router.post('/', async (req, res) => {
  try {
    const data = req.body || {}
    const nombre = normalizeText(data.nombre)
    const apellido = normalizeText(data.apellido)
    const razones = normalizeText(data.razones)
    const email = normalizeEmail(data.email)
    const edad = normalizePositiveInt(data.edad)
    const tallerIds = parseTallerIds(data.taller_ids)
    const providedStudentCode = normalizeText(data.student_code)

    if (!nombre) return res.status(400).json({ ok: false, message: 'El nombre es obligatorio.' })
    if (!apellido) return res.status(400).json({ ok: false, message: 'El apellido es obligatorio.' })
    if (!edad) return res.status(400).json({ ok: false, message: 'La edad debe ser un numero valido.' })
    if (!razones) return res.status(400).json({ ok: false, message: 'Las razones son obligatorias.' })
    if (!email || !email.includes('@')) return res.status(400).json({ ok: false, message: 'El correo es obligatorio.' })
    if (!tallerIds.length) return res.status(400).json({ ok: false, message: 'Debes seleccionar al menos un taller.' })
    if (tallerIds.length > MAX_TALLERES) return res.status(400).json({ ok: false, message: 'Solo puedes seleccionar hasta 3 talleres.' })

    const talleres = await listIpopsaTalleres()
    const talleresById = new Map((talleres || []).map((t) => [t.id, t]))
    const choices = tallerIds.map((tallerId) => {
      const taller = talleresById.get(tallerId)
      return {
        taller_id: tallerId,
        taller_name: normalizeText(taller?.name) || `Taller ${tallerId}`,
        maestro_name: normalizeText(taller?.maestro_name),
        class_code: normalizeText(taller?.class_code) || toClassCode(tallerId),
        decision: 'pending',
        decided_at: null,
      }
    })

    let createdOdooId = null
    try {
      createdOdooId = await createIpopsaAplicacion({ nombre, apellido, edad, razones, taller_ids: tallerIds })
    } catch { createdOdooId = null }

    const state = readState()
    const now = new Date().toISOString()
    const admission = {
      id: state.nextId,
      odoo_application_id: createdOdooId,
      nombre, apellido, edad, razones, email,
      student_code: providedStudentCode || generateStudentCode(),
      final_taller_id: null,
      created_at: now,
      updated_at: now,
      choices,
      notifications: { rejected: false, accepted: false, choice_required: false },
      email_log: [],
    }
    state.admissions.push(admission)
    state.nextId += 1
    writeState(state)

    return res.json({ ok: true, id: admission.id, odoo_id: admission.odoo_application_id, status: computeAdmissionStatus(admission) })
  } catch (err) {
    return res.status(400).json({ ok: false, message: err.message || 'Error creando solicitud.' })
  }
})

router.get('/requests', async (req, res) => {
  try {
    const role = normalizeText(req.query.role).toLowerCase()
    const teacherName = normalizeText(req.query.teacherName)
    const isDirector = role === 'director'
    const state = readState()
    const admissions = (state.admissions || [])
      .filter((admission) => {
        if (isDirector) return true
        if (!teacherName) return false
        return (admission.choices || []).some((c) => matchesTeacherName(c?.maestro_name, teacherName))
      })
      .sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')))
      .map((admission) => toAdmissionResponse(admission, { role, teacherName }))
    return res.json({ ok: true, admissions })
  } catch (err) {
    return res.status(400).json({ ok: false, message: err.message || 'No se pudieron cargar las solicitudes.' })
  }
})

router.post('/requests/:id/decision', async (req, res) => {
  try {
    const id = normalizePositiveInt(req.params.id)
    const data = req.body || {}
    const tallerId = normalizePositiveInt(data.taller_id)
    const decision = normalizeDecision(data.decision)
    const teacherName = normalizeText(data.teacherName)
    const role = normalizeText(data.role).toLowerCase()

    if (!id) return res.status(400).json({ ok: false, message: 'Solicitud invalida.' })
    if (!tallerId) return res.status(400).json({ ok: false, message: 'Taller invalido.' })
    if (decision !== 'accepted' && decision !== 'rejected')
      return res.status(400).json({ ok: false, message: 'Decision invalida.' })

    const state = readState()
    const admission = (state.admissions || []).find((item) => item.id === id)
    if (!admission) return res.status(404).json({ ok: false, message: 'Solicitud no encontrada.' })

    const choice = (admission.choices || []).find((item) => item.taller_id === tallerId)
    if (!choice) return res.status(404).json({ ok: false, message: 'Taller no encontrado.' })
    if (normalizeDecision(choice.decision) !== 'pending')
      return res.status(409).json({ ok: false, message: 'Esta solicitud ya fue decidida.' })
    if (!canTeacherDecideChoice({ role, teacherName, choice }))
      return res.status(403).json({ ok: false, message: 'No tienes permisos para decidir esta solicitud.' })

    choice.decision = decision
    choice.decided_at = new Date().toISOString()
    admission.updated_at = new Date().toISOString()

    const acceptedChoices = getAcceptedChoices(admission)
    if (acceptedChoices.length > 1) {
      const currentFinal = normalizePositiveInt(admission.final_taller_id)
      if (!currentFinal || !acceptedChoices.some((item) => item.taller_id === currentFinal))
        admission.final_taller_id = null
    } else if (acceptedChoices.length === 1) {
      admission.final_taller_id = acceptedChoices[0].taller_id
    } else {
      admission.final_taller_id = null
    }

    await runNotificationFlow(admission)
    writeState(state)

    return res.json({ ok: true, admission: toAdmissionResponse(admission, { role, teacherName }) })
  } catch (err) {
    return res.status(400).json({ ok: false, message: err.message || 'No se pudo actualizar la solicitud.' })
  }
})

router.get('/student', async (req, res) => {
  try {
    const email = normalizeEmail(req.query.email)
    if (!email) return res.status(400).json({ ok: false, message: 'Correo requerido.' })
    const state = readState()
    const admissions = (state.admissions || [])
      .filter((a) => normalizeEmail(a.email) === email)
      .sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')))
      .map((a) => toAdmissionResponse(a))
    return res.json({ ok: true, admissions })
  } catch (err) {
    return res.status(400).json({ ok: false, message: err.message || 'No se pudieron cargar tus solicitudes.' })
  }
})

router.post('/:id/choose', async (req, res) => {
  try {
    const id = normalizePositiveInt(req.params.id)
    const data = req.body || {}
    const email = normalizeEmail(data.email)
    const tallerId = normalizePositiveInt(data.taller_id)

    if (!id) return res.status(400).json({ ok: false, message: 'Solicitud invalida.' })
    if (!email) return res.status(400).json({ ok: false, message: 'Correo requerido.' })
    if (!tallerId) return res.status(400).json({ ok: false, message: 'Taller invalido.' })

    const state = readState()
    const admission = (state.admissions || []).find((item) => item.id === id)
    if (!admission) return res.status(404).json({ ok: false, message: 'Solicitud no encontrada.' })
    if (normalizeEmail(admission.email) !== email)
      return res.status(403).json({ ok: false, message: 'No puedes elegir para esta solicitud.' })

    const status = computeAdmissionStatus(admission)
    if (status !== 'choice_required')
      return res.status(400).json({ ok: false, message: 'Esta solicitud no requiere eleccion.' })

    const acceptedChoices = getAcceptedChoices(admission)
    const chosen = acceptedChoices.find((c) => c.taller_id === tallerId)
    if (!chosen) return res.status(400).json({ ok: false, message: 'Solo puedes elegir un taller aceptado.' })

    admission.final_taller_id = chosen.taller_id
    admission.updated_at = new Date().toISOString()
    await runNotificationFlow(admission)
    writeState(state)

    return res.json({ ok: true, admission: toAdmissionResponse(admission) })
  } catch (err) {
    return res.status(400).json({ ok: false, message: err.message || 'No se pudo completar la eleccion.' })
  }
})

module.exports = router
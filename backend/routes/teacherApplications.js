const express = require('express')
const fs = require('fs')
const path = require('path')
const { sendEmailNotification } = require('../services/odoo')
const { buildTeacherAcceptedEmail, buildTeacherRejectedEmail } = require('../services/emailTemplates')

const router = express.Router()

const USED_CODES_PATH = path.join(__dirname, '..', 'data', 'used-access-codes.json')

const readUsedCodes = () => {
  try {
    if (!fs.existsSync(USED_CODES_PATH)) return new Set()
    const raw = fs.readFileSync(USED_CODES_PATH, 'utf8')
    const parsed = JSON.parse(raw || '[]')
    return new Set(Array.isArray(parsed) ? parsed : [])
  } catch { return new Set() }
}

const saveUsedCode = (code) => {
  try {
    const codes = readUsedCodes()
    codes.add(code)
    fs.mkdirSync(path.dirname(USED_CODES_PATH), { recursive: true })
    fs.writeFileSync(USED_CODES_PATH, JSON.stringify([...codes], null, 2), 'utf8')
  } catch { /* non-fatal */ }
}

const generateAccessCode = () => {
  const used = readUsedCodes()
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  for (let i = 0; i < 50; i++) {
    const rand = (n) => Array.from({ length: n }, () => chars[Math.floor(Math.random() * chars.length)]).join('')
    const code = `${rand(4)}-${rand(4)}-${rand(4)}`
    if (!used.has(code)) { saveUsedCode(code); return code }
  }
  return `TL-${Date.now().toString(36).toUpperCase()}`
}

router.post('/decision-email', async (req, res) => {
  try {
    const data = req.body || {}
    const to = String(data.email || '').trim().toLowerCase()
    const applicantName = String(data.applicantName || '').trim() || 'Postulante'
    const decision = String(data.decision || '').trim().toLowerCase()
    const reviewerName = String(data.reviewerName || '').trim() || 'Direccion'

    if (!to || !to.includes('@'))
      return res.status(400).json({ ok: false, message: 'Correo invalido.' })
    if (decision !== 'accepted' && decision !== 'rejected')
      return res.status(400).json({ ok: false, message: 'Decision invalida.' })

    let subject, bodyHtml, accessCode = null

    if (decision === 'accepted') {
      accessCode = generateAccessCode()
      subject = 'Tu solicitud fue aprobada - Task Line'
      bodyHtml = buildTeacherAcceptedEmail({ applicantName, reviewerName, accessCode })
    } else {
      subject = 'Resultado de tu solicitud - Task Line'
      bodyHtml = buildTeacherRejectedEmail({ applicantName, reviewerName })
    }

    await sendEmailNotification({ to, subject, html: bodyHtml })
    return res.json({ ok: true, accessCode })
  } catch (err) {
    return res.status(500).json({ ok: false, message: err.message || 'Error al enviar.' })
  }
})

module.exports = router

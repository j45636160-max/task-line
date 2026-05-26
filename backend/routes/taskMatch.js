const express = require('express')
const axios = require('axios')
const { getProjectWorkspace } = require('../services/odoo')

const router = express.Router()

const OPENAI_URL = 'https://api.openai.com/v1/responses'
const DEFAULT_MODEL = process.env.OPENAI_MODEL || 'gpt-4.1-mini'
const OLLAMA_URL = process.env.OLLAMA_URL || 'http://127.0.0.1:11434'
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'llama3.1:8b'
const USE_OLLAMA_WHEN_NO_OPENAI = String(process.env.USE_OLLAMA_WHEN_NO_OPENAI || 'true').toLowerCase() === 'true'
const OLLAMA_FALLBACK_ON_OPENAI_ERROR = String(process.env.OLLAMA_FALLBACK_ON_OPENAI_ERROR || 'true').toLowerCase() === 'true'
const SESSION_TTL_MS = Number(process.env.TASK_MATCH_SESSION_TTL_MS || 1000 * 60 * 60 * 6)
const MAX_SESSION_MESSAGES = Number(process.env.TASK_MATCH_MAX_SESSION_MESSAGES || 24)

const toSafeText = (value) => String(value || '').trim()
const sessionStore = new Map()

const now = () => Date.now()

const cleanupSessions = () => {
  const current = now()
  for (const [key, value] of sessionStore.entries()) {
    if (!value?.expiresAt || value.expiresAt < current) sessionStore.delete(key)
  }
}

const getSessionHistory = (sessionId) => {
  cleanupSessions()
  if (!sessionId) return []
  const entry = sessionStore.get(sessionId)
  if (!entry || !Array.isArray(entry.messages)) return []
  return entry.messages
}

const saveSessionHistory = (sessionId, messages) => {
  if (!sessionId) return
  const compact = Array.isArray(messages) ? messages.slice(-MAX_SESSION_MESSAGES) : []
  sessionStore.set(sessionId, {
    messages: compact,
    expiresAt: now() + SESSION_TTL_MS,
  })
}

const buildLocalFallbackReply = ({ userName, selectedTask, selectedStudents, message }) => {
  const text = toSafeText(message).toLowerCase()
  const taskName = selectedTask?.titulo ? `"${selectedTask.titulo}"` : 'ningun trabajo seleccionado'
  const selectedCount = Array.isArray(selectedStudents) ? selectedStudents.length : 0

  if (!text) {
    return `Hola ${userName}. Estoy lista para ayudarte con la verificacion de plagio entre trabajos.`
  }
  if (text.includes('hola') || text.includes('buenas')) {
    return `Hola ${userName}. Puedes contarme que deseas revisar y te guio para verificar posibles plagios entre entregas.`
  }
  if (text.includes('resumen') || text.includes('estado')) {
    return `Resumen: trabajo ${taskName} y ${selectedCount} estudiante(s) marcados para verificacion.`
  }
  if (text.includes('verificar') || text.includes('plagio') || text.includes('revision')) {
    return `Entendido. Actualmente tienes ${taskName}. Marca estudiantes y presiona "Confirmar" para registrar la revision.`
  }
  return `Entendido. Puedo conversar contigo y, cuando quieras, te ayudo a verificar similitudes/plagio en ${taskName}.`
}

const normalizeHistoryToOllama = (messages = []) => {
  return (messages || []).map((m) => {
    const text = Array.isArray(m?.content)
      ? m.content.map((c) => toSafeText(c?.text || c?.content || '')).filter(Boolean).join('\n')
      : toSafeText(m?.content || '')
    return {
      role: m?.role === 'assistant' ? 'assistant' : m?.role === 'system' ? 'system' : 'user',
      content: text,
    }
  }).filter((m) => m.content)
}

const callOpenAI = async ({ apiKey, model, input }) => {
  const response = await axios.post(
    OPENAI_URL,
    {
      model,
      input,
      temperature: 0.4,
    },
    {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      timeout: 30000,
    }
  )

  const data = response.data || {}
  const reply =
    toSafeText(data?.output_text) ||
    toSafeText(
      data?.output?.[0]?.content?.find?.((c) => c?.type === 'output_text')?.text
    )

  return { reply, model: data?.model || model }
}

const callOllama = async ({ messages }) => {
  const response = await axios.post(
    `${OLLAMA_URL.replace(/\/$/, '')}/api/chat`,
    {
      model: OLLAMA_MODEL,
      messages,
      stream: false,
    },
    { timeout: 60000 }
  )
  const data = response.data || {}
  const reply = toSafeText(data?.message?.content)
  return { reply, model: OLLAMA_MODEL }
}

router.post('/chat', async (req, res) => {
  try {
    const apiKey = process.env.OPENAI_API_KEY

    const {
      message,
      usuario,
      selectedTask,
      selectedStudents,
      recentTasks,
      history,
      sessionId,
    } = req.body || {}

    const userName = toSafeText(usuario?.nombre) || 'Docente'
    const cleanMessage = toSafeText(message)
    if (!cleanMessage) {
      return res.json({
        ok: true,
        reply: buildLocalFallbackReply({
          userName,
          selectedTask,
          selectedStudents,
          message: '',
        }),
        model: 'local-fallback',
        provider: 'local',
      })
    }

    const clientHistory = Array.isArray(history)
      ? history.slice(-8).map((item) => ({
        role: item?.role === 'user' ? 'user' : 'assistant',
        content: [{ type: 'input_text', text: toSafeText(item?.text).slice(0, 800) }],
      }))
      : []
    const memoryHistory = getSessionHistory(toSafeText(sessionId))
    const compactHistory = [...memoryHistory, ...clientHistory].slice(-12)

    const contextText = [
      `Usuario actual: ${userName}`,
      `Trabajo seleccionado: ${selectedTask?.titulo ? `${selectedTask.titulo} (${selectedTask?.tallerNombre || 'Clase'})` : 'Ninguno'}`,
      `Estudiantes seleccionados: ${
        Array.isArray(selectedStudents) && selectedStudents.length > 0
          ? selectedStudents.map((s) => s?.nombre).filter(Boolean).join(', ')
          : 'Ninguno'
      }`,
      `Trabajos recientes visibles: ${
        Array.isArray(recentTasks) && recentTasks.length > 0
          ? recentTasks.slice(0, 10).map((t) => t?.titulo).filter(Boolean).join(', ')
          : 'Ninguno'
      }`,
    ].join('\n')

    const input = [
      {
        role: 'system',
        content: [
          {
            type: 'input_text',
            text: [
              'Eres la IA de Task Match para una plataforma academica.',
              'Comportate como un asistente conversacional estilo chat: natural, amable y util.',
              'Responde SIEMPRE en espanol, breve, clara y accionable.',
              'Si el usuario saluda o pregunta temas generales, responde con normalidad y luego redirige suavemente al objetivo principal.',
              'Objetivo principal: apoyar verificacion de plagio/similitud entre trabajos de estudiantes.',
              'Ayuda al docente/director a seleccionar trabajos y estudiantes para verificacion.',
              'Si falta informacion, pide solo lo minimo necesario.',
              'No inventes datos; usa el contexto entregado.',
            ].join(' '),
          },
        ],
      },
      {
        role: 'system',
        content: [{ type: 'input_text', text: contextText }],
      },
      ...compactHistory,
      {
        role: 'user',
        content: [{ type: 'input_text', text: cleanMessage }],
      },
    ]

    let reply = ''
    let usedModel = ''
    let provider = ''
    const fallbackReply = buildLocalFallbackReply({
      userName,
      selectedTask,
      selectedStudents,
      message: cleanMessage,
    })

    const tryOllama = async () => {
      const ollamaMessages = normalizeHistoryToOllama(input)
      try {
        const out = await callOllama({ messages: ollamaMessages })
        reply = out.reply
        usedModel = out.model
        provider = 'ollama'
      } catch {
        reply = fallbackReply
        usedModel = 'local-fallback'
        provider = 'local'
      }
    }

    if (apiKey) {
      try {
        const out = await callOpenAI({ apiKey, model: DEFAULT_MODEL, input })
        reply = out.reply
        usedModel = out.model
        provider = 'openai'
      } catch (openAiError) {
        if (!OLLAMA_FALLBACK_ON_OPENAI_ERROR) {
          reply = fallbackReply
          usedModel = 'local-fallback'
          provider = 'local'
        } else {
          await tryOllama()
        }
      }
    } else if (USE_OLLAMA_WHEN_NO_OPENAI) {
      await tryOllama()
    } else {
      reply = fallbackReply
      usedModel = 'local-fallback'
      provider = 'local'
    }

    if (!reply) {
      reply = fallbackReply
      usedModel = 'local-fallback'
      provider = 'local'
    }

    const nextMemory = [
      ...compactHistory,
      { role: 'user', content: [{ type: 'input_text', text: cleanMessage.slice(0, 800) }] },
      { role: 'assistant', content: [{ type: 'input_text', text: reply.slice(0, 1200) }] },
    ]
    saveSessionHistory(toSafeText(sessionId), nextMemory)

    return res.json({
      ok: true,
      reply,
      model: usedModel || DEFAULT_MODEL,
      provider,
    })
  } catch (error) {
    return res.json({
      ok: true,
      reply: 'Estoy en modo local de respaldo temporal. Puedes seguir seleccionando trabajo y estudiantes para confirmar verificacion.',
      model: 'local-fallback',
      provider: 'local',
    })
  }
})

const tokenize = (value) => String(value || '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)
const jaccard = (a, b) => {
  const sa = new Set(tokenize(a))
  const sb = new Set(tokenize(b))
  if (sa.size === 0 && sb.size === 0) return 0
  let inter = 0
  for (const t of sa) if (sb.has(t)) inter += 1
  const uni = new Set([...sa, ...sb]).size
  return uni ? inter / uni : 0
}

const buildDeliveryFingerprint = (delivery) => {
  const link = toSafeText(delivery?.link)
  const versions = Array.isArray(delivery?.versions) ? delivery.versions : []
  const versionBits = versions
    .map((entry) => [
      toSafeText(entry?.type),
      toSafeText(entry?.url),
      toSafeText(entry?.fileName),
      toSafeText(entry?.label),
      toSafeText(entry?.privateComment),
    ].filter(Boolean).join(' '))
    .filter(Boolean)
  return [link, ...versionBits].filter(Boolean).join(' | ')
}

router.post('/verify', async (req, res) => {
  try {
    const taskId = Number.parseInt(req.body?.taskId, 10)
    const students = Array.isArray(req.body?.students) ? req.body.students : []
    if (!Number.isInteger(taskId) || taskId <= 0) throw new Error('taskId invalido')

    const workspace = await getProjectWorkspace(taskId)
    const deliveries = Array.isArray(workspace?.deliveries) ? workspace.deliveries : []
    const deliveryByUser = new Map(
      deliveries
        .filter((d) => {
          if (!Number.isInteger(Number(d?.userId))) return false
          const hasLink = Boolean(toSafeText(d?.link))
          const hasVersions = Array.isArray(d?.versions) && d.versions.length > 0
          const hasSubmissionMark = Boolean(d?.submittedAt)
          return hasLink || hasVersions || hasSubmissionMark
        })
        .map((d) => [Number(d.userId), d])
    )

    const resolveStudentUserId = (student) => {
      const fromUserId = Number.parseInt(student?.userId, 10)
      if (Number.isInteger(fromUserId) && fromUserId > 0) return fromUserId
      const fromSnakeUserId = Number.parseInt(student?.user_id, 10)
      if (Number.isInteger(fromSnakeUserId) && fromSnakeUserId > 0) return fromSnakeUserId
      const fromId = Number.parseInt(student?.id, 10)
      if (Number.isInteger(fromId) && fromId > 0) return fromId
      return null
    }

    const normalizedStudents = students
      .map((s) => ({
        id: resolveStudentUserId(s),
        nombre: toSafeText(s?.nombre) || 'Estudiante',
      }))
      .filter((s) => Number.isInteger(s.id))

    let deliveredStudents = normalizedStudents
      .filter((s) => deliveryByUser.has(s.id))
      .map((s) => {
        const d = deliveryByUser.get(s.id)
        const fingerprint = buildDeliveryFingerprint(d)
        return {
          ...s,
          link: toSafeText(d?.link),
          fingerprint,
          submittedAt: d?.submittedAt || null,
        }
      })

    // Fallback: si el frontend no envio IDs compatibles, usar entregas reales del workspace.
    if (deliveredStudents.length === 0 && deliveryByUser.size > 0) {
      const nameById = new Map(normalizedStudents.map((s) => [s.id, s.nombre]))
      deliveredStudents = Array.from(deliveryByUser.entries()).map(([userId, d]) => ({
        id: userId,
        nombre: nameById.get(userId) || toSafeText(d?.studentName) || `Estudiante ${userId}`,
        link: toSafeText(d?.link),
        fingerprint: buildDeliveryFingerprint(d),
        submittedAt: d?.submittedAt || null,
      }))
    }

    if (deliveredStudents.length < 2) {
      return res.json({
        ok: true,
        deliveredStudents,
        pairs: [],
        summary: 'No hay suficientes entregas para comparar (minimo 2).',
      })
    }

    const pairs = []
    for (let i = 0; i < deliveredStudents.length; i += 1) {
      for (let j = i + 1; j < deliveredStudents.length; j += 1) {
        const a = deliveredStudents[i]
        const b = deliveredStudents[j]
        const score = jaccard(a.fingerprint, b.fingerprint)
        const sameLink = Boolean(a.link) && a.link === b.link
        pairs.push({
          a: { id: a.id, nombre: a.nombre, link: a.link },
          b: { id: b.id, nombre: b.nombre, link: b.link },
          score: Number((sameLink ? 1 : score).toFixed(2)),
          level: sameLink ? 'alto' : score >= 0.6 ? 'alto' : score >= 0.35 ? 'medio' : 'bajo',
          reason: sameLink
            ? 'Comparten exactamente el mismo enlace de entrega.'
            : 'Se detectaron similitudes en la estructura del enlace/repo entregado.',
        })
      }
    }

    pairs.sort((x, y) => y.score - x.score)
    const high = pairs.filter((p) => p.level === 'alto').length
    const medium = pairs.filter((p) => p.level === 'medio').length

    return res.json({
      ok: true,
      deliveredStudents,
      pairs,
      summary: `Analisis completado: ${pairs.length} comparaciones, ${high} alto, ${medium} medio.`,
    })
  } catch (err) {
    return res.status(400).json({ ok: false, message: err?.message || 'No se pudo verificar similitudes.' })
  }
})

module.exports = router

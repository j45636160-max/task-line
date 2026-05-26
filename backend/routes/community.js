const express = require('express')
const fs = require('fs')
const path = require('path')
const router = express.Router()
const {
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
} = require('../services/odoo')

const COMMUNITY_SOCIAL_PATH = path.join(__dirname, '..', 'data', 'community-social.json')
const COMMUNITY_REPORTS_PATH = path.join(__dirname, '..', 'data', 'community-reports.json')

const normalizePositiveId = (value) => {
  const n = Number.parseInt(value, 10)
  return Number.isInteger(n) && n > 0 ? n : null
}

const readSocialState = () => {
  try {
    if (!fs.existsSync(COMMUNITY_SOCIAL_PATH)) return { follows: [] }
    const raw = fs.readFileSync(COMMUNITY_SOCIAL_PATH, 'utf8')
    const parsed = JSON.parse(raw)
    const follows = Array.isArray(parsed?.follows) ? parsed.follows : []
    return { follows }
  } catch {
    return { follows: [] }
  }
}

const writeSocialState = (state) => {
  const dir = path.dirname(COMMUNITY_SOCIAL_PATH)
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(COMMUNITY_SOCIAL_PATH, JSON.stringify({
    follows: Array.isArray(state?.follows) ? state.follows : [],
  }, null, 2))
}

const readReportsState = () => {
  try {
    if (!fs.existsSync(COMMUNITY_REPORTS_PATH)) return { reports: [] }
    const raw = fs.readFileSync(COMMUNITY_REPORTS_PATH, 'utf8')
    const parsed = JSON.parse(raw)
    return { reports: Array.isArray(parsed?.reports) ? parsed.reports : [] }
  } catch {
    return { reports: [] }
  }
}

const writeReportsState = (state) => {
  const dir = path.dirname(COMMUNITY_REPORTS_PATH)
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(COMMUNITY_REPORTS_PATH, JSON.stringify({
    reports: Array.isArray(state?.reports) ? state.reports : [],
  }, null, 2))
}

// GET /community/posts
router.get('/posts', async (req, res) => {
  try {
    const posts = await listCommunityPosts()
    res.json({ ok: true, posts })
  } catch (err) {
    res.status(500).json({ ok: false, message: err.message })
  }
})

// POST /community/posts
router.post('/posts', async (req, res) => {
  try {
    const { userId, texto, autorName, autorAvatarUrl } = req.body
    const post = await createCommunityPost({ userId, texto, autorName, autorAvatarUrl })
    res.json({ ok: true, post })
  } catch (err) {
    res.status(400).json({ ok: false, message: err.message })
  }
})

// PUT /community/posts/:id
router.put('/posts/:id', async (req, res) => {
  try {
    const { userId, texto } = req.body
    const post = await updateCommunityPost({
      postId: Number(req.params.id),
      userId,
      texto,
    })
    res.json({ ok: true, post })
  } catch (err) {
    res.status(400).json({ ok: false, message: err.message })
  }
})

// DELETE /community/posts/:id/own
router.delete('/posts/:id/own', async (req, res) => {
  try {
    const { userId } = req.body
    await deleteOwnPost({
      postId: Number(req.params.id),
      userId,
    })
    res.json({ ok: true })
  } catch (err) {
    res.status(400).json({ ok: false, message: err.message })
  }
})

// POST /community/posts/:id/like
router.post('/posts/:id/like', async (req, res) => {
  try {
    const { userId } = req.body
    const result = await togglePostLike(Number(req.params.id), userId)
    res.json({ ok: true, ...result })
  } catch (err) {
    res.status(400).json({ ok: false, message: err.message })
  }
})

// GET /community/posts/:id/comments
router.get('/posts/:id/comments', async (req, res) => {
  try {
    const comments = await listComments(Number(req.params.id))
    res.json({ ok: true, comments })
  } catch (err) {
    res.status(500).json({ ok: false, message: err.message })
  }
})

// POST /community/posts/:id/comments
router.post('/posts/:id/comments', async (req, res) => {
  try {
    const { userId, texto, autorName, autorAvatarUrl, parentCommentId } = req.body
    const comment = await createComment({
      postId: Number(req.params.id),
      userId,
      texto,
      autorName,
      autorAvatarUrl,
      parentCommentId,
    })
    res.json({ ok: true, comment })
  } catch (err) {
    res.status(400).json({ ok: false, message: err.message })
  }
})

// PUT /community/posts/:postId/comments/:commentId
router.put('/posts/:postId/comments/:commentId', async (req, res) => {
  try {
    const { userId, texto } = req.body
    const comment = await updateComment({
      postId: Number(req.params.postId),
      commentId: Number(req.params.commentId),
      userId,
      texto,
    })
    res.json({ ok: true, comment })
  } catch (err) {
    res.status(400).json({ ok: false, message: err.message })
  }
})

// DELETE /community/posts/:postId/comments/:commentId
router.delete('/posts/:postId/comments/:commentId', async (req, res) => {
  try {
    const { userId } = req.body
    await deleteOwnComment({
      postId: Number(req.params.postId),
      commentId: Number(req.params.commentId),
      userId,
    })
    res.json({ ok: true })
  } catch (err) {
    res.status(400).json({ ok: false, message: err.message })
  }
})

// DELETE /community/posts/:id  (moderador)
router.delete('/posts/:id', async (req, res) => {
  try {
    const { razon } = req.body
    await deletePostModerator(Number(req.params.id), razon)
    res.json({ ok: true })
  } catch (err) {
    res.status(400).json({ ok: false, message: err.message })
  }
})

// DELETE /community/comments/:id  (moderador)
router.delete('/comments/:id', async (req, res) => {
  try {
    const { razon } = req.body
    await deleteCommentModerator(Number(req.params.id), razon)
    res.json({ ok: true })
  } catch (err) {
    res.status(400).json({ ok: false, message: err.message })
  }
})

// GET /community/follows/summary?userId=1
router.get('/follows/summary', (req, res) => {
  try {
    const userId = normalizePositiveId(req.query?.userId)
    const state = readSocialState()
    const follows = Array.isArray(state.follows) ? state.follows : []
    const countsByTarget = follows.reduce((acc, item) => {
      const targetUserId = normalizePositiveId(item?.targetUserId)
      if (!targetUserId) return acc
      acc[targetUserId] = (acc[targetUserId] || 0) + 1
      return acc
    }, {})

    const topAccounts = Object.entries(countsByTarget)
      .map(([targetUserId, followers]) => ({ targetUserId: Number(targetUserId), followers }))
      .sort((a, b) => b.followers - a.followers)
      .slice(0, 4)

    const followingUserIds = userId
      ? follows
        .filter((item) => normalizePositiveId(item?.followerUserId) === userId)
        .map((item) => normalizePositiveId(item?.targetUserId))
        .filter(Boolean)
      : []

    return res.json({ ok: true, topAccounts, followingUserIds })
  } catch (err) {
    return res.status(500).json({ ok: false, message: err?.message || 'No se pudo cargar seguimiento.' })
  }
})

// POST /community/follows/toggle
router.post('/follows/toggle', (req, res) => {
  try {
    const followerUserId = normalizePositiveId(req.body?.userId)
    const targetUserId = normalizePositiveId(req.body?.targetUserId)
    if (!followerUserId || !targetUserId) {
      return res.status(400).json({ ok: false, message: 'Usuario invalido.' })
    }
    if (followerUserId === targetUserId) {
      return res.status(400).json({ ok: false, message: 'No puedes seguirte a ti mismo.' })
    }

    const state = readSocialState()
    const follows = Array.isArray(state.follows) ? state.follows : []
    const existingIndex = follows.findIndex((item) =>
      normalizePositiveId(item?.followerUserId) === followerUserId &&
      normalizePositiveId(item?.targetUserId) === targetUserId
    )

    let following = false
    if (existingIndex >= 0) {
      follows.splice(existingIndex, 1)
      following = false
    } else {
      follows.push({
        followerUserId,
        targetUserId,
        create_date: new Date().toISOString(),
      })
      following = true
    }

    writeSocialState({ follows })

    const followers = follows.filter((item) => normalizePositiveId(item?.targetUserId) === targetUserId).length
    return res.json({ ok: true, following, followers })
  } catch (err) {
    return res.status(500).json({ ok: false, message: err?.message || 'No se pudo actualizar seguimiento.' })
  }
})

// GET /community/reports
router.get('/reports', (req, res) => {
  try {
    const state = readReportsState()
    const reports = [...(state.reports || [])].sort((a, b) => String(b?.createdAt || '').localeCompare(String(a?.createdAt || '')))
    res.json({ ok: true, reports })
  } catch (err) {
    res.status(500).json({ ok: false, message: err?.message || 'No se pudieron cargar reportes.' })
  }
})

// POST /community/reports
router.post('/reports', (req, res) => {
  try {
    const report = req.body || {}
    if (!normalizePositiveId(report?.postId)) {
      return res.status(400).json({ ok: false, message: 'postId invalido.' })
    }
    if (!String(report?.reason || '').trim()) {
      return res.status(400).json({ ok: false, message: 'Motivo obligatorio.' })
    }
    const state = readReportsState()
    const next = {
      id: `report_${Date.now()}`,
      postId: normalizePositiveId(report.postId),
      postTitle: String(report?.postTitle || '').trim(),
      postText: String(report?.postText || '').trim(),
      postAuthorUserId: normalizePositiveId(report?.postAuthorUserId),
      postAuthorName: String(report?.postAuthorName || '').trim(),
      reason: String(report.reason || '').trim(),
      description: String(report?.description || '').trim(),
      reporterUserId: normalizePositiveId(report?.reporterUserId),
      reporterName: String(report?.reporterName || '').trim() || 'Usuario',
      createdAt: new Date().toISOString(),
      status: 'pendiente',
    }
    writeReportsState({ reports: [next, ...(state.reports || [])] })
    res.json({ ok: true, report: next })
  } catch (err) {
    res.status(500).json({ ok: false, message: err?.message || 'No se pudo registrar el reporte.' })
  }
})

// PUT /community/reports/:id
router.put('/reports/:id', (req, res) => {
  try {
    const id = String(req.params?.id || '')
    const status = String(req.body?.status || '').trim()
    if (!id) return res.status(400).json({ ok: false, message: 'id invalido.' })
    if (!['valido', 'no_valido'].includes(status)) return res.status(400).json({ ok: false, message: 'status invalido.' })
    const reviewedBy = String(req.body?.reviewedBy || 'Director').trim()

    const state = readReportsState()
    let updated = null
    const reports = (state.reports || []).map((item) => {
      if (String(item?.id) !== id) return item
      updated = {
        ...item,
        status,
        reviewedAt: new Date().toISOString(),
        reviewedBy,
      }
      return updated
    })
    writeReportsState({ reports })
    res.json({ ok: true, report: updated })
  } catch (err) {
    res.status(500).json({ ok: false, message: err?.message || 'No se pudo actualizar el reporte.' })
  }
})

module.exports = router

const express = require('express')
const router = express.Router()
const { loginUser, registerUser, getUserAvatar, updateUserAvatar, listTeacherUsers } = require('../services/odoo')

const detectImageMime = (buffer) => {
  if (!buffer || buffer.length < 12) return 'image/jpeg'
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) return 'image/png'
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg'
  if (buffer[0] === 0x47 && buffer[1] === 0x49 && buffer[2] === 0x46) return 'image/gif'
  if (
    buffer[0] === 0x52 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x46 &&
    buffer[8] === 0x57 && buffer[9] === 0x45 && buffer[10] === 0x42 && buffer[11] === 0x50
  ) return 'image/webp'
  return 'image/jpeg'
}

const FALLBACK_AVATAR = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO7Zf1cAAAAASUVORK5CYII=',
  'base64'
)

router.post('/login', async (req, res) => {
  try {
    const user = await loginUser(req.body || {})
    res.json({ ok: true, user })
  } catch (err) {
    res.status(401).json({ ok: false, message: err.message })
  }
})

router.post('/register', async (req, res) => {
  try {
    const data = req.body
    const userId = await registerUser(data)
    res.json({ ok: true, userId })
  } catch (err) {
    res.status(400).json({ ok: false, message: err.message })
  }
})

router.get('/teachers', async (req, res) => {
  try {
    const teachers = await listTeacherUsers()
    res.json({ ok: true, teachers })
  } catch (err) {
    res.status(500).json({ ok: false, message: err.message || 'No se pudieron cargar los docentes.' })
  }
})

router.get('/avatar/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10)
    if (!id) return res.status(400).json({ ok: false, message: 'ID invalido' })
    const avatar = await getUserAvatar(id)
    if (!avatar) {
      res.setHeader('Content-Type', 'image/png')
      res.setHeader('Cache-Control', 'no-cache')
      return res.send(FALLBACK_AVATAR)
    }
    const buffer = Buffer.from(avatar.datas || '', 'base64')
    res.setHeader('Content-Type', detectImageMime(buffer))
    res.setHeader('Cache-Control', 'no-cache')
    res.setHeader('Content-Disposition', `inline; filename="${avatar.name || 'avatar.jpg'}"`)
    res.send(buffer)
  } catch (err) {
    res.setHeader('Content-Type', 'image/png')
    res.setHeader('Cache-Control', 'no-cache')
    res.send(FALLBACK_AVATAR)
  }
})

router.put('/avatar/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10)
    if (!id) return res.status(400).json({ ok: false, message: 'ID invalido' })
    await updateUserAvatar(id, req.body?.foto_file)
    res.json({ ok: true })
  } catch (err) {
    res.status(400).json({ ok: false, message: err.message })
  }
})

module.exports = router

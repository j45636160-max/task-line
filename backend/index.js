const express = require('express')
const cors = require('cors')
require('dotenv').config()

const app = express()

const LOCALHOST_ORIGIN_RE = /^https?:\/\/localhost(?::\d+)?$/i
const LOOPBACK_ORIGIN_RE = /^https?:\/\/127\.0\.0\.1(?::\d+)?$/i
const PRIVATE_NETWORK_ORIGIN_RE = /^https?:\/\/(?:10(?:\.\d{1,3}){3}|192\.168(?:\.\d{1,3}){2}|172\.(?:1[6-9]|2\d|3[0-1])(?:\.\d{1,3}){2})(?::\d+)?$/i

const isAllowedOrigin = (origin = '') => {
  if (!origin) return true
  return (
    LOCALHOST_ORIGIN_RE.test(origin) ||
    LOOPBACK_ORIGIN_RE.test(origin) ||
    PRIVATE_NETWORK_ORIGIN_RE.test(origin)
  )
}

app.use(cors({
  origin: (origin, callback) => {
    if (isAllowedOrigin(origin)) return callback(null, true)
    return callback(new Error('Origen no permitido por CORS'))
  },
}))
app.use(express.json({ limit: '100mb' }))

app.get('/api/test', (req, res) => {
  res.json({ ok: true, message: 'Backend funcionando' })
})

const authRoutes = require('./routes/auth')
app.use('/api/auth', authRoutes)

const classRoutes = require('./routes/classes')
app.use('/api/classes', classRoutes)

const assignmentRoutes = require('./routes/assignments')
app.use('/api/assignments', assignmentRoutes)

const moduleRoutes = require('./routes/modules')
app.use('/api/modules', moduleRoutes)

const attachmentRoutes = require('./routes/attachments')
app.use('/api/attachments', attachmentRoutes)

const admissionRoutes = require('./routes/admissions')
app.use('/api/admissions', admissionRoutes)

const teacherApplicationsRouter = require('./routes/teacherApplications')
app.use('/api/teacher-applications', teacherApplicationsRouter)

const communityRouter = require('./routes/community')
app.use('/api/community', communityRouter)

const feedRouter = require('./routes/feed')
app.use('/api/feed', feedRouter)

const projectsRouter = require('./routes/projects')
app.use('/api/projects', projectsRouter)

const resourcesRouter = require('./routes/resources')
app.use('/api/resources', resourcesRouter)

const projectCollabRouter = require('./routes/projectCollab')
app.use('/api/project-collab', projectCollabRouter)

const taskMatchRouter = require('./routes/taskMatch')
app.use('/api/task-match', taskMatchRouter)

const galleryRouter = require('./routes/gallery')
app.use('/api/gallery', galleryRouter)

const PORT = Number(process.env.PORT) || 3001

const server = app.listen(PORT, () => {
  console.log(`Backend corriendo en http://localhost:${PORT}`)
})

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(
      `[INFO] El puerto ${PORT} ya esta en uso. Si ya iniciaste el backend, sigue activo en http://localhost:${PORT}`
    )
    process.exit(0)
  }

  console.error('[ERROR] No se pudo iniciar el backend:', error.message)
  process.exit(1)
})

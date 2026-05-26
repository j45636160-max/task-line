const NOTIFICATIONS_KEY = 'taskline_notifications_v1'
const NOTIFICATIONS_EVENT = 'taskline-notifications-updated'

const readAll = () => {
  if (typeof window === 'undefined') return []
  try {
    const raw = localStorage.getItem(NOTIFICATIONS_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

const writeAll = (items) => {
  if (typeof window === 'undefined') return
  localStorage.setItem(NOTIFICATIONS_KEY, JSON.stringify(Array.isArray(items) ? items : []))
  window.dispatchEvent(new Event(NOTIFICATIONS_EVENT))
}

export const createNotification = ({ type, classId, text, recipientUserIds = [], assignmentId = null, moduleId = null }) => {
  const ids = (recipientUserIds || [])
    .map((id) => Number.parseInt(id, 10))
    .filter((id) => Number.isInteger(id) && id > 0)

  if (!ids.length || !text) return

  const now = new Date().toISOString()
  const entries = ids.map((userId) => ({
    id: `notif_${Date.now()}_${Math.floor(Math.random() * 100000)}`,
    userId,
    classId: Number.parseInt(classId, 10) || null,
    assignmentId: Number.parseInt(assignmentId, 10) || null,
    moduleId: Number.parseInt(moduleId, 10) || null,
    type: type || 'general',
    text: String(text),
    createdAt: now,
    read: false,
  }))

  const current = readAll()
  writeAll([...entries, ...current].slice(0, 500))
}

export const getNotificationsForUser = (userId) => {
  const id = Number.parseInt(userId, 10)
  if (!Number.isInteger(id) || id <= 0) return []
  return readAll()
    .filter((item) => Number.parseInt(item?.userId, 10) === id)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
}

export const markNotificationRead = (notificationId) => {
  const current = readAll()
  const next = current.map((item) => (
    item.id === notificationId ? { ...item, read: true } : item
  ))
  writeAll(next)
}

export const markAllNotificationsRead = (userId) => {
  const id = Number.parseInt(userId, 10)
  if (!Number.isInteger(id) || id <= 0) return
  const current = readAll()
  const next = current.map((item) => (
    Number.parseInt(item?.userId, 10) === id ? { ...item, read: true } : item
  ))
  writeAll(next)
}

export const notificationsUpdatedEvent = NOTIFICATIONS_EVENT

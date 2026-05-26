const STORAGE_KEY = 'teacher_applications_v1'

const safeParse = (raw) => {
  try {
    const parsed = JSON.parse(raw || '[]')
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export const listTeacherApplications = () => {
  if (typeof window === 'undefined') return []
  return safeParse(localStorage.getItem(STORAGE_KEY))
}

export const createTeacherApplication = (payload) => {
  if (typeof window === 'undefined') return null
  const rows = listTeacherApplications()
  const nextId = rows.reduce((max, item) => Math.max(max, Number(item?.id || 0)), 0) + 1
  const record = {
    id: nextId,
    status: 'pending_review',
    created_at: new Date().toISOString(),
    ...payload,
  }
  rows.unshift(record)
  localStorage.setItem(STORAGE_KEY, JSON.stringify(rows))
  return record
}

const normalizeDecisionStatus = (value) => {
  const raw = String(value || '').trim().toLowerCase()
  if (raw === 'accepted') return 'accepted'
  if (raw === 'rejected') return 'rejected'
  return 'pending_review'
}

export const updateTeacherApplicationStatus = (id, status, reviewedBy = '') => {
  if (typeof window === 'undefined') return null
  const targetId = Number(id)
  if (!Number.isFinite(targetId) || targetId <= 0) return null

  const nextStatus = normalizeDecisionStatus(status)
  const rows = listTeacherApplications()
  let updated = null
  const nextRows = rows.map((item) => {
    if (Number(item?.id) !== targetId) return item
    updated = {
      ...item,
      status: nextStatus,
      reviewed_at: new Date().toISOString(),
      reviewed_by: String(reviewedBy || '').trim(),
    }
    return updated
  })

  localStorage.setItem(STORAGE_KEY, JSON.stringify(nextRows))
  return updated
}

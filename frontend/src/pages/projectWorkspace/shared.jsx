import { useEffect, useRef, useState } from 'react'
import { getAssignments, getClasses, getProjectWorkspace, updateProjectWorkspace } from '../../api/odoo'

export const shell = 'px-8 pt-6 pb-8'
export const panel = 'rounded-xl border border-slate-200 bg-white p-5 shadow-sm'

export function useWorkspaceScope(preselected = {}) {
  const preferredClassIdRef = useRef(preselected?.classId ? String(preselected.classId) : '')
  const preferredAssignmentIdRef = useRef(preselected?.assignmentId ? String(preselected.assignmentId) : (preselected?.trabajoId ? String(preselected.trabajoId) : ''))
  const [classes, setClasses] = useState([])
  const [classId, setClassId] = useState('')
  const [assignments, setAssignments] = useState([])
  const [assignmentId, setAssignmentId] = useState('')
  const [workspace, setWorkspace] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let ignore = false
    async function loadClasses() {
      setLoading(true)
      setError('')
      try {
        const rows = await getClasses()
        if (ignore) return
        setClasses(rows || [])
        const preferredClass = preferredClassIdRef.current
        const classOptions = rows || []
        const preferredExists = preferredClass && classOptions.some((row) => String(row?.id) === preferredClass)
        setClassId(preferredExists ? preferredClass : (classOptions?.[0]?.id ? String(classOptions[0].id) : ''))
      } catch (err) {
        if (!ignore) setError(err?.message || 'No se pudieron cargar clases.')
      } finally {
        if (!ignore) setLoading(false)
      }
    }
    loadClasses()
    return () => { ignore = true }
  }, [])

  useEffect(() => {
    let ignore = false
    async function loadAssignments() {
      if (!classId) {
        setAssignments([])
        setAssignmentId('')
        return
      }
      setError('')
      try {
        const rows = await getAssignments(classId)
        if (ignore) return
        setAssignments(rows || [])
        const preferredAssignment = preferredAssignmentIdRef.current
        const assignmentOptions = rows || []
        const preferredExists = preferredAssignment && assignmentOptions.some((row) => String(row?.id) === preferredAssignment)
        setAssignmentId(preferredExists ? preferredAssignment : (assignmentOptions?.[0]?.id ? String(assignmentOptions[0].id) : ''))
      } catch (err) {
        if (!ignore) setError(err?.message || 'No se pudieron cargar tareas.')
      }
    }
    loadAssignments()
    return () => { ignore = true }
  }, [classId])

  useEffect(() => {
    let ignore = false
    async function loadWorkspace() {
      if (!assignmentId) {
        setWorkspace(null)
        return
      }
      setError('')
      try {
        const ws = await getProjectWorkspace(assignmentId)
        if (!ignore) setWorkspace(ws || null)
      } catch (err) {
        if (!ignore) setError(err?.message || 'No se pudo cargar el workspace del proyecto.')
      }
    }
    loadWorkspace()
    return () => { ignore = true }
  }, [assignmentId])

  const saveWorkspace = async (nextWorkspace) => {
    if (!assignmentId) return
    setSaving(true)
    setError('')
    try {
      const persisted = await updateProjectWorkspace(assignmentId, nextWorkspace)
      setWorkspace(persisted || nextWorkspace)
    } catch (err) {
      setError(err?.message || 'No se pudo guardar.')
    } finally {
      setSaving(false)
    }
  }

  return {
    classes,
    classId,
    setClassId,
    assignments,
    assignmentId,
    setAssignmentId,
    workspace,
    setWorkspace,
    saveWorkspace,
    loading,
    saving,
    error,
  }
}

export function ScopeSelectors({ scope, showClassSelector = true }) {
  const classOptions = scope.classes || []
  const assignmentOptions = scope.assignments || []
  const gridCols = showClassSelector ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'
  return (
    <div className={`grid ${gridCols} gap-3 mb-4`}>
      {showClassSelector && (
        <select value={scope.classId} onChange={(e) => scope.setClassId(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white">
          {classOptions.length === 0 && <option value="">Sin clases</option>}
          {classOptions.map((cls) => (
            <option key={cls.id} value={String(cls.id)}>{cls.name || cls.nombre || `Clase ${cls.id}`}</option>
          ))}
        </select>
      )}
      <select value={scope.assignmentId} onChange={(e) => scope.setAssignmentId(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white">
        {assignmentOptions.length === 0 && <option value="">Sin tareas</option>}
        {assignmentOptions.map((row) => (
          <option key={row.id} value={String(row.id)}>{row.name || `Tarea ${row.id}`}</option>
        ))}
      </select>
    </div>
  )
}

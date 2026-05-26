import { useEffect, useMemo, useState } from 'react'
import { DragDropContext, Draggable, Droppable } from '@hello-pangea/dnd'
import { getAssignments, getClasses, getProjectWorkspace, updateProjectWorkspace } from '../api/odoo'

const shell = 'px-8 pt-6 pb-8'
const panel = 'rounded-xl border border-slate-200 bg-white p-5 shadow-sm'
const STATUS_TO_COLUMN = {
  Pendiente: 'pendiente',
  'En curso': 'en_curso',
  'En revision': 'revision',
  Hecho: 'hecho',
}
const COLUMN_TO_STATUS = {
  pendiente: 'Pendiente',
  en_curso: 'En curso',
  revision: 'En revision',
  hecho: 'Hecho',
}

const mkId = () => Math.random().toString(36).slice(2, 9)

function useWorkspaceScope() {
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
        setClassId((rows?.[0]?.id ? String(rows[0].id) : ''))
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
        setAssignmentId((rows?.[0]?.id ? String(rows[0].id) : ''))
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

export function Planeacion() {
  const fases = [
    { id: 1, nombre: 'Analisis', inicio: '2026-01-10', fin: '2026-01-25', responsable: 'Ana', estado: 'Completada' },
    { id: 2, nombre: 'Diseno', inicio: '2026-01-26', fin: '2026-02-12', responsable: 'Luis', estado: 'En progreso' },
    { id: 3, nombre: 'Implementacion', inicio: '2026-02-13', fin: '2026-03-10', responsable: 'Marta', estado: 'Pendiente' },
  ]
  const badge = (estado) => {
    if (estado === 'Completada') return 'bg-emerald-100 text-emerald-700'
    if (estado === 'En progreso') return 'bg-amber-100 text-amber-700'
    return 'bg-slate-100 text-slate-600'
  }

  return (
    <div className={shell}>
      <div className={panel}>
        <h1 className="text-xl font-semibold text-slate-800 mb-4">Planificacion</h1>
        <div className="space-y-3">
          {fases.map((fase) => (
            <div key={fase.id} className="rounded-lg border border-slate-200 p-4 bg-slate-50">
              <div className="flex items-center justify-between">
                <p className="font-semibold text-slate-700">{fase.nombre}</p>
                <span className={`text-xs px-2 py-1 rounded-full ${badge(fase.estado)}`}>{fase.estado}</span>
              </div>
              <p className="text-sm text-slate-600 mt-2">Inicio: {fase.inicio} | Fin: {fase.fin} | Responsable: {fase.responsable}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

const makePdfLikePrint = (title, bodyHtml) => {
  const w = window.open('', '_blank', 'width=900,height=700')
  if (!w) return
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"/><title>${title}</title><style>body{font-family:Arial,Helvetica,sans-serif;padding:24px;color:#0f172a}header{border-bottom:3px solid #0f766e;padding-bottom:8px;margin-bottom:16px}footer{position:fixed;bottom:10px;left:24px;right:24px;border-top:1px solid #cbd5e1;padding-top:8px;font-size:12px;color:#475569}table{width:100%;border-collapse:collapse;margin-top:12px}th,td{padding:8px;border:1px solid #e2e8f0;text-align:left}h1,h2,h3{margin:0 0 12px 0}section{margin-bottom:24px}.brand{color:#0f766e;font-weight:700}</style></head><body><header><h1 class="brand">Sync Lab</h1><p style="margin:4px 0 0">Informe final del proyecto</p><p style="margin:4px 0 0;font-size:14px;color:#475569">Generado el ${new Date().toLocaleString()}</p></header>${bodyHtml}<footer>Sync Lab | Informe final del proyecto</footer></body></html>`)
  w.document.close()
  w.focus()
  w.print()
}

export function Tareas() {
  const scope = useWorkspaceScope()
  const [columns, setColumns] = useState({ pendiente: [], en_curso: [], revision: [], hecho: [] })

  useEffect(() => {
    const raw = Array.isArray(scope.workspace?.tasks) ? scope.workspace.tasks : []
    const mapped = { pendiente: [], en_curso: [], revision: [], hecho: [] }
    raw.forEach((task, index) => {
      const key = STATUS_TO_COLUMN[task?.status] || 'pendiente'
      mapped[key].push({
        id: String(task?.id || `task_${index + 1}`),
        title: task?.name || 'Tarea',
        priority: task?.priority || 'Media',
      })
    })
    setColumns(mapped)
  }, [scope.workspace])

  const labels = {
    pendiente: 'Pendiente',
    en_curso: 'En curso',
    revision: 'En revision',
    hecho: 'Hecho',
  }

  const onDragEnd = async (result) => {
    const { source, destination } = result
    if (!destination) return
    if (source.droppableId === destination.droppableId && source.index === destination.index) return

    const sourceList = Array.from(columns[source.droppableId])
    const [moved] = sourceList.splice(source.index, 1)

    if (source.droppableId === destination.droppableId) {
      sourceList.splice(destination.index, 0, moved)
      const nextColumns = { ...columns, [source.droppableId]: sourceList }
      setColumns(nextColumns)
      await persistColumns(nextColumns)
      return
    }

    const targetList = Array.from(columns[destination.droppableId])
    targetList.splice(destination.index, 0, moved)

    const nextColumns = {
      ...columns,
      [source.droppableId]: sourceList,
      [destination.droppableId]: targetList,
    }
    setColumns(nextColumns)
    await persistColumns(nextColumns)
  }

  const persistColumns = async (nextColumns) => {
    const tasks = Object.entries(nextColumns).flatMap(([column, list]) => list.map((item, index) => ({
      id: item.id,
      name: item.title,
      priority: item.priority || 'Media',
      status: COLUMN_TO_STATUS[column] || 'Pendiente',
      order: index,
    })))
    const current = scope.workspace && typeof scope.workspace === 'object' ? scope.workspace : {}
    await scope.saveWorkspace({ ...current, tasks })
  }

  const exportProjectPdf = () => {
    const ws = scope.workspace || {}
    const projectName = scope.assignments.find((a) => String(a.id) === String(scope.assignmentId))?.name || 'Proyecto sin nombre'
    const className = scope.classes.find((c) => String(c.id) === String(scope.classId))?.name || ''
    const phases = Array.isArray(ws.phases) ? ws.phases : []
    const tasksList = Array.isArray(ws.tasks) ? ws.tasks : []
    const deliverables = Array.isArray(ws.deliverables) ? ws.deliverables : []
    const deliveries = Array.isArray(ws.deliveries) ? ws.deliveries : []
    const evidenceRows = [
      ...deliverables.map((item) => ({ title: item.fase || 'Sin fase', description: item.notes || item.tipo || '', link: item.url || '', status: item.status || '' })),
      ...deliveries.map((item) => ({ title: item.studentName || `Estudiante ${item.userId || ''}`, description: item.privateComment || item.teacherFeedback || '', link: item.link || '', status: item.reviewStatus || '' })),
    ]

    const html = `
      <section>
        <h2>Portada</h2>
        <p><strong>Proyecto:</strong> ${projectName}</p>
        <p><strong>Clase:</strong> ${className}</p>
        <p><strong>Fecha:</strong> ${new Date().toLocaleDateString()}</p>
      </section>
      <section>
        <h2>Fases</h2>
        <table><thead><tr><th>Fase</th><th>Inicio</th><th>Entrega</th><th>Responsable</th><th>Estado</th></tr></thead><tbody>${phases.map((p) => `<tr><td>${p.name || p.nombre || ''}</td><td>${p.startDate || ''}</td><td>${p.endDate || p.dueDate || ''}</td><td>${p.responsible || ''}</td><td>${p.delivered ? 'Entregada' : (p.status || 'Pendiente')}</td></tr>`).join('')}</tbody></table>
      </section>
      <section>
        <h2>Evidencias</h2>
        <table><thead><tr><th>Elemento</th><th>Descripcion</th><th>Enlace</th><th>Estado</th></tr></thead><tbody>${evidenceRows.map((row) => `<tr><td>${row.title}</td><td>${row.description}</td><td>${row.link || ''}</td><td>${row.status}</td></tr>`).join('')}</tbody></table>
      </section>
      <section>
        <h2>Tareas</h2>
        <table><thead><tr><th>Tarea</th><th>Prioridad</th><th>Estado</th></tr></thead><tbody>${tasksList.map((task) => `<tr><td>${task.name || task.title || ''}</td><td>${task.priority || ''}</td><td>${task.status || ''}</td></tr>`).join('')}</tbody></table>
      </section>
    `

    makePdfLikePrint(`Informe final - ${projectName}`, html)
  }

  return (
    <div className={shell}>
      <div className={panel}>
        <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <h1 className="text-xl font-semibold text-slate-800">Tareas / Kanban</h1>
          <button onClick={exportProjectPdf} className="rounded-lg bg-[#1D9E75] px-4 py-2 text-sm font-semibold text-white">Descargar informe</button>
        </div>
        <ScopeSelectors scope={scope} />
        {scope.loading && <p className="text-xs text-slate-500 mb-3">Cargando datos...</p>}
        {scope.error && <p className="text-xs text-red-500 mb-3">{scope.error}</p>}
        {scope.saving && <p className="text-xs text-slate-500 mb-3">Guardando cambios...</p>}
        <DragDropContext onDragEnd={onDragEnd}>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            {Object.keys(columns).map((key) => (
              <Droppable key={key} droppableId={key}>
                {(provided) => (
                  <div ref={provided.innerRef} {...provided.droppableProps} className="rounded-lg border border-slate-200 bg-slate-50 p-3 min-h-[280px]">
                    <h2 className="text-sm font-semibold text-slate-700 mb-3">{labels[key]}</h2>
                    <div className="space-y-2">
                      {columns[key].map((task, index) => (
                        <Draggable key={task.id} draggableId={task.id} index={index}>
                          {(dragProvided) => (
                            <div
                              ref={dragProvided.innerRef}
                              {...dragProvided.draggableProps}
                              {...dragProvided.dragHandleProps}
                              className="rounded-md border border-slate-200 bg-white p-3 text-sm text-slate-700"
                            >
                              {task.title}
                            </div>
                          )}
                        </Draggable>
                      ))}
                    </div>
                    {provided.placeholder}
                  </div>
                )}
              </Droppable>
            ))}
          </div>
        </DragDropContext>
      </div>
    </div>
  )
}

export function Cronograma() {
  const fases = [
    { nombre: 'Analisis', inicio: 0, duracion: 20, retrasada: false },
    { nombre: 'Diseno', inicio: 22, duracion: 24, retrasada: true },
    { nombre: 'Implementacion', inicio: 48, duracion: 30, retrasada: false },
  ]
  return (
    <div className={shell}>
      <div className={panel}>
        <h1 className="text-xl font-semibold text-slate-800 mb-5">Cronograma</h1>
        <div className="space-y-4">
          {fases.map((f) => (
            <div key={f.nombre}>
              <div className="text-sm text-slate-700 mb-1">{f.nombre}</div>
              <div className="h-8 rounded bg-slate-100 relative overflow-hidden">
                <div
                  className="absolute top-1 bottom-1 rounded"
                  style={{
                    left: `${f.inicio}%`,
                    width: `${f.duracion}%`,
                    background: f.retrasada ? '#DC2626' : '#1D9E75',
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export function Incidencias() {
  const scope = useWorkspaceScope()
  const [titulo, setTitulo] = useState('')
  const [detalle, setDetalle] = useState('')
  const [responsable, setResponsable] = useState('')
  const [estado, setEstado] = useState('Abierta')
  const [prioridad, setPrioridad] = useState('Media')

  const bugs = useMemo(() => {
    const risks = Array.isArray(scope.workspace?.risks) ? scope.workspace.risks : []
    if (risks.length === 0) return []
    return risks.map((item, idx) => ({
      id: item?.id || `RISK-${idx + 1}`,
      titulo: item?.name || item?.title || item?.descripcion || 'Incidencia',
      detalle: item?.detail || item?.description || '',
      estado: item?.status || 'Abierta',
      prioridad: item?.priority || 'Media',
      responsable: item?.owner || item?.responsible || 'Sin responsable',
    }))
  }, [scope.workspace])

  const responsablesDisponibles = useMemo(() => {
    const selectedClass = (scope.classes || []).find((item) => String(item?.id) === String(scope.classId))
    const students = Array.isArray(selectedClass?.students) ? selectedClass.students : []
    const fromStudents = students.map((student) => String(student?.nombre || student?.name || '').trim()).filter(Boolean)
    const fromTeacher = String(selectedClass?.teacher_name || '').trim()
    const unique = new Set([fromTeacher, ...fromStudents].filter(Boolean))
    return Array.from(unique)
  }, [scope.classes, scope.classId])

  const addBug = async () => {
    const title = String(titulo || '').trim()
    if (!title) return
    const current = scope.workspace && typeof scope.workspace === 'object' ? scope.workspace : {}
    const risks = Array.isArray(current?.risks) ? current.risks : []
    const next = [
      ...risks,
      {
        id: `RISK-${Date.now()}`,
        title,
        detail: String(detalle || '').trim(),
        status: estado,
        priority: prioridad,
        owner: String(responsable || '').trim() || 'Sin responsable',
        createdAt: new Date().toISOString(),
      },
    ]
    await scope.saveWorkspace({ ...current, risks: next })
    setTitulo('')
    setDetalle('')
    setResponsable('')
    setEstado('Abierta')
    setPrioridad('Media')
  }

  const updateBug = async (id, patch) => {
    if (!id) return
    const current = scope.workspace && typeof scope.workspace === 'object' ? scope.workspace : {}
    const risks = Array.isArray(current?.risks) ? current.risks : []
    const next = risks.map((item) => {
      const itemId = item?.id || ''
      if (String(itemId) !== String(id)) return item
      return { ...item, ...patch, updatedAt: new Date().toISOString() }
    })
    await scope.saveWorkspace({ ...current, risks: next })
  }

  return (
    <div className={shell}><div className={panel}><h1 className="text-xl font-semibold text-slate-800 mb-4">Incidencias</h1>
      <ScopeSelectors scope={scope} />
      {scope.loading && <p className="text-xs text-slate-500 mb-3">Cargando datos...</p>}
      {scope.error && <p className="text-xs text-red-500 mb-3">{scope.error}</p>}
      {scope.saving && <p className="text-xs text-slate-500 mb-3">Guardando cambios...</p>}

      <div className="grid grid-cols-1 md:grid-cols-6 gap-2 mb-3">
        <input value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Bug o problema" className="rounded-lg border border-slate-300 px-3 py-2 text-sm md:col-span-2" />
        <input value={detalle} onChange={(e) => setDetalle(e.target.value)} placeholder="Descripcion corta" className="rounded-lg border border-slate-300 px-3 py-2 text-sm md:col-span-2" />
        <select value={responsable} onChange={(e) => setResponsable(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
          <option value="">Sin responsable</option>
          {responsablesDisponibles.map((name) => <option key={`resp-opt-${name}`} value={name}>{name}</option>)}
        </select>
        <select value={estado} onChange={(e) => setEstado(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
          <option>Abierta</option>
          <option>En progreso</option>
          <option>Bloqueada</option>
          <option>Resuelta</option>
        </select>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-6 gap-2 mb-4">
        <select value={prioridad} onChange={(e) => setPrioridad(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm md:col-span-2">
          <option>Alta</option>
          <option>Media</option>
          <option>Baja</option>
        </select>
        <button onClick={addBug} className="rounded-lg text-white text-sm px-3 py-2 md:col-span-2" style={{ background: '#1D9E75' }}>Registrar incidencia</button>
      </div>

      <table className="w-full text-sm"><thead><tr className="text-left text-slate-500"><th>ID</th><th>Titulo</th><th>Estado</th><th>Prioridad</th><th>Responsable</th></tr></thead>
      <tbody>{bugs.map((b) => <tr key={b.id} className="border-t border-slate-200"><td className="py-2">{b.id}</td><td><div className="font-medium text-slate-700">{b.titulo}</div>{b.detalle ? <div className="text-xs text-slate-500">{b.detalle}</div> : null}</td><td><select value={b.estado} onChange={(e) => updateBug(b.id, { status: e.target.value })} className="rounded-md border border-slate-300 px-2 py-1 text-xs"><option>Abierta</option><option>En progreso</option><option>Bloqueada</option><option>Resuelta</option></select></td><td><select value={b.prioridad} onChange={(e) => updateBug(b.id, { priority: e.target.value })} className="rounded-md border border-slate-300 px-2 py-1 text-xs"><option>Alta</option><option>Media</option><option>Baja</option></select></td><td><select value={b.responsable === 'Sin responsable' ? '' : b.responsable} onChange={(e) => updateBug(b.id, { owner: e.target.value || 'Sin responsable' })} className="rounded-md border border-slate-300 px-2 py-1 text-xs"><option value="">Sin responsable</option>{responsablesDisponibles.map((name) => <option key={`resp-row-${b.id}-${name}`} value={name}>{name}</option>)}</select></td></tr>)}</tbody></table>
      {bugs.length === 0 && <p className="text-xs text-slate-500 mt-3">No hay incidencias registradas en este proyecto.</p>}
    </div></div>
  )
}

export function Versiones() {
  const scope = useWorkspaceScope()
  const [newName, setNewName] = useState('')
  const [newNotes, setNewNotes] = useState('')
  const deliverables = Array.isArray(scope.workspace?.deliverables) ? scope.workspace.deliverables : []

  const addVersion = async () => {
    const name = String(newName || '').trim()
    if (!name) return
    const current = scope.workspace && typeof scope.workspace === 'object' ? scope.workspace : {}
    const next = [
      ...deliverables,
      {
        id: `deliv_${Date.now()}`,
        name,
        status: 'Borrador',
        notes: newNotes || 'Sin notas.',
        version: `v1.${deliverables.length}`,
        createdAt: new Date().toISOString(),
      },
    ]
    await scope.saveWorkspace({ ...current, deliverables: next })
    setNewName('')
    setNewNotes('')
  }

  return (
    <div className={shell}>
      <div className={panel}>
        <h1 className="text-xl font-semibold text-slate-800 mb-4">Versiones</h1>
        <ScopeSelectors scope={scope} />
        {scope.loading && <p className="text-xs text-slate-500 mb-3">Cargando datos...</p>}
        {scope.error && <p className="text-xs text-red-500 mb-3">{scope.error}</p>}
        {scope.saving && <p className="text-xs text-slate-500 mb-3">Guardando cambios...</p>}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-3">
          <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Nombre del entregable" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          <input value={newNotes} onChange={(e) => setNewNotes(e.target.value)} placeholder="Notas de version" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          <button onClick={addVersion} className="rounded-lg text-white text-sm px-3 py-2" style={{ background: '#1D9E75' }}>Agregar version</button>
        </div>
        <div className="space-y-3">
          {deliverables.map((item, idx) => (
            <div key={item.id || idx} className="rounded-lg border border-slate-200 p-4 bg-slate-50">
              <p className="font-semibold text-slate-700">{item.name || `Entregable ${idx + 1}`}</p>
              <p className="text-sm text-slate-600">{item.version || `v1.${idx}` } - {item.createdAt ? new Date(item.createdAt).toLocaleDateString() : 'Sin fecha'}</p>
              <p className="text-sm text-slate-600">{item.notes || 'Sin notas.'}</p>
            </div>
          ))}
        </div>
        {deliverables.length === 0 && <p className="text-xs text-slate-500 mt-3">No hay versiones registradas.</p>}
      </div>
    </div>
  )
}

export function Evidencias() {
  const scope = useWorkspaceScope()
  const [tipo, setTipo] = useState('Imagen')
  const [descripcion, setDescripcion] = useState('')
  const evidencias = Array.isArray(scope.workspace?.evidence) ? scope.workspace.evidence : []

  const addEvidence = async () => {
    const text = String(descripcion || '').trim()
    if (!text) return
    const current = scope.workspace && typeof scope.workspace === 'object' ? scope.workspace : {}
    const next = [
      ...evidencias,
      {
        id: `ev_${Date.now()}`,
        type: tipo,
        detalle: text,
        date: new Date().toISOString(),
      },
    ]
    await scope.saveWorkspace({ ...current, evidence: next })
    setDescripcion('')
  }

  return (
    <div className={shell}><div className={panel}><h1 className="text-xl font-semibold text-slate-800 mb-4">Evidencias</h1>
      <ScopeSelectors scope={scope} />
      {scope.loading && <p className="text-xs text-slate-500 mb-3">Cargando datos...</p>}
      {scope.error && <p className="text-xs text-red-500 mb-3">{scope.error}</p>}
      {scope.saving && <p className="text-xs text-slate-500 mb-3">Guardando cambios...</p>}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-3">
        <select value={tipo} onChange={(e) => setTipo(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white">
          <option>Imagen</option>
          <option>Video</option>
          <option>Documento</option>
        </select>
        <input value={descripcion} onChange={(e) => setDescripcion(e.target.value)} placeholder="Descripcion de evidencia" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <button onClick={addEvidence} className="rounded-lg text-white text-sm px-3 py-2" style={{ background: '#1D9E75' }}>Agregar evidencia</button>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">{evidencias.map((c, idx) => <div key={c.id || idx} className="rounded-lg border border-slate-200 p-4"><div className="h-28 rounded bg-slate-100 mb-3" /><p className="font-semibold text-slate-700">{c.type || 'Evidencia'}</p><p className="text-sm text-slate-600">{c.detalle || 'Sin descripcion'}</p><p className="text-xs text-slate-500 mt-2">{c.date ? new Date(c.date).toLocaleDateString() : 'Sin fecha'}</p></div>)}</div>
      {evidencias.length === 0 && <p className="text-xs text-slate-500 mt-3">No hay evidencias registradas.</p>}
    </div></div>
  )
}

export function Bitacora() {
  const scope = useWorkspaceScope()
  const [entry, setEntry] = useState('')
  const logs = Array.isArray(scope.workspace?.technicalLog) ? scope.workspace.technicalLog : []

  const addLog = async () => {
    const text = String(entry || '').trim()
    if (!text) return
    const current = scope.workspace && typeof scope.workspace === 'object' ? scope.workspace : {}
    const next = [
      {
        id: `log_${Date.now()}`,
        author: 'Usuario',
        decision: text,
        incidencia: '',
        solucion: '',
        at: new Date().toISOString(),
      },
      ...logs,
    ]
    await scope.saveWorkspace({ ...current, technicalLog: next })
    setEntry('')
  }

  return (
    <div className={shell}>
      <div className={panel}>
        <h1 className="text-xl font-semibold text-slate-800 mb-4">Bitacora</h1>
        <ScopeSelectors scope={scope} />
        {scope.loading && <p className="text-xs text-slate-500 mb-3">Cargando datos...</p>}
        {scope.error && <p className="text-xs text-red-500 mb-3">{scope.error}</p>}
        {scope.saving && <p className="text-xs text-slate-500 mb-3">Guardando cambios...</p>}
        <div className="flex gap-2 mb-3">
          <input value={entry} onChange={(e) => setEntry(e.target.value)} className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="Nueva entrada de bitacora" />
          <button onClick={addLog} className="rounded-lg text-white text-sm px-3 py-2" style={{ background: '#1D9E75' }}>Agregar</button>
        </div>
        <div className="space-y-3">
          {logs.map((l, idx) => (
            <div key={l.id || idx} className="rounded-lg border border-slate-200 p-4 bg-slate-50">
              <p className="text-xs text-slate-500">{l.at ? new Date(l.at).toLocaleString() : 'Sin fecha'} - {l.author || 'Usuario'}</p>
              <p className="text-sm text-slate-700 mt-1">{l.decision || l.incidencia || l.solucion || 'Entrada'}</p>
            </div>
          ))}
        </div>
        {logs.length === 0 && <p className="text-xs text-slate-500 mt-3">No hay entradas en bitacora.</p>}
      </div>
    </div>
  )
}

export function Rubricas() {
  const scope = useWorkspaceScope()
  const criterios = Array.isArray(scope.workspace?.rubric?.criteria) ? scope.workspace.rubric.criteria : []

  const addRubric = async () => {
    const current = scope.workspace && typeof scope.workspace === 'object' ? scope.workspace : {}
    const nextCriteria = [
      ...criterios,
      {
        id: `crit_${Date.now()}`,
        name: `Criterio ${criterios.length + 1}`,
        weight: 20,
        levels: { Excelente: 20, Bueno: 16, Regular: 12, Insuficiente: 8 },
        comment: '',
      },
    ]
    await scope.saveWorkspace({
      ...current,
      rubric: {
        ...(current.rubric || {}),
        criteria: nextCriteria,
        evaluation: current.rubric?.evaluation || { scores: {}, finalGrade: 0 },
      },
    })
  }

  return (
    <div className={shell}><div className={panel}><div className="flex items-center justify-between mb-4"><h1 className="text-xl font-semibold text-slate-800">Rubricas</h1><button onClick={addRubric} className="px-3 py-2 rounded-lg text-white text-sm" style={{ background: '#1D9E75' }}>Crear rubrica</button></div>
      <ScopeSelectors scope={scope} />
      {scope.loading && <p className="text-xs text-slate-500 mb-3">Cargando datos...</p>}
      {scope.error && <p className="text-xs text-red-500 mb-3">{scope.error}</p>}
      {scope.saving && <p className="text-xs text-slate-500 mb-3">Guardando cambios...</p>}
      <table className="w-full text-sm"><thead><tr className="text-left text-slate-500"><th>Criterio</th><th>Basico</th><th>Intermedio</th><th>Avanzado</th></tr></thead><tbody>{criterios.map((c) => <tr key={c.id || c.name} className="border-t border-slate-200"><td className="py-2">{c.name || 'Criterio'}</td><td>{c.levels?.Insuficiente ?? '-'}</td><td>{c.levels?.Regular ?? '-'}</td><td>{c.levels?.Excelente ?? '-'}</td></tr>)}</tbody></table>
      {criterios.length === 0 && <p className="text-xs text-slate-500 mt-3">No hay rubricas registradas en este proyecto.</p>}
    </div></div>
  )
}

export function Calificaciones() {
  const scope = useWorkspaceScope()
  const rows = useMemo(() => {
    const students = Array.isArray(scope.classes.find((c) => String(c.id) === String(scope.classId))?.students)
      ? scope.classes.find((c) => String(c.id) === String(scope.classId))?.students
      : []
    const criteria = Array.isArray(scope.workspace?.rubric?.criteria) ? scope.workspace.rubric.criteria : []
    const finalGrade = Number(scope.workspace?.rubric?.evaluation?.finalGrade || 0)
    if (students.length === 0) return []
    return students.map((student, idx) => {
      const c1 = Number(criteria?.[0]?.weight || 0)
      const c2 = Number(criteria?.[1]?.weight || 0)
      const total = Math.max(0, Math.min(100, finalGrade || (c1 + c2)))
      return { nombre: student?.nombre || student?.name || `Estudiante ${idx + 1}`, c1, c2, total }
    })
  }, [scope.classes, scope.classId, scope.workspace])
  return (
    <div className={shell}>
      <div className={panel}>
        <h1 className="text-xl font-semibold text-slate-800 mb-4">Calificaciones</h1>
        <ScopeSelectors scope={scope} />
        {scope.loading && <p className="text-xs text-slate-500 mb-3">Cargando datos...</p>}
        {scope.error && <p className="text-xs text-red-500 mb-3">{scope.error}</p>}
        <TablePageInner headers={['Grupo/Estudiante', 'Criterio 1', 'Criterio 2', 'Total']} rows={rows.map((r) => [r.nombre, r.c1, r.c2, r.total])} />
      </div>
    </div>
  )
}

function ScopeSelectors({ scope }) {
  const classOptions = scope.classes || []
  const assignmentOptions = scope.assignments || []
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
      <select value={scope.classId} onChange={(e) => scope.setClassId(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white">
        {classOptions.length === 0 && <option value="">Sin clases</option>}
        {classOptions.map((cls) => (
          <option key={cls.id} value={String(cls.id)}>{cls.name || cls.nombre || `Clase ${cls.id}`}</option>
        ))}
      </select>
      <select value={scope.assignmentId} onChange={(e) => scope.setAssignmentId(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white">
        {assignmentOptions.length === 0 && <option value="">Sin tareas</option>}
        {assignmentOptions.map((row) => (
          <option key={row.id} value={String(row.id)}>{row.name || `Tarea ${row.id}`}</option>
        ))}
      </select>
    </div>
  )
}

export function Retroalimentacion() {
  const scope = useWorkspaceScope()
  const items = useMemo(() => {
    const raw = Array.isArray(scope.workspace?.deliverables) ? scope.workspace.deliverables : []
    return raw.map((d, i) => ({
      entrega: d?.name || d?.titulo || `Entregable ${i + 1}`,
      estado: d?.status || 'Devuelto',
      comentario: d?.notes || 'Sin comentarios.',
    }))
  }, [scope.workspace])
  return (
    <div className={shell}>
      <div className={panel}>
        <h1 className="text-xl font-semibold text-slate-800 mb-4">Retroalimentacion</h1>
        <ScopeSelectors scope={scope} />
        {scope.loading && <p className="text-xs text-slate-500 mb-3">Cargando datos...</p>}
        {scope.error && <p className="text-xs text-red-500 mb-3">{scope.error}</p>}
        <div className="space-y-3">{items.map((i, idx) => <div key={idx} className="rounded-lg border border-slate-200 p-4 bg-slate-50"><p className="font-semibold text-slate-700">{i.entrega} - {i.estado}</p><p className="text-sm text-slate-600">{i.comentario}</p></div>)}</div>
        {items.length === 0 && <p className="text-xs text-slate-500 mt-3">No hay historial de retroalimentacion.</p>}
      </div>
    </div>
  )
}

export function Asistencia() {
  const scope = useWorkspaceScope()
  const rows = Array.isArray(scope.workspace?.attendance) ? scope.workspace.attendance : []
  return (
    <div className={shell}><div className={panel}><h1 className="text-xl font-semibold text-slate-800 mb-4">Asistencia</h1>
      <ScopeSelectors scope={scope} />
      {scope.loading && <p className="text-xs text-slate-500 mb-3">Cargando datos...</p>}
      {scope.error && <p className="text-xs text-red-500 mb-3">{scope.error}</p>}
      <table className="w-full text-sm"><thead><tr className="text-left text-slate-500"><th>Reunion</th><th>Detalle</th></tr></thead><tbody>{rows.map((r, idx) => <tr key={r.id || idx} className="border-t border-slate-200"><td className="py-2">{r.meeting || r.reunion || `Reunion ${idx + 1}`}</td><td>{r.notes || r.detalle || 'Sin detalle'}</td></tr>)}</tbody></table>
      {rows.length === 0 && <p className="text-xs text-slate-500 mt-3">No hay registros de asistencia.</p>}
    </div></div>
  )
}

export function Mensajes() {
  const scope = useWorkspaceScope()
  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState('')

  useEffect(() => {
    const items = Array.isArray(scope.workspace?.technicalLog) ? scope.workspace.technicalLog : []
    setMessages(items.map((item, idx) => ({
      id: item?.id || `msg_${idx + 1}`,
      autor: item?.author || 'Equipo',
      texto: item?.decision || item?.incidencia || item?.solucion || 'Mensaje',
    })))
  }, [scope.workspace])

  const send = () => {
    if (!draft.trim()) return
    const next = [...messages, { id: `msg_${Date.now()}`, autor: 'Yo', texto: draft.trim() }]
    setMessages(next)
    setDraft('')
    const current = scope.workspace && typeof scope.workspace === 'object' ? scope.workspace : {}
    const technicalLog = next.map((m) => ({
      id: m.id,
      author: m.autor,
      decision: m.texto,
      incidencia: '',
      solucion: '',
    }))
    scope.saveWorkspace({ ...current, technicalLog })
  }
  return (
    <div className={shell}><div className={panel}><h1 className="text-xl font-semibold text-slate-800 mb-4">Mensajes</h1>
      <ScopeSelectors scope={scope} />
      {scope.loading && <p className="text-xs text-slate-500 mb-3">Cargando datos...</p>}
      {scope.error && <p className="text-xs text-red-500 mb-3">{scope.error}</p>}
      <div className="space-y-2 mb-4">{messages.map((m) => <div key={m.id} className="rounded-md border border-slate-200 p-3"><p className="text-xs text-slate-500">{m.autor}</p><p className="text-sm text-slate-700">{m.texto}</p></div>)}</div>
      <div className="flex gap-2"><input value={draft} onChange={(e) => setDraft(e.target.value)} className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="Escribe un comentario..." /><button onClick={send} className="px-4 py-2 rounded-lg text-white text-sm" style={{ background: '#1D9E75' }}>Enviar</button></div>
    </div></div>
  )
}

export function Repositorio() {
  const files = [
    { nombre: 'Plantilla informe.docx', tipo: 'Documento' },
    { nombre: 'Formato rubrica.xlsx', tipo: 'Hoja de calculo' },
  ]
  return (
    <div className={shell}><div className={panel}><h1 className="text-xl font-semibold text-slate-800 mb-4">Repositorio</h1>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">{files.map((f) => <div key={f.nombre} className="rounded-lg border border-slate-200 p-4 flex items-center justify-between"><div><p className="font-semibold text-slate-700">{f.nombre}</p><p className="text-sm text-slate-500">{f.tipo}</p></div><button className="text-sm text-[#1D9E75] font-semibold">Descargar</button></div>)}</div>
    </div></div>
  )
}

export function Indicadores() {
  const scope = useWorkspaceScope()
  const metrics = useMemo(() => {
    const tasks = Array.isArray(scope.workspace?.tasks) ? scope.workspace.tasks : []
    const deliverables = Array.isArray(scope.workspace?.deliverables) ? scope.workspace.deliverables : []
    const done = tasks.filter((t) => String(t?.status || '').toLowerCase() === 'hecho').length
    const taskPct = tasks.length ? Math.round((done / tasks.length) * 100) : 0
    const onTime = deliverables.filter((d) => String(d?.status || '').toLowerCase().includes('aprob')).length
    const deliveryPct = deliverables.length ? Math.round((onTime / deliverables.length) * 100) : 0
    return [
      { label: 'Tareas completas', value: `${taskPct}%` },
      { label: 'Entregas a tiempo', value: `${deliveryPct}%` },
    ]
  }, [scope.workspace])
  const grupos = useMemo(() => {
    const students = scope.classes.find((c) => String(c.id) === String(scope.classId))?.students || []
    return students.map((s, idx) => ({ nombre: s?.nombre || s?.name || `Estudiante ${idx + 1}`, progreso: Math.max(30, Math.min(100, 60 + (idx * 7))) }))
  }, [scope.classes, scope.classId])
  return (
    <div className={shell}><div className={panel}><h1 className="text-xl font-semibold text-slate-800 mb-4">Indicadores</h1>
      <ScopeSelectors scope={scope} />
      {scope.loading && <p className="text-xs text-slate-500 mb-3">Cargando datos...</p>}
      {scope.error && <p className="text-xs text-red-500 mb-3">{scope.error}</p>}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-5">{metrics.map((m) => <div key={m.label} className="rounded-lg border border-slate-200 p-4"><p className="text-sm text-slate-500">{m.label}</p><p className="text-2xl font-bold text-slate-800">{m.value}</p></div>)}</div>
      <div className="space-y-3">{grupos.map((g) => <div key={g.nombre}><div className="flex justify-between text-sm"><span>{g.nombre}</span><span>{g.progreso}%</span></div><div className="h-2 rounded bg-slate-200"><div className="h-2 rounded" style={{ width: `${g.progreso}%`, background: '#1D9E75' }} /></div></div>)}</div>
    </div></div>
  )
}

export function Galeria() {
  const projects = [
    { equipo: 'Equipo A', nombre: 'Sistema de riego IoT', ficha: 'Sensores + dashboard web' },
    { equipo: 'Equipo B', nombre: 'App de inventario escolar', ficha: 'React + API REST' },
  ]
  return <SimpleCards title="Galeria publica" items={projects} />
}

export function Exportar() {
  return (
    <div className={shell}><div className={panel}><h1 className="text-xl font-semibold text-slate-800 mb-4">Exportar informe</h1>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3"><input className="rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="Proyecto" /><select className="rounded-lg border border-slate-300 px-3 py-2 text-sm"><option>Periodo 2026-2027</option></select><select className="rounded-lg border border-slate-300 px-3 py-2 text-sm"><option>Incluir anexos</option></select></div>
      <button className="mt-4 px-4 py-2 rounded-lg text-white text-sm" style={{ background: '#1D9E75' }}>Generar PDF</button>
    </div></div>
  )
}

export function Historial() {
  const [year, setYear] = useState('2026-2027')
  const grouped = useMemo(() => ({
    '2026-2027': ['TaskLine Campus', 'Laboratorio IoT'],
    '2025-2026': ['App Biblioteca', 'Sistema Asistencia'],
  }), [])
  return (
    <div className={shell}><div className={panel}><div className="flex items-center justify-between mb-4"><h1 className="text-xl font-semibold text-slate-800">Historial academico</h1><select value={year} onChange={(e) => setYear(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm"><option>2026-2027</option><option>2025-2026</option></select></div>
      <div className="space-y-2">{(grouped[year] || []).map((p) => <div key={p} className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">{p}</div>)}</div>
    </div></div>
  )
}

function SimpleList({ title, rows, render }) {
  return (
    <div className={shell}><div className={panel}><h1 className="text-xl font-semibold text-slate-800 mb-4">{title}</h1><div className="space-y-3">{rows.map((row, i) => <div key={i} className="rounded-lg border border-slate-200 p-4 bg-slate-50">{render(row)}</div>)}</div></div></div>
  )
}

function SimpleCards({ title, items }) {
  return (
    <div className={shell}><div className={panel}><h1 className="text-xl font-semibold text-slate-800 mb-4">{title}</h1><div className="grid grid-cols-1 md:grid-cols-2 gap-4">{items.map((p) => <div key={p.nombre} className="rounded-lg border border-slate-200 p-4"><div className="h-28 rounded bg-slate-100 mb-2" /><p className="font-semibold text-slate-700">{p.nombre}</p><p className="text-sm text-slate-600">{p.equipo}</p><p className="text-sm text-slate-500 mt-1">{p.ficha}</p></div>)}</div></div></div>
  )
}

function TablePage({ title, headers, rows }) {
  return (
    <div className={shell}><div className={panel}><h1 className="text-xl font-semibold text-slate-800 mb-4">{title}</h1><table className="w-full text-sm"><thead><tr className="text-left text-slate-500">{headers.map((h) => <th key={h}>{h}</th>)}</tr></thead><tbody>{rows.map((r, i) => <tr key={i} className="border-t border-slate-200">{r.map((c, j) => <td key={j} className="py-2">{c}</td>)}</tr>)}</tbody></table></div></div>
  )
}

function TablePageInner({ headers, rows }) {
  return (
    <table className="w-full text-sm">
      <thead><tr className="text-left text-slate-500">{headers.map((h) => <th key={h}>{h}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i} className="border-t border-slate-200">{r.map((c, j) => <td key={j} className="py-2">{c}</td>)}</tr>)}</tbody>
    </table>
  )
}

import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getCatalogoProyectos, getFasesKey, getGroupMembersFromProject, getTareasKey, readJson, writeJson } from '../../utils/localStorageData'

const FASES = ['Analisis', 'Diseno', 'Implementacion', 'Pruebas', 'Entrega']
const PRIORIDADES = ['Alta', 'Media', 'Baja']

export default function GestionTareas() {
  const navigate = useNavigate()
  const [proyectos, setProyectos] = useState([])
  const [proyectoId, setProyectoId] = useState('')
  const [fase, setFase] = useState(FASES[0])
  const [tareas, setTareas] = useState([])
  const [fasesProyecto, setFasesProyecto] = useState([])
  const [form, setForm] = useState({
    nombre: '',
    prioridad: PRIORIDADES[1],
    responsable: '',
  })

  useEffect(() => {
    setProyectos(getCatalogoProyectos())
  }, [])

  const proyectoActivo = useMemo(
    () => proyectos.find((item) => String(item.id) === String(proyectoId)) || null,
    [proyectos, proyectoId]
  )

  const responsables = useMemo(
    () => getGroupMembersFromProject(proyectoActivo),
    [proyectoActivo]
  )

  useEffect(() => {
    if (!proyectoId || !fase) {
      setTareas([])
      return
    }

    const key = getTareasKey(proyectoId, fase)
    const stored = readJson(key, [])
    setTareas(Array.isArray(stored) ? stored : [])
  }, [proyectoId, fase])

  useEffect(() => {
    if (!proyectoId) {
      setFasesProyecto([])
      return
    }
    const stored = readJson(getFasesKey(proyectoId), [])
    setFasesProyecto(Array.isArray(stored) ? stored : [])
  }, [proyectoId])

  const deliveredCount = fasesProyecto.filter((phase) => {
    const doneByFlag = Boolean(phase?.delivered)
    const doneByStatus = String(phase?.estado || phase?.status || '').toLowerCase() === 'hecho'
    return doneByFlag || doneByStatus
  }).length
  const phaseTotal = fasesProyecto.length
  const estadoGlobal = phaseTotal === 0 || deliveredCount === 0
    ? 'Pendiente'
    : deliveredCount < phaseTotal
      ? 'En curso'
      : 'Hecho'

  const persistTareas = (next) => {
    if (!proyectoId || !fase) return
    writeJson(getTareasKey(proyectoId, fase), next)
    setTareas(next)
  }

  const onAgregar = () => {
    if (!proyectoId || !fase) return
    if (!form.nombre.trim()) return

    const next = [
      ...tareas,
      {
        id: String(Date.now()),
        nombre: form.nombre.trim(),
        prioridad: form.prioridad,
        responsable: form.responsable,
      },
    ]

    persistTareas(next)
    setForm({
      nombre: '',
      prioridad: PRIORIDADES[1],
      responsable: '',
    })
  }

  return (
    <div className="min-h-screen bg-[#F0F8F7] px-6 py-8">
      <div className="mx-auto w-full max-w-6xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold text-slate-800">Gestion de tareas</h1>
          <button type="button" onClick={() => navigate('/dashboard')} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-600">
            Ir al dashboard
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-slate-700">Proyecto</span>
            <select
              value={proyectoId}
              onChange={(e) => setProyectoId(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
            >
              <option value="">Selecciona un proyecto</option>
              {proyectos.map((project) => (
                <option key={project.id} value={project.id}>{project.titulo}</option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1 block text-sm font-medium text-slate-700">Fase</span>
            <select
              value={fase}
              onChange={(e) => setFase(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
            >
              {FASES.map((phase) => (
                <option key={phase} value={phase}>{phase}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <h2 className="mb-3 text-sm font-semibold text-slate-700">Nueva tarea</h2>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-5">
            <input
              value={form.nombre}
              onChange={(e) => setForm((prev) => ({ ...prev, nombre: e.target.value }))}
              placeholder="Nombre de la tarea"
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm lg:col-span-2"
            />
            <select
              value={form.prioridad}
              onChange={(e) => setForm((prev) => ({ ...prev, prioridad: e.target.value }))}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
            >
              {PRIORIDADES.map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
            <select
              value={form.responsable}
              onChange={(e) => setForm((prev) => ({ ...prev, responsable: e.target.value }))}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
            >
              <option value="">Selecciona responsable</option>
              {responsables.map((persona) => (
                <option key={`${persona.id}-${persona.nombre}`} value={persona.nombre}>{persona.nombre}</option>
              ))}
            </select>
            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={onAgregar}
                className="rounded-lg bg-[#1C2B2A] px-4 py-2 text-sm font-semibold text-white"
              >
                Agregar tarea
              </button>
            </div>
          </div>
        </div>

        <div className="mt-6 rounded-xl border border-slate-200 bg-white p-3">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-700">Tareas</h3>
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${statusBadge(estadoGlobal)}`}>{estadoGlobal}</span>
          </div>
          <div className="space-y-3">
            {tareas.map((task) => (
              <article key={task.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div className="text-sm font-medium text-slate-800">{task.nombre}</div>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${priorityBadge(task.prioridad)}`}>
                    {task.prioridad}
                  </span>
                  <span className="text-xs text-slate-600">{task.responsable || 'Sin responsable'}</span>
                </div>
                <div className="mt-2 text-xs">
                  <span className={`rounded-full px-2 py-0.5 font-semibold ${statusBadge(estadoGlobal)}`}>{estadoGlobal}</span>
                </div>
              </article>
            ))}
            {tareas.length === 0 && (
              <div className="rounded-lg border border-dashed border-slate-200 p-3 text-xs text-slate-400">
                Sin tareas
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

function priorityBadge(priority) {
  if (priority === 'Alta') return 'bg-red-100 text-red-700'
  if (priority === 'Media') return 'bg-amber-100 text-amber-700'
  return 'bg-slate-200 text-slate-700'
}

function statusBadge(status) {
  if (status === 'Hecho') return 'bg-emerald-100 text-emerald-700'
  if (status === 'En curso') return 'bg-amber-100 text-amber-700'
  return 'bg-slate-100 text-slate-600'
}

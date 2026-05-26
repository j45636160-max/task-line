import { useEffect, useMemo, useState } from 'react'
import { getAssignments } from '../api/odoo'

const PRIORITY_COLORS = {
  Alta: { bg: 'rgba(220,38,38,0.12)', text: '#B91C1C' },
  Media: { bg: 'rgba(245,158,11,0.16)', text: '#B45309' },
  Baja: { bg: 'rgba(34,197,94,0.12)', text: '#166534' },
}

const getPriority = (text) => {
  const raw = String(text || '').toLowerCase()
  if (raw.includes('alta')) return 'Alta'
  if (raw.includes('baja')) return 'Baja'
  return 'Media'
}

const parseDueDate = (comments) => {
  const text = String(comments || '')
  const line = text
    .split('\n')
    .map((item) => item.trim())
    .find((item) => item.toLowerCase().startsWith('fecha de entrega:'))
  const value = line ? line.split(':').slice(1).join(':').trim() : ''
  if (!value || value.toLowerCase() === 'sin fecha') return null
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return null
  return parsed
}

const startOfMonth = (d) => new Date(d.getFullYear(), d.getMonth(), 1)

export default function Calendar({ talleres = [], usuario, esDocente = false, onOpenGantt = null }) {
  const [baseMonth, setBaseMonth] = useState(startOfMonth(new Date()))
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [tasks, setTasks] = useState([])
  const [selectedDay, setSelectedDay] = useState(null)

  useEffect(() => {
    let ignore = false
    async function load() {
      setLoading(true)
      setError('')
      try {
        const entriesByClass = await Promise.all((talleres || []).map(async (taller) => {
          const rows = await getAssignments(taller.id)
          return (rows || []).map((row) => ({ row, taller }))
        }))

        const next = entriesByClass.flat().map(({ row, taller }) => {
          const due = parseDueDate(row?.comentarios || '')
          return {
            id: `${taller.id}-${row.id}`,
            assignmentId: row.id,
            titulo: row?.name || 'Tarea',
            tallerId: taller.id,
            taller: taller.nombre,
            profesor: taller.docente || 'Docente',
            descripcion: row?.descripcion || '',
            prioridad: getPriority(row?.comentarios || ''),
            dueDate: due,
            dueLabel: due ? due.toLocaleDateString('es-DO') : 'Sin fecha',
            progreso: 0,
          }
        }).filter((item) => item.dueDate)

        if (!ignore) setTasks(next)
      } catch (err) {
        if (!ignore) setError(err?.message || 'No se pudo cargar el calendario de tareas.')
      } finally {
        if (!ignore) setLoading(false)
      }
    }
    load()
    return () => { ignore = true }
  }, [talleres, usuario?.id, esDocente])

  const monthLabel = useMemo(() => baseMonth.toLocaleDateString('es-DO', { month: 'long', year: 'numeric' }), [baseMonth])

  const days = useMemo(() => {
    const firstDay = new Date(baseMonth.getFullYear(), baseMonth.getMonth(), 1)
    const blanks = firstDay.getDay()
    const totalDays = new Date(baseMonth.getFullYear(), baseMonth.getMonth() + 1, 0).getDate()
    const result = []
    for (let i = 0; i < blanks; i += 1) result.push({ type: 'blank', key: `b-${i}` })
    for (let d = 1; d <= totalDays; d += 1) result.push({ type: 'day', key: `d-${d}`, day: d })
    return result
  }, [baseMonth])

  const tasksByDay = useMemo(() => {
    const bucket = {}
    tasks.forEach((task) => {
      const d = task.dueDate
      if (!d) return
      if (d.getMonth() !== baseMonth.getMonth() || d.getFullYear() !== baseMonth.getFullYear()) return
      const day = d.getDate()
      if (!bucket[day]) bucket[day] = []
      bucket[day].push(task)
    })
    return bucket
  }, [tasks, baseMonth])

  const urgentDashboard = useMemo(() => {
    return [...tasks]
      .sort((a, b) => a.dueDate - b.dueDate)
      .slice(0, 8)
  }, [tasks])

  const selectedTasks = selectedDay ? (tasksByDay[selectedDay] || []) : []

  return (
    <div className="px-8 pt-6 pb-8">
      <div className="rounded-2xl border border-[#a8e4d8] bg-gradient-to-br from-white via-[#f5fdfb] to-[#e8f7f3] p-5 shadow-[0_18px_40px_-26px_rgba(15,118,110,0.45)]">
        <div className="flex items-center justify-between mb-4">
          <div>
            <div className="text-sm font-semibold text-slate-800">Calendario de tareas asignadas</div>
            <div className="text-xs text-slate-400">Solo tareas de tus talleres asignados</div>
          </div>
          <div className="flex items-center gap-2">
            <button className="rounded-full border border-[#9fded7] bg-white px-3 py-1 text-xs font-semibold text-[#0f766e]" onClick={() => setBaseMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1))}>◀</button>
            <div className="text-sm font-semibold text-slate-700 capitalize">{monthLabel}</div>
            <button className="rounded-full border border-[#9fded7] bg-white px-3 py-1 text-xs font-semibold text-[#0f766e]" onClick={() => setBaseMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1))}>▶</button>
          </div>
        </div>

        {loading && <div className="text-xs text-slate-500 mb-3">Cargando tareas...</div>}
        {error && <div className="text-xs text-red-500 mb-3">{error}</div>}

        <div className="grid grid-cols-7 gap-2 text-[11px] text-slate-400 mb-2">
          {['Dom', 'Lun', 'Mar', 'Mie', 'Jue', 'Vie', 'Sab'].map((d) => <div key={d} className="px-2">{d}</div>)}
        </div>

        <div className="grid grid-cols-7 gap-2">
          {days.map((cell) => {
            if (cell.type === 'blank') return <div key={cell.key} className="h-16 rounded-md border border-dashed border-slate-100" />
            const items = tasksByDay[cell.day] || []
            const hasDue = items.length > 0
            const isSelected = selectedDay === cell.day
            return (
              <button
                key={cell.key}
                type="button"
                onClick={() => setSelectedDay(cell.day)}
                className="h-16 rounded-md border p-1.5 text-left"
                style={{
                  background: isSelected
                    ? '#D7F5EE'
                    : hasDue
                      ? '#FFF7E6'
                      : '#FAFEFE',
                  borderColor: isSelected
                    ? '#1A9D87'
                    : hasDue
                      ? '#F59E0B'
                      : '#E4F6F3',
                }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-600">{cell.day}</span>
                  {items.length > 0 && <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#FEF3C7] text-[#B45309] border border-[#FCD34D]">{items.length}</span>}
                </div>
                <div className={`mt-1 text-[10px] truncate ${hasDue ? 'text-amber-700 font-medium' : 'text-slate-500'}`}>{items[0]?.titulo || ''}</div>
              </button>
            )
          })}
        </div>

        {selectedDay && (
          <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-4">
            <div className="text-sm font-semibold text-slate-800 mb-2">Tareas del dia {selectedDay}</div>
            {selectedTasks.length === 0 && <div className="text-xs text-slate-500">No hay tareas para este dia.</div>}
            <div className="space-y-2">
              {selectedTasks.map((task) => {
                const tone = PRIORITY_COLORS[task.prioridad] || PRIORITY_COLORS.Media
                return (
                  <div key={task.id} className="rounded-md border border-slate-200 bg-white p-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-slate-700">{task.titulo}</div>
                        <div className="text-xs text-slate-500">{task.taller} - {task.profesor}</div>
                      </div>
                      <span className="text-xs font-medium px-2 py-0.5 rounded" style={{ background: tone.bg, color: tone.text }}>{task.prioridad}</span>
                    </div>
                    <div className="mt-2 text-xs text-slate-500">Entrega: {task.dueLabel}</div>
                    <button
                      className="mt-2 rounded-md border border-teal-200 bg-teal-50 px-2 py-1 text-[11px] font-semibold text-teal-700"
                      onClick={() => onOpenGantt?.({
                        tallerId: task.tallerId,
                        assignmentId: task.assignmentId,
                        taskTitle: task.titulo,
                        tallerNombre: task.taller,
                        finalDueDate: task.dueDate ? task.dueDate.toISOString().slice(0, 10) : '',
                      })}
                    >
                      Ver cronograma Gantt
                    </button>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </div>

      <div className="mt-6 rounded-2xl border border-[#a8e4d8] bg-gradient-to-br from-white via-[#f9fffd] to-[#eefaf7] p-5 shadow-[0_18px_40px_-26px_rgba(15,118,110,0.45)]">
        <div className="flex items-center justify-between mb-4">
          <div>
            <div className="text-sm font-semibold text-slate-800">Proximas entregas</div>
            <div className="text-xs text-slate-400">Ordenadas por fecha</div>
          </div>
        </div>
        {urgentDashboard.length === 0 && <div className="text-xs text-slate-500">No hay entregas con fecha registrada.</div>}
        <div className="flex flex-col gap-3">
          {urgentDashboard.map((item) => {
            const tone = PRIORITY_COLORS[item.prioridad] || PRIORITY_COLORS.Media
            return (
              <div key={item.id} className="rounded-lg border border-slate-200 px-4 py-3 bg-slate-50/70">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-semibold text-slate-700">{item.titulo}</div>
                    <div className="text-xs text-slate-400">{item.taller} - Vence {item.dueLabel}</div>
                  </div>
                  <span className="text-xs font-medium px-2 py-0.5 rounded" style={{ background: tone.bg, color: tone.text }}>{item.prioridad}</span>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

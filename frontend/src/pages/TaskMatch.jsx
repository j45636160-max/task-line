import { useEffect, useMemo, useRef, useState } from 'react'
import { getAssignments } from '../api/odoo'
import api from '../api/axios'
import agentAvatar from '../assets/taskline-agent.png'

const isNumericId = (value) => /^\d+$/.test(String(value || '').trim())
const toStudentUserId = (student) => {
  const fromUserId = Number.parseInt(student?.userId, 10)
  if (Number.isInteger(fromUserId) && fromUserId > 0) return fromUserId
  const fromSnakeUserId = Number.parseInt(student?.user_id, 10)
  if (Number.isInteger(fromSnakeUserId) && fromSnakeUserId > 0) return fromSnakeUserId
  const fromId = Number.parseInt(student?.id, 10)
  if (Number.isInteger(fromId) && fromId > 0) return fromId
  return null
}

const formatDateTime = (value) => {
  if (!value) return 'Sin fecha'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return 'Sin fecha'
  return d.toLocaleString('es-DO', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export default function TaskMatch({ talleres = [], usuario, esDocente = false }) {
  const [chatInput, setChatInput] = useState('')
  const [messages, setMessages] = useState([])
  const [loadingTasks, setLoadingTasks] = useState(false)
  const [tasks, setTasks] = useState([])
  const [showPicker, setShowPicker] = useState(false)
  const [selectedTask, setSelectedTask] = useState(null)
  const [selectedStudents, setSelectedStudents] = useState({})
  const [confirmedMatches, setConfirmedMatches] = useState([])
  const [error, setError] = useState('')
  const [chatError, setChatError] = useState('')
  const [sendingChat, setSendingChat] = useState(false)
  const [sessionId, setSessionId] = useState('')
  const [loadingDelivered, setLoadingDelivered] = useState(false)
  const [verifyLoading, setVerifyLoading] = useState(false)
  const [verifySummary, setVerifySummary] = useState('')
  const [verifyPairs, setVerifyPairs] = useState([])
  const messagesEndRef = useRef(null)

  useEffect(() => {
    const userId = String(usuario?.id || 'anon')
    const storageKey = `task_match_session_${userId}`
    const existing = typeof window !== 'undefined' ? localStorage.getItem(storageKey) : ''
    const next = existing || `tm_${userId}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
    if (typeof window !== 'undefined' && !existing) localStorage.setItem(storageKey, next)
    setSessionId(next)
  }, [usuario?.id])

  useEffect(() => {
    const name = usuario?.nombre || 'Docente'
    setMessages([
      {
        id: `ai_welcome_${Date.now()}`,
        role: 'ai',
        text: `Hola ${name}. Soy la IA de Task Match. Puedo conversar contigo y ayudarte a detectar posibles plagios entre trabajos.`,
      },
    ])
  }, [usuario?.nombre])
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, showPicker])


  useEffect(() => {
    let ignore = false
    const load = async () => {
      if (!esDocente) return
      setLoadingTasks(true)
      setError('')
      try {
        const rows = await Promise.all((talleres || []).map(async (taller) => {
          const items = await getAssignments(taller.id)
          return (items || []).map((item) => ({
            id: `${taller.id}_${item.id}`,
            trabajoId: item.id,
            titulo: item?.name || 'Tarea',
            descripcion: item?.descripcion || '',
            createdAt: item?.create_date || null,
            tallerId: taller.id,
            tallerNombre: taller?.nombre || 'Clase',
            students: (taller?.raw?.students || []).map((student, index) => ({
              id: String(toStudentUserId(student) || student?.id || `stu_${index + 1}`),
              userId: toStudentUserId(student),
              nombre: student?.nombre || student?.name || 'Estudiante',
              avatarUrl:
                student?.fotoUrl ||
                student?.avatar_url ||
                student?.image_url ||
                (isNumericId(toStudentUserId(student)) ? `/api/auth/avatar/${toStudentUserId(student)}` : ''),
            })),
          }))
        }))
        const merged = rows
          .flat()
          .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime())
          .slice(0, 20)
        if (!ignore) setTasks(merged)
      } catch (err) {
        if (!ignore) setError(err?.message || 'No se pudieron cargar trabajos recientes.')
      } finally {
        if (!ignore) setLoadingTasks(false)
      }
    }
    load()
    return () => { ignore = true }
  }, [talleres, esDocente])

  const selectedStudentsList = useMemo(() => {
    if (!selectedTask) return []
    return (selectedTask.students || []).filter((item) => Boolean(selectedStudents[item.id]))
  }, [selectedTask, selectedStudents])

  const onSendMessage = async () => {
    const text = chatInput.trim()
    if (!text || sendingChat) return
    const userMsg = { id: `u_${Date.now()}`, role: 'user', text }
    setMessages((prev) => [...prev, userMsg])
    setChatInput('')
    setSendingChat(true)
    setChatError('')
    try {
      const { data } = await api.post('/task-match/chat', {
        message: text,
        usuario: { id: usuario?.id || null, nombre: usuario?.nombre || '' },
        selectedTask,
        selectedStudents: selectedStudentsList,
        recentTasks: tasks.slice(0, 10),
        history: messages.slice(-8),
        sessionId,
      })
      if (!data?.ok) throw new Error(data?.message || 'No se pudo obtener respuesta de IA.')
      setMessages((prev) => [...prev, {
        id: `ai_${Date.now()}_${Math.random()}`,
        role: 'ai',
        text: data.reply,
      }])
    } catch (err) {
      const fallback = err?.response?.data?.message || err?.message || 'Error de conexion con IA.'
      setChatError(fallback)
      setMessages((prev) => [...prev, {
        id: `ai_error_${Date.now()}`,
        role: 'ai',
        text: 'No pude responder en este momento. Revisa la configuracion del backend de IA e intenta de nuevo.',
      }])
    } finally {
      setSendingChat(false)
    }
  }

  const onChooseTask = async (task) => {
    setLoadingDelivered(true)
    setError('')
    setVerifySummary('')
    setVerifyPairs([])
    try {
      const { data } = await api.post('/task-match/verify', {
        taskId: task.trabajoId,
        students: task.students || [],
      })
      if (!data?.ok) throw new Error(data?.message || 'No se pudo cargar entregas del trabajo.')

      const delivered = Array.isArray(data.deliveredStudents) ? data.deliveredStudents : []
      const deliveredById = new Map(delivered.map((s) => [String(s.id), s]))
      const filtered = (task.students || [])
        .filter((s) => deliveredById.has(String(s.userId || s.id)))
        .map((s) => ({ ...s, delivery: deliveredById.get(String(s.userId || s.id)) }))

      const nextTask = { ...task, students: filtered }
      setSelectedTask(nextTask)
      setSelectedStudents({})
      setShowPicker(false)
      setMessages((prev) => [...prev, {
        id: `ai_pick_${Date.now()}`,
        role: 'ai',
        text: filtered.length > 0
          ? `Trabajo seleccionado: "${task.titulo}". Solo te muestro estudiantes que entregaron (${filtered.length}).`
          : `Trabajo seleccionado: "${task.titulo}", pero no hay entregas registradas para verificar.`,
      }])
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'No se pudo cargar entregas del trabajo.')
    } finally {
      setLoadingDelivered(false)
    }
  }

  const onVerify = async () => {
    if (!selectedTask) {
      setError('Selecciona un trabajo antes de verificar.')
      return
    }
    const picked = selectedStudentsList
    if (picked.length === 0) {
      setError('Selecciona al menos un estudiante para verificacion.')
      return
    }

    setVerifyLoading(true)
    setError('')
    try {
      const { data } = await api.post('/task-match/verify', {
        taskId: selectedTask.trabajoId,
        students: picked,
      })
      if (!data?.ok) throw new Error(data?.message || 'No se pudo analizar similitudes.')

      const pairs = Array.isArray(data.pairs) ? data.pairs : []
      setVerifyPairs(pairs)
      setVerifySummary(data?.summary || 'Analisis completado.')

      const payload = {
        id: `match_${Date.now()}`,
        trabajoId: selectedTask.trabajoId,
        trabajo: selectedTask.titulo,
        taller: selectedTask.tallerNombre,
        createdAt: new Date().toISOString(),
        students: picked,
      }
      setConfirmedMatches((prev) => [payload, ...prev])

      setMessages((prev) => [...prev, {
        id: `ai_verify_${Date.now()}`,
        role: 'ai',
        text: data?.summary || `Verificacion completada para ${picked.length} estudiantes.`,
      }])
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'No se pudo analizar similitudes.')
    } finally {
      setVerifyLoading(false)
    }
  }

  if (!esDocente) {
    return (
      <div className="px-8 pb-8 text-sm text-slate-500">
        Esta seccion esta disponible solo para docentes y direccion.
      </div>
    )
  }

  return (
    <div className="px-8 pb-8">
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 bg-gradient-to-r from-[#F0FDF9] to-[#ECFEFF]">
          <div className="text-sm font-semibold text-slate-800">Task Match IA</div>
          <div className="text-xs text-slate-500 mt-1">Asigna verificaciones de trabajos recientes por estudiante</div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_1fr] gap-4 p-4">
          <div className="rounded-2xl border border-slate-200 bg-gradient-to-b from-slate-50 to-white p-3 min-h-[360px] flex flex-col">
            <div className="mb-2 rounded-xl border border-[#BEE8DF] bg-[#EAFBF6] px-3 py-2">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-[#0F766E]">Asistente IA</div>
              <div className="text-xs text-slate-600">Enfoque principal: verificacion de plagio entre entregas.</div>
            </div>
            <div className="space-y-2.5 flex-1 overflow-y-auto pr-1">
              {messages.map((msg) => (
                msg.role === 'ai' ? (
                  <div key={msg.id} className="max-w-[95%] flex items-start gap-2">
                    <img src={agentAvatar} alt="Agent TASKLINE" className="h-8 w-8 rounded-full object-cover border border-slate-200" />
                    <div className="rounded-2xl rounded-tl-md px-3 py-2.5 text-sm bg-white border border-slate-200 text-slate-700 shadow-[0_4px_10px_rgba(15,23,42,0.05)]">
                      <div className="text-[11px] font-semibold text-[#0F766E] mb-1">Agent: TASKLINE</div>
                      <div>{msg.text}</div>
                    </div>
                  </div>
                ) : (
                  <div key={msg.id} className="max-w-[92%] rounded-2xl rounded-br-md px-3 py-2.5 text-sm ml-auto bg-[#0F766E] text-white border border-[#0B5F59] shadow-[0_4px_10px_rgba(15,118,110,0.25)]">
                    {msg.text}
                  </div>
                )
              ))}
              <div ref={messagesEndRef} />
            </div>

            <div className="mt-3 flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-2">
              <button
                type="button"
                onClick={() => setShowPicker((prev) => !prev)}
                className="h-10 w-10 rounded-full border border-[#0F766E] bg-[#14B8A6] text-white text-xl leading-none shrink-0"
                title="Agregar trabajos"
                aria-label="Agregar trabajos"
              >
                +
              </button>
              <input
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') onSendMessage()
                }}
                placeholder="Escribe un mensaje (ej: hola, revisar plagio del trabajo X)..."
                className="flex-1 h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm"
              />
              <button
                type="button"
                onClick={onSendMessage}
                disabled={sendingChat}
                className="h-10 px-4 rounded-xl bg-[#0F766E] text-white text-sm font-medium disabled:opacity-60"
              >
                {sendingChat ? 'Enviando...' : 'Enviar'}
              </button>
            </div>

            {showPicker && (
              <div className="mt-3 rounded-xl border border-slate-200 bg-white p-3 max-h-52 overflow-y-auto shadow-sm">
                <div className="text-xs font-semibold text-slate-600 mb-2">Trabajos recientes</div>
                {loadingTasks && <div className="text-xs text-slate-500">Cargando...</div>}
                {!loadingTasks && tasks.length === 0 && <div className="text-xs text-slate-500">No hay trabajos recientes.</div>}
                <div className="space-y-2">
                  {tasks.map((task) => (
                    <button
                      key={task.id}
                      type="button"
                      onClick={() => onChooseTask(task)}
                      className="w-full text-left rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 hover:bg-slate-100"
                    >
                      <div className="text-xs font-semibold text-slate-700">{task.titulo}</div>
                      <div className="text-[11px] text-slate-500">{task.tallerNombre} - {formatDateTime(task.createdAt)}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-3">
            <div className="text-xs font-semibold text-slate-600 mb-2">Estudiantes a verificar</div>
            {!selectedTask && (
              <div className="text-xs text-slate-500">Selecciona un trabajo reciente para mostrar sus estudiantes.</div>
            )}
            {selectedTask && (
              <>
                <div className="rounded-lg border border-[#CDEDE7] bg-[#F0FDF9] px-3 py-2 mb-3">
                  <div className="text-xs font-semibold text-[#0F766E]">{selectedTask.titulo}</div>
                  <div className="text-[11px] text-slate-500">{selectedTask.tallerNombre}</div>
                </div>
                {loadingDelivered && <div className="text-xs text-slate-500 mb-2">Cargando estudiantes con entrega...</div>}
                {!loadingDelivered && (selectedTask.students || []).length === 0 && (
                  <div className="text-xs text-slate-500 mb-2">No hay estudiantes con entrega para este trabajo.</div>
                )}
                <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
                  {(selectedTask.students || []).map((student) => (
                    <label key={student.id} className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 px-2.5 py-2 text-sm text-slate-700 bg-slate-50">
                      <div className="flex items-center gap-2 min-w-0">
                        {student.avatarUrl ? (
                          <img
                            src={student.avatarUrl}
                            alt={student.nombre}
                            className="h-8 w-8 rounded-full object-cover border border-slate-200"
                            onError={(e) => {
                              e.currentTarget.style.display = 'none'
                              const sibling = e.currentTarget.nextElementSibling
                              if (sibling) sibling.style.display = 'flex'
                            }}
                          />
                        ) : null}
                        <div
                          className="h-8 w-8 rounded-full bg-[#D8F3EC] text-[#0F766E] text-xs font-semibold items-center justify-center border border-[#B6EADD]"
                          style={{ display: student.avatarUrl ? 'none' : 'flex' }}
                        >
                          {String(student.nombre || 'E').trim().charAt(0).toUpperCase()}
                        </div>
                        <span className="truncate">{student.nombre}</span>
                      </div>
                      <input
                        type="checkbox"
                        checked={Boolean(selectedStudents[student.id])}
                        onChange={() => {
                          setSelectedStudents((prev) => ({ ...prev, [student.id]: !prev[student.id] }))
                        }}
                      />
                    </label>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={onVerify}
                  disabled={verifyLoading || loadingDelivered}
                  className="mt-3 w-full h-10 rounded-xl bg-[#1A9D87] text-white text-sm font-semibold disabled:opacity-60"
                >
                  {verifyLoading ? 'Verificando...' : 'Verificar parecidos'}
                </button>
              </>
            )}
            {error && <div className="mt-2 text-xs text-red-500">{error}</div>}
            {chatError && <div className="mt-2 text-xs text-red-500">{chatError}</div>}
          </div>
        </div>
      </div>

      <div className="mt-5 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="text-sm font-semibold text-slate-800 mb-2">Resultado de verificacion</div>
        {!verifySummary && <div className="text-xs text-slate-500 mb-3">Aun no has ejecutado una verificacion.</div>}
        {verifySummary && <div className="text-xs text-slate-700 mb-3">{verifySummary}</div>}
        {verifyPairs.length > 0 && (
          <div className="space-y-2 mb-4">
            {verifyPairs.slice(0, 12).map((pair, index) => (
              <div key={`${pair.a.id}-${pair.b.id}-${index}`} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                <div className="text-xs font-semibold text-slate-700">{pair.a.nombre} vs {pair.b.nombre}</div>
                <div className="text-[11px] text-slate-600">Similitud: {Math.round((Number(pair.score) || 0) * 100)}% - Nivel {pair.level}</div>
                <div className="text-[11px] text-slate-500 mt-1">{pair.reason}</div>
              </div>
            ))}
          </div>
        )}

        <div className="text-sm font-semibold text-slate-800 mb-3">Confirmaciones recientes</div>
        {confirmedMatches.length === 0 && (
          <div className="text-xs text-slate-500">Aun no hay verificaciones confirmadas.</div>
        )}
        <div className="space-y-2">
          {confirmedMatches.map((item) => (
            <div key={item.id} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
              <div className="text-sm font-semibold text-slate-700">{item.trabajo}</div>
              <div className="text-xs text-slate-500">{item.taller} - {formatDateTime(item.createdAt)}</div>
              <div className="text-xs text-slate-600 mt-1">
                Estudiantes: {item.students.map((student) => student.nombre).join(', ')}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}


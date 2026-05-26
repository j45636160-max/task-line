import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Sidebar from '../components/Sidebar'
import Community from './Community'
import Profile from './Profile'
import Calendar from './Calendar'
import Class from './Class'
import TeacherRequestsSection from './TeacherRequestsSection'
import TaskMatch from './TaskMatch'
import Cronograma from './Cronograma'
import Galeria from './Galeria'
import { getClasses, updateClass, deleteClass, getModules, createModule, updateModule, deletePostModerator, listCommunityReports, resolveCommunityReport } from '../api/odoo'
import { useAuth } from '../context/AuthContext'
import {
  DEFAULT_THEME_COLOR,
  getContrastTextColor,
  toRgba,
} from '../utils/classTheme'
import {
  getNotificationsForUser,
  markAllNotificationsRead,
  markNotificationRead,
  notificationsUpdatedEvent,
  createNotification,
} from '../utils/notifications'

const DEFAULT_CLASS_IMAGE = 'https://images.unsplash.com/photo-1515879218367-8466d910aaa4?auto=format&fit=crop&w=1200&q=60'
const isNumericId = (value) => /^\d+$/.test(String(value || '').trim())
const isInvalidAvatarEndpoint = (url) => /\/api\/auth\/avatar\/(?!\d+$)[^/]+$/i.test(String(url || '').trim())
export default function StudentView({
  refreshKey = 0,
  esDocente = false,
  puedeGestionarTalleres = false,
  onActiveChange,
}) {
  const [activo, setActivo] = useState('inicio')
  const [claseActual, setClaseActual] = useState(null)
  const [moduloActual, setModuloActual] = useState(null)
  const [talleres, setTalleres] = useState([])
  const [modulosPorClase, setModulosPorClase] = useState({})
  const [cargandoModulosPorClase, setCargandoModulosPorClase] = useState({})
  const [errorModulos, setErrorModulos] = useState('')
  const [errorCargaClases, setErrorCargaClases] = useState('')
  const [errorAccesoTaller, setErrorAccesoTaller] = useState('')
  const [localRefresh, setLocalRefresh] = useState(0)
  const [editarClase, setEditarClase] = useState(null)
  const [formEditar, setFormEditar] = useState({
    name: '',
    imagen_actual: '',
    imagen_file: null,
    imagen_preview: '',
    descripcion: '',
  })
  const [errorEditar, setErrorEditar] = useState('')
  const [cargandoEditar, setCargandoEditar] = useState(false)
  const [mostrarEliminar, setMostrarEliminar] = useState(false)
  const [claseEliminar, setClaseEliminar] = useState(null)
  const [cargandoEliminar, setCargandoEliminar] = useState(false)
  const [ultimoActivo, setUltimoActivo] = useState('inicio')
  const [mostrarCrearGrupos, setMostrarCrearGrupos] = useState(false)
  const [gruposClase, setGruposClase] = useState([
    { id: 'grupo_1', nombre: 'Grupo 1', integrantes: [] },
  ])
  const [grupoEnSeleccion, setGrupoEnSeleccion] = useState(null)
  const [seleccionTemporal, setSeleccionTemporal] = useState({})
  const [mostrarCodigoClase, setMostrarCodigoClase] = useState(false)
  const [accesoPendiente, setAccesoPendiente] = useState(null)
  const [codigoClaseInput, setCodigoClaseInput] = useState('')
  const [errorCodigoClase, setErrorCodigoClase] = useState('')
  const { usuario } = useAuth()
  const [avatarErrorFor, setAvatarErrorFor] = useState('')
  const [showNotifications, setShowNotifications] = useState(false)
  const [notifications, setNotifications] = useState([])
  const [initialOpenAssignmentId, setInitialOpenAssignmentId] = useState(null)
  const [initialOpenTarget, setInitialOpenTarget] = useState('')
  const [cronogramaContext, setCronogramaContext] = useState({
    classId: '',
    assignmentId: '',
    taskTitle: '',
    tallerNombre: '',
    finalDueDate: '',
    source: 'sidebar',
  })

  const mapModule = (item) => ({
    id: item.id,
    nombre: item.name,
    descripcion: item.descripcion || '',
    class_id: item.class_id,
    color: DEFAULT_THEME_COLOR,
  })

  const loadNotifications = useCallback(() => {
    const rows = getNotificationsForUser(usuario?.id)
    setNotifications(rows)
  }, [usuario?.id])

  const loadModulesForClass = useCallback(async (taller, force = false) => {
    if (!taller?.id) return []
    if (!force && modulosPorClase[taller.id]) return modulosPorClase[taller.id]
    setCargandoModulosPorClase((prev) => ({ ...prev, [taller.id]: true }))
    try {
      const records = await getModules(taller.id)
      const mapped = (records || []).map((m) => mapModule(m))
      setModulosPorClase((prev) => ({ ...prev, [taller.id]: mapped }))
      setErrorModulos('')
      return mapped
    } catch (err) {
      setModulosPorClase((prev) => ({ ...prev, [taller.id]: [] }))
      setErrorModulos(err?.message || 'No se pudieron cargar los modulos.')
      return []
    } finally {
      setCargandoModulosPorClase((prev) => ({ ...prev, [taller.id]: false }))
    }
  }, [modulosPorClase])

  useEffect(() => {
    onActiveChange?.(activo)
  }, [activo, onActiveChange])

  useEffect(() => {
    loadNotifications()
  }, [loadNotifications])

  useEffect(() => {
    const onUpdate = () => loadNotifications()
    window.addEventListener(notificationsUpdatedEvent, onUpdate)
    return () => window.removeEventListener(notificationsUpdatedEvent, onUpdate)
  }, [loadNotifications])

  useEffect(() => {
    if (activo !== 'crear_grupos') {
      setUltimoActivo(activo)
    }
  }, [activo])

  useEffect(() => {
    if (activo !== 'crear_grupos') return
    setMostrarCrearGrupos(true)
    setActivo(ultimoActivo === 'crear_grupos' ? 'inicio' : ultimoActivo)
  }, [activo, ultimoActivo])

  useEffect(() => {
    getClasses({ includeAll: true })
      .then((clases) => {
        const mapped = (clases || []).map((c) => ({
          id: c.id,
          nombre: c.name,
          descripcion: c.descripcion || 'Clase creada por el docente.',
          docente: c.teacher_name || 'Docente',
          codigoClase: c.class_code || '',
          fechaAsignacion: c.assigned_at || null,
          periodo: c.periodo || 'Periodo automatico',
          imagen: c.imagen_url || DEFAULT_CLASS_IMAGE,
          color: DEFAULT_THEME_COLOR,
          icono: 'CL',
          grados: ['4to', '5to', '6to'],
          raw: c,
          teacherAvatarUrl: isNumericId(c?.teacher_user_id) ? `/api/auth/avatar/${c.teacher_user_id}` : '',
        }))
        setTalleres(mapped)
        setClaseActual((prev) => {
          if (!prev?.id) return prev
          return mapped.find((item) => item.id === prev.id) || prev
        })
        setErrorCargaClases('')
      })
      .catch((err) => {
        setTalleres([])
        setErrorCargaClases(err?.message || 'No se pudieron cargar las clases. Verifica el backend.')
      })
  }, [refreshKey, localRefresh])

  useEffect(() => {
    if (activo !== 'modulos_taller') return
    talleres.forEach((taller) => {
      if (!taller?.id) return
      if (modulosPorClase[taller.id]) return
      loadModulesForClass(taller, false)
    })
  }, [activo, talleres, modulosPorClase, loadModulesForClass])

  useEffect(() => {
    if (activo !== 'modulos' || !claseActual?.id) return
    loadModulesForClass(claseActual, false)
  }, [activo, claseActual, loadModulesForClass])

  const encabezado = {
    inicio: {
      titulo: 'Talleres disponibles',
      subtitulo: 'Selecciona un taller para ver los grados disponibles',
    },
    comunidad: {
      titulo: 'Comunidad',
      subtitulo: 'Comparte dudas, ayuda a tus companeros y colabora en equipo',
    },
    calendario: {
      titulo: 'Calendario',
      subtitulo: 'Organiza tus trabajos pendientes por taller',
    },
    galeria: {
      titulo: 'Galeria de finalistas',
      subtitulo: 'Explora los proyectos destacados de toda la plataforma.',
    },
    modulos_taller: {
      titulo: 'Modulos de talleres',
      subtitulo: 'Consulta las materias disponibles en cada taller.',
    },
    clases: {
      titulo: 'Clases',
      subtitulo: 'Consulta las clases asignadas a tu cuenta docente.',
    },
    solicitudes: {
      titulo: 'Solicitudes',
      subtitulo: 'Gestiona postulaciones de estudiantes para los talleres asignados.',
    },
    task_match: {
      titulo: 'Task Match',
      subtitulo: 'Usa IA para emparejar trabajos recientes con estudiantes a verificar.',
    },
    cronograma: {
      titulo: 'Cronograma Gantt',
      subtitulo: 'Visualiza tiempos y fases del trabajo seleccionado.',
    },
    requerimientos: {
      titulo: 'Requerimientos',
      subtitulo: 'Consulta y filtra los 25 RF del sistema academico',
    },
    perfil: {
      titulo: 'Perfil',
      subtitulo: 'Gestiona tu informacion, preferencias y progreso academico',
    },
    reportes: {
      titulo: 'Reportes',
      subtitulo: 'Publicaciones reportadas por la comunidad',
    },
  }

  const actual = activo === 'clase'
    ? {
      titulo: moduloActual?.nombre || claseActual?.nombre || 'Clase',
      subtitulo: moduloActual?.nombre
        ? `${claseActual?.nombre || 'Curso'} - Docente: ${claseActual?.docente || 'Docente'}`
        : (claseActual?.docente ? `Docente: ${claseActual.docente}` : 'Detalles de la clase'),
    }
    : activo === 'modulos'
      ? {
        titulo: claseActual?.nombre ? `Modulos de ${claseActual.nombre}` : 'Modulos del curso',
        subtitulo: 'Abre un modulo para entrar a la zona de trabajos del curso.',
      }
    : (encabezado[activo] || encabezado.inicio)
  const avatarUrl = isInvalidAvatarEndpoint(usuario?.fotoUrl) ? '' : (usuario?.fotoUrl || '')
  const unreadCount = notifications.filter((item) => !item.read).length
  const estudiantesClase = (claseActual?.raw?.students || []).map((item, index) => ({
    id: String(item?.id || `stu_fallback_${index + 1}`),
    nombre: item?.nombre || item?.name || 'Estudiante',
  }))
  const grupo2EsValido = gruposClase.length >= 2 && (gruposClase[1]?.integrantes?.length || 0) > 0

  const agregarNuevoGrupo = () => {
    const nextIndex = gruposClase.length + 1
    setGruposClase((prev) => ([
      ...prev,
      { id: `grupo_${nextIndex}`, nombre: `Grupo ${nextIndex}`, integrantes: [] },
    ]))
  }

  const abrirSelectorIntegrantes = (grupoId) => {
    const grupo = gruposClase.find((item) => item.id === grupoId)
    if (!grupo) return
    const initialSelection = {}
    grupo.integrantes.forEach((member) => {
      initialSelection[member.id] = true
    })
    setSeleccionTemporal(initialSelection)
    setGrupoEnSeleccion(grupoId)
  }

  const confirmarIntegrantesGrupo = () => {
    if (!grupoEnSeleccion) return
    const integrantes = estudiantesClase.filter((student) => Boolean(seleccionTemporal[student.id]))
    setGruposClase((prev) => prev.map((group) => (
      group.id === grupoEnSeleccion
        ? { ...group, integrantes }
        : group
    )))
    setGrupoEnSeleccion(null)
    setSeleccionTemporal({})
  }

  const ensureModulesForClass = async (taller) => {
    return await loadModulesForClass(taller, false)
  }

  const normalizeName = (value) => String(value || '').trim().toLowerCase()
  const normalizeCode = (value) => String(value || '').trim().toUpperCase()

  const isTeacherAssignedToClass = (taller) => {
    const userId = Number.parseInt(usuario?.id, 10)
    const teacherUserId = Number.parseInt(taller?.raw?.teacher_user_id, 10)
    if (Number.isInteger(userId) && userId > 0 && Number.isInteger(teacherUserId) && teacherUserId > 0) {
      return userId === teacherUserId
    }
    return normalizeName(taller?.docente) === normalizeName(usuario?.nombre)
  }

  const getVisibleTalleres = () => {
    const rol = String(usuario?.rol || '').trim().toLowerCase()
    if (rol === 'docente') return (talleres || []).filter((item) => isTeacherAssignedToClass(item))
    if (rol === 'director') return talleres || []
    return talleres || []
  }

  const abrirCursoDirecto = (taller) => {
    setClaseActual(taller)
    setModuloActual(null)
    setActivo('modulos')
    ensureModulesForClass(taller)
  }

  const cerrarModalCodigoClase = () => {
    setMostrarCodigoClase(false)
    setAccesoPendiente(null)
    setCodigoClaseInput('')
    setErrorCodigoClase('')
  }

  const confirmarCodigoClase = () => {
    const taller = accesoPendiente?.taller || null
    if (!taller?.id) return
    const expectedCode = normalizeCode(taller?.codigoClase)
    const enteredCode = normalizeCode(codigoClaseInput)

    if (!enteredCode) {
      setErrorCodigoClase('Debes ingresar el codigo de clase para entrar.')
      return
    }
    if (!expectedCode) {
      setErrorCodigoClase('Este taller aun no tiene codigo configurado. Consulta al docente encargado.')
      return
    }
    if (enteredCode !== expectedCode) {
      setErrorCodigoClase('Codigo de clase incorrecto. Verifica e intenta otra vez.')
      return
    }

    if (accesoPendiente?.modulo) {
      abrirModuloDesdeTaller(taller, accesoPendiente.modulo, true)
      cerrarModalCodigoClase()
      return
    }

    cerrarModalCodigoClase()
    abrirCursoDirecto(taller)
  }

  const abrirCurso = (taller) => {
    if (!taller?.id) return
    setErrorAccesoTaller('')
    const rol = String(usuario?.rol || '').trim().toLowerCase()

    if (rol === 'docente' && !isTeacherAssignedToClass(taller)) {
      setErrorAccesoTaller('No puedes acceder porque no es tu taller asignado.')
      return
    }

    if (rol === 'estudiante') {
      setAccesoPendiente({ taller, modulo: null })
      setCodigoClaseInput('')
      setErrorCodigoClase('')
      setMostrarCodigoClase(true)
      return
    }

    abrirCursoDirecto(taller)
  }

  const abrirModulo = (modulo) => {
    setModuloActual(modulo)
    setActivo('clase')
  }

  const getModulesForClass = (taller) => {
    if (!taller?.id) return []
    return (modulosPorClase[taller.id] || []).map((modulo) => ({
      ...modulo,
      color: DEFAULT_THEME_COLOR,
    }))
  }

  const abrirModuloDesdeTaller = (taller, modulo, bypassStudentCode = false) => {
    if (!taller?.id || !modulo) return
    const rol = String(usuario?.rol || '').trim().toLowerCase()
    if (rol === 'estudiante' && !bypassStudentCode) {
      setErrorAccesoTaller('')
      setAccesoPendiente({ taller, modulo })
      setCodigoClaseInput('')
      setErrorCodigoClase('')
      setMostrarCodigoClase(true)
      return
    }
    setClaseActual(taller)
    setModuloActual(modulo)
    setActivo('clase')
  }

  const abrirCronogramaDesdeCalendario = ({ tallerId, assignmentId, taskTitle, tallerNombre, finalDueDate }) => {
    setCronogramaContext({
      classId: tallerId ? String(tallerId) : '',
      assignmentId: assignmentId ? String(assignmentId) : '',
      taskTitle: taskTitle || '',
      tallerNombre: tallerNombre || '',
      finalDueDate: finalDueDate || '',
      source: 'calendar',
    })
    setActivo('cronograma')
  }

  const openFromNotification = async (item) => {
    markNotificationRead(item.id)
    setShowNotifications(false)
    const classId = Number.parseInt(item?.classId, 10)
    const moduleId = Number.parseInt(item?.moduleId, 10)
    const assignmentId = Number.parseInt(item?.assignmentId, 10)
    const target = String(item?.type || '').toLowerCase() === 'delivery_chat' ? 'chat' : 'historial'
    if (!Number.isInteger(classId) || classId <= 0) return
    const taller = (talleres || []).find((row) => Number(row?.id) === classId)
    if (!taller) return
    const modules = await loadModulesForClass(taller, false)
    const preferredModule = Number.isInteger(moduleId) && moduleId > 0
      ? (modules || []).find((m) => Number(m?.id) === moduleId)
      : null
    const fallbackModule = preferredModule || (modules || [])[0] || null
    if (!fallbackModule) return
    if (Number.isInteger(assignmentId) && assignmentId > 0) {
      setInitialOpenAssignmentId(String(assignmentId))
      setInitialOpenTarget(target)
    } else {
      setInitialOpenAssignmentId(null)
      setInitialOpenTarget('')
    }
    abrirModuloDesdeTaller(taller, fallbackModule, true)
  }

  const crearModulo = async ({ nombre, descripcion }) => {
    if (!claseActual?.id) {
      return { ok: false, message: 'Selecciona un curso antes de crear modulos.' }
    }
    const limpio = String(nombre || '').trim()
    if (!limpio) {
      return { ok: false, message: 'Escribe el nombre del modulo.' }
    }
    try {
      await createModule({
        class_id: claseActual.id,
        name: limpio,
        descripcion: descripcion || '',
        theme_color: DEFAULT_THEME_COLOR,
      })
      const items = await loadModulesForClass(claseActual, true)
      return { ok: true, modulos: items }
    } catch (err) {
      return { ok: false, message: err?.message || 'No se pudo crear el modulo.' }
    }
  }

  const actualizarModulo = async (classId, moduloId, cambios) => {
    if (!classId || !moduloId) return
    try {
      await updateModule(moduloId, {
        name: cambios?.nombre,
        descripcion: cambios?.descripcion,
        theme_color: DEFAULT_THEME_COLOR,
      })
      const taller = talleres.find((item) => item.id === classId) || (claseActual?.id === classId ? claseActual : null)
      if (taller) {
        const items = await loadModulesForClass(taller, true)
        const actualizado = (items || []).find((m) => m.id === moduloId) || null
        if (actualizado) setModuloActual((prev) => (prev?.id === moduloId ? actualizado : prev))
      }
      return { ok: true }
    } catch (err) {
      return { ok: false, message: err?.message || 'No se pudo actualizar el modulo.' }
    }
  }

  const abrirEditar = (taller) => {
    setEditarClase(taller)
    setFormEditar({
      name: taller?.nombre || '',
      imagen_actual: taller?.imagen || '',
      imagen_file: null,
      imagen_preview: '',
      descripcion: taller?.descripcion || '',
    })
    setErrorEditar('')
  }

  const onFileChange = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      const dataUrl = reader.result
      setFormEditar((prev) => ({
        ...prev,
        imagen_file: {
          name: file.name,
          mimetype: file.type || 'application/octet-stream',
          data: dataUrl,
        },
        imagen_preview: typeof dataUrl === 'string' ? dataUrl : '',
      }))
    }
    reader.readAsDataURL(file)
  }

  const guardarEdicion = async () => {
    if (!editarClase?.id) return
    if (!formEditar.name.trim()) {
      setErrorEditar('Escribe el nombre de la clase')
      return
    }
    setErrorEditar('')
    setCargandoEditar(true)
    try {
      await updateClass(editarClase.id, {
        name: formEditar.name.trim(),
        imagen_file: formEditar.imagen_file || null,
        descripcion: formEditar.descripcion || 'Clase creada por el docente.',
        teacher_name: editarClase?.docente || 'Docente',
        theme_color: DEFAULT_THEME_COLOR,
      })
      setEditarClase(null)
      setLocalRefresh((k) => k + 1)
    } catch (err) {
      setErrorEditar(err.message || 'Error actualizando clase')
    } finally {
      setCargandoEditar(false)
    }
  }

  const confirmarEliminar = (taller) => {
    setClaseEliminar(taller)
    setMostrarEliminar(true)
  }

  const eliminarClase = async () => {
    if (!claseEliminar?.id) return
    setCargandoEliminar(true)
    try {
      await deleteClass(claseEliminar.id)
      if (claseActual?.id === claseEliminar.id) {
        setActivo('inicio')
        setClaseActual(null)
        setModuloActual(null)
      }
      setMostrarEliminar(false)
      setClaseEliminar(null)
      setLocalRefresh((k) => k + 1)
    } catch (err) {
      setErrorEditar(err.message || 'Error eliminando clase')
    } finally {
      setCargandoEliminar(false)
    }
  }

  return (
    <div className={`flex h-screen ${esDocente ? 'theme-docente' : 'theme-estudiante'}`} style={{ background: '#F0F8F7' }}>
      <Sidebar activo={activo} setActivo={setActivo} />

      <div className="flex-1 flex flex-col h-screen overflow-hidden">
        <div
          className="h-14 flex items-center justify-between px-6"
          style={{
            background: 'linear-gradient(180deg, #1C2B2A 0%, #1C2B2A 100%)',
            position: 'sticky',
            top: 0,
            zIndex: 20,
          }}
        >
          <div className="flex flex-col text-white leading-tight" />
          <div className="flex items-center gap-3">
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowNotifications((prev) => !prev)}
                className="relative h-8 w-8 rounded-full flex items-center justify-center"
                style={{
                  background: 'rgba(255,255,255,0.12)',
                  border: '1px solid rgba(255,255,255,0.32)',
                  color: '#fff',
                }}
                aria-label="Notificaciones"
              >
                <IconBell />
                {unreadCount > 0 && (
                  <span
                    className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full text-[10px] font-bold flex items-center justify-center"
                    style={{ background: '#EF4444', color: '#fff' }}
                  >
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {showNotifications && (
                <div className="absolute right-0 mt-2 w-[320px] rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden z-50">
                  <div className="px-3 py-2 border-b border-slate-100 flex items-center justify-between">
                    <span className="text-sm font-semibold text-slate-700">Notificaciones</span>
                    <button
                      type="button"
                      onClick={() => markAllNotificationsRead(usuario?.id)}
                      className="text-[11px] font-medium text-[#1A9D87]"
                    >
                      Marcar todas
                    </button>
                  </div>
                  <div className="max-h-80 overflow-y-auto">
                    {notifications.length === 0 && (
                      <div className="px-3 py-4 text-xs text-slate-500">No tienes notificaciones.</div>
                    )}
                    {notifications.slice(0, 20).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => openFromNotification(item)}
                        className="w-full text-left px-3 py-2.5 border-b border-slate-100 hover:bg-slate-50"
                      >
                        <div className={`text-xs ${item.read ? 'text-slate-500' : 'text-slate-700 font-medium'}`}>
                          {item.text}
                        </div>
                        <div className="text-[10px] text-slate-400 mt-1">
                          {item.createdAt ? new Date(item.createdAt).toLocaleString() : ''}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <Link
              to="/home"
              className="text-[11px] px-3 py-1 rounded-full border transition-colors"
              style={{
                color: 'rgba(255,255,255,0.92)',
                borderColor: 'rgba(255,255,255,0.36)',
                background: 'rgba(255,255,255,0.08)',
              }}
            >
              Homepage
            </Link>
            <div
              className="rounded-full overflow-hidden flex items-center justify-center"
              style={{
                width: 28,
                height: 28,
                background: 'rgba(255,255,255,0.18)',
                border: '1px solid rgba(255,255,255,0.3)',
              }}
            >
              {avatarUrl && avatarErrorFor !== avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt="Avatar"
                  className="w-full h-full object-cover"
                  onError={() => setAvatarErrorFor(avatarUrl)}
                />
              ) : (
                <span className="text-[10px] font-semibold text-white/80">
                  {(usuario?.nombre || 'U').trim().charAt(0).toUpperCase()}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="relative flex-1 bg-slate-50 overflow-hidden">
          <div
            className="absolute left-0 top-0"
            style={{ width: 22, height: 22, background: 'linear-gradient(180deg, #1C2B2A 0%, #1C2B2A 100%)' }}
          />
          <div
            className="absolute left-0 top-0"
            style={{
              width: 22,
              height: 22,
              background: '#F0F8F7',
              borderTopLeftRadius: 18,
              boxShadow: '-1px -1px 0 #A8E4D8',
            }}
          />

          <main
            className="surface h-full overflow-y-auto"
            style={{
              background: '#F0F8F7',
              borderTopLeftRadius: 22,
              border: '1px solid #E4F6F3',
              borderTop: '1px solid #E4F6F3',
              boxShadow: '0 10px 30px rgba(15, 23, 42, 0.06)',
            }}
          >
            {activo !== 'clase' && (
              <div className="px-8 pt-7 pb-2">
                <div className="flex flex-col">
                  <span className="headline text-xl font-semibold text-slate-800">{actual.titulo}</span>
                  <div className="mt-2 mb-2 h-px" style={{ background: 'var(--accent)', opacity: 0.6, width: '92%' }} />
                  <span className="text-sm text-slate-400">{actual.subtitulo}</span>
                </div>
              </div>
            )}

            {activo === 'inicio' && (
              <SeccionInicio
                onOpenCurso={abrirCurso}
                talleres={talleres}
                errorCargaClases={errorCargaClases}
                errorAccesoTaller={errorAccesoTaller}
                esDocente={esDocente}
                puedeGestionarTalleres={puedeGestionarTalleres}
                onEditar={abrirEditar}
                onEliminar={confirmarEliminar}
              />
            )}
            {activo === 'clases' && esDocente && (
              <SeccionClasesDocente
                talleres={talleres}
                usuario={usuario}
              />
            )}
            {activo === 'modulos_taller' && (
              <SeccionModulosTalleres
                talleres={talleres}
                getModulesForClass={getModulesForClass}
                errorModulos={errorModulos}
                onAbrirModulo={abrirModuloDesdeTaller}
              />
            )}
            {activo === 'solicitudes' && esDocente && <TeacherRequestsSection />}
            {activo === 'task_match' && (
              <TaskMatch
                talleres={getVisibleTalleres()}
                usuario={usuario}
                esDocente={esDocente}
              />
            )}
            {activo === 'modulos' && (
              <SeccionModulos
                taller={claseActual}
                modulos={getModulesForClass(claseActual)}
                esDocente={esDocente}
                onCrearModulo={crearModulo}
                onActualizarModulo={actualizarModulo}
                onAbrirModulo={abrirModulo}
                cargandoModulos={Boolean(cargandoModulosPorClase[claseActual?.id])}
                errorModulos={errorModulos}
              />
            )}
            {activo === 'comunidad' && <Community />}
            {activo === 'calendario' && (
              <Calendar
                talleres={getVisibleTalleres()}
                usuario={usuario}
                esDocente={esDocente}
                onOpenGantt={abrirCronogramaDesdeCalendario}
              />
            )}
            {activo === 'galeria' && <Galeria embedded />}
            {activo === 'cronograma' && (() => {
              const visibleTalleres = getVisibleTalleres()
              const defaultClassId = String(claseActual?.id || visibleTalleres?.[0]?.id || '')
              const hasMultipleWorkshops = (visibleTalleres?.length || 0) > 1
              const fromCalendar = cronogramaContext.source === 'calendar'
              const resolvedClassId = cronogramaContext.classId || defaultClassId
              const hideClassSelector = fromCalendar || !hasMultipleWorkshops

              return (
                <Cronograma
                  classId={resolvedClassId}
                  assignmentId={cronogramaContext.assignmentId}
                  taskTitle={cronogramaContext.taskTitle}
                  tallerNombre={cronogramaContext.tallerNombre}
                  finalDueDate={cronogramaContext.finalDueDate}
                  hideClassSelector={hideClassSelector}
                  onBack={fromCalendar ? () => setActivo('calendario') : null}
                />
              )
            })()}
            {activo === 'requerimientos' && (
              <div className="px-8 pb-8 text-sm text-slate-500">
                Esta seccion fue deshabilitada.
              </div>
            )}
            {activo === 'perfil' && <Profile />}
            {activo === 'reportes' && <SeccionReportes usuario={usuario} />}
            {activo === 'clase' && (
              <Class
                taller={claseActual}
                esDocente={esDocente}
                modulo={moduloActual}
                initialOpenAssignmentId={initialOpenAssignmentId}
                initialOpenTarget={initialOpenTarget}
                onConsumedInitialOpen={() => {
                  setInitialOpenAssignmentId(null)
                  setInitialOpenTarget('')
                }}
              />
            )}
          </main>
        </div>
      </div>

      {mostrarCrearGrupos && (
        <div className="fixed inset-0 z-50 flex items-center justify-center" style={{ background: 'rgba(15,23,42,0.45)' }}>
          <div className="modal-surface w-full max-w-2xl rounded-2xl bg-white border border-slate-200 p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <div className="text-base font-semibold text-slate-800">Crear grupos</div>
              <button onClick={() => setMostrarCrearGrupos(false)} className="text-slate-400 hover:text-slate-600 text-lg leading-none" aria-label="Cerrar">x</button>
            </div>

            <div className="space-y-4">
              {!claseActual?.id && (
                <p className="text-xs text-red-500">Primero abre una clase para usar los usuarios de esa clase.</p>
              )}
              {gruposClase.map((group) => (
                <div key={group.id} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-sm font-semibold text-slate-800">{group.nombre}</p>
                  <div className="h-px bg-slate-200 my-3" />
                  {group.integrantes.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {group.integrantes.map((member) => (
                        <span key={`${group.id}-${member.id}`} className="text-xs px-2 py-1 rounded-full bg-white border border-slate-200 text-slate-700">
                          {member.nombre}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">Sin integrantes seleccionados.</p>
                  )}
                  <button
                    type="button"
                    disabled={!claseActual?.id}
                    onClick={() => abrirSelectorIntegrantes(group.id)}
                    className="mt-3 h-8 w-8 rounded-full border border-slate-300 text-slate-700 bg-white font-semibold disabled:opacity-40"
                  >
                    +
                  </button>
                </div>
              ))}
            </div>

            {!grupo2EsValido && (
              <p className="text-xs text-red-500 mt-4">El Grupo 2 es obligatorio y debe tener integrantes.</p>
            )}

            <div className="mt-5 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={agregarNuevoGrupo}
                className="text-sm font-medium px-4 py-2 rounded-lg border border-slate-200 text-slate-700 bg-white"
              >
                Crear {`Grupo ${gruposClase.length + 1}`}
              </button>
              <div className="flex gap-2">
                <button onClick={() => setMostrarCrearGrupos(false)} className="text-sm font-medium px-4 py-2 rounded-lg border border-slate-200 text-slate-600">Cerrar</button>
                <button
                  disabled={!grupo2EsValido}
                  onClick={() => setMostrarCrearGrupos(false)}
                  className="text-sm font-medium px-4 py-2 rounded-lg"
                  style={{ background: grupo2EsValido ? '#1A9D87' : '#A8E4D8', color: grupo2EsValido ? '#FAFEFE' : '#3D5250' }}
                >
                  Guardar grupos
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {grupoEnSeleccion && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center" style={{ background: 'rgba(15,23,42,0.55)' }}>
          <div className="modal-surface w-full max-w-lg rounded-2xl bg-white border border-slate-200 p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <div className="text-sm font-semibold text-slate-800">Seleccionar integrantes</div>
              <button onClick={() => setGrupoEnSeleccion(null)} className="text-slate-400 hover:text-slate-600 text-lg leading-none" aria-label="Cerrar">x</button>
            </div>
            <div className="max-h-72 overflow-y-auto space-y-2">
              {estudiantesClase.map((student) => (
                <label key={student.id} className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={Boolean(seleccionTemporal[student.id])}
                    onChange={(e) => setSeleccionTemporal((prev) => ({ ...prev, [student.id]: e.target.checked }))}
                  />
                  {student.nombre}
                </label>
              ))}
              {estudiantesClase.length === 0 && (
                <p className="text-xs text-slate-500">Esta clase no tiene estudiantes disponibles.</p>
              )}
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button onClick={() => setGrupoEnSeleccion(null)} className="text-sm font-medium px-4 py-2 rounded-lg border border-slate-200 text-slate-600">Cancelar</button>
              <button onClick={confirmarIntegrantesGrupo} className="text-sm font-medium px-4 py-2 rounded-lg bg-[#1A9D87] text-white">Aceptar</button>
            </div>
          </div>
        </div>
      )}

      {mostrarCodigoClase && (
        <div className="fixed inset-0 z-[65] flex items-center justify-center" style={{ background: 'rgba(15,23,42,0.55)' }}>
          <div className="modal-surface w-full max-w-md rounded-2xl bg-white border border-slate-200 p-6 shadow-xl">
            <div className="flex items-center justify-between mb-3">
              <div className="text-sm font-semibold text-slate-800">Ingresar codigo de clase</div>
              <button onClick={cerrarModalCodigoClase} className="text-slate-400 hover:text-slate-600 text-lg leading-none" aria-label="Cerrar">x</button>
            </div>
            <p className="text-xs text-slate-500 mb-3">
              Para entrar al taller <strong>{accesoPendiente?.taller?.nombre || 'seleccionado'}</strong>, escribe el codigo de clase.
            </p>
            <input
              type="text"
              value={codigoClaseInput}
              onChange={(e) => {
                setCodigoClaseInput(e.target.value)
                if (errorCodigoClase) setErrorCodigoClase('')
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') confirmarCodigoClase()
              }}
              placeholder="Ej. TLR-ABC123"
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm uppercase"
            />
            {errorCodigoClase && <p className="mt-2 text-xs text-red-600">{errorCodigoClase}</p>}

            <div className="mt-4 flex justify-end gap-2">
              <button onClick={cerrarModalCodigoClase} className="text-sm font-medium px-4 py-2 rounded-lg border border-slate-200 text-slate-600">Cancelar</button>
              <button onClick={confirmarCodigoClase} className="text-sm font-medium px-4 py-2 rounded-lg bg-[#1A9D87] text-white">Entrar</button>
            </div>
          </div>
        </div>
      )}

      {editarClase && puedeGestionarTalleres && (
        <div className="fixed inset-0 z-50 flex items-center justify-center" style={{ background: 'rgba(15,23,42,0.45)' }}>
          <div className="modal-surface w-full max-w-lg rounded-2xl bg-white border border-slate-200 p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <div className="text-sm font-semibold text-slate-800">Editar clase</div>
              <button onClick={() => setEditarClase(null)} className="text-slate-400 hover:text-slate-600 text-lg leading-none" aria-label="Cerrar">x</button>
            </div>

            <label className="block text-xs font-medium text-slate-600 mb-1">Nombre</label>
            <input name="name" value={formEditar.name} onChange={(e) => setFormEditar({ ...formEditar, name: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm" />

            <label className="block text-xs font-medium text-slate-600 mt-3 mb-1">Imagen (archivo)</label>
            <input type="file" accept="image/*" onChange={onFileChange} className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm" />
            {(formEditar.imagen_preview || formEditar.imagen_actual) && (
              <div className="mt-3 rounded-lg border border-slate-200 overflow-hidden">
                <img
                  src={formEditar.imagen_preview || formEditar.imagen_actual}
                  alt="Vista previa"
                  className="w-full h-36 object-cover"
                />
              </div>
            )}

            <label className="block text-xs font-medium text-slate-600 mt-3 mb-1">Descripcion</label>
            <textarea name="descripcion" value={formEditar.descripcion} onChange={(e) => setFormEditar({ ...formEditar, descripcion: e.target.value })} rows="3" className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm" />

            {errorEditar && <div className="text-red-500 text-xs mt-3">{errorEditar}</div>}

            <div className="mt-4 flex gap-2 justify-end">
              <button onClick={() => setEditarClase(null)} className="text-sm font-medium px-4 py-2 rounded-lg border border-slate-200 text-slate-600">Cancelar</button>
              <button
                onClick={guardarEdicion}
                disabled={cargandoEditar}
                className="text-sm font-medium px-4 py-2 rounded-lg"
                style={{
                  background: DEFAULT_THEME_COLOR,
                  color: '#FAFEFE',
                  opacity: cargandoEditar ? 0.7 : 1,
                  boxShadow: '0 10px 20px rgba(0, 0, 0, 0.2)',
                }}
              >
                {cargandoEditar ? 'Guardando...' : 'Guardar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {mostrarEliminar && puedeGestionarTalleres && (
        <div className="fixed inset-0 z-50 flex items-center justify-center" style={{ background: 'rgba(15,23,42,0.45)' }}>
          <div className="modal-surface w-full max-w-md rounded-2xl bg-white border border-slate-200 p-6 shadow-xl">
            <div className="text-sm font-semibold text-slate-800">Eliminar clase</div>
            <div className="text-sm text-slate-500 mt-2">Seguro que quieres eliminar la clase "{claseEliminar?.nombre}"? Esta accion no se puede deshacer.</div>
            <div className="mt-5 flex gap-2 justify-end">
              <button onClick={() => setMostrarEliminar(false)} className="text-sm font-medium px-4 py-2 rounded-lg border border-slate-200 text-slate-600">Cancelar</button>
              <button onClick={eliminarClase} disabled={cargandoEliminar} className="text-sm font-medium px-4 py-2 rounded-lg" style={{ background: '#C8930A', color: '#FAFEFE', opacity: cargandoEliminar ? 0.7 : 1 }}>
                {cargandoEliminar ? 'Eliminando...' : 'Eliminar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function SeccionInicio({
  onOpenCurso,
  talleres,
  errorCargaClases = '',
  errorAccesoTaller = '',
  esDocente,
  puedeGestionarTalleres,
  onEditar,
  onEliminar,
}) {
  return (
    <div className="p-8">
      {errorAccesoTaller && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {errorAccesoTaller}
        </div>
      )}

      {talleres.length === 0 && (
        <div className="empty-state rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-500 flex flex-col md:flex-row md:items-center gap-4">
          <div className="empty-illustration">CL</div>
          <div className="flex-1">
            <div className="headline text-lg text-slate-800">
              {errorCargaClases ? 'No se pudieron cargar las clases' : 'Aun no hay clases activas'}
            </div>
            <div className="mt-2 text-sm text-slate-500">
              {errorCargaClases
                ? errorCargaClases
                : 'Cuando el docente cree una clase, aparecera aqui con sus materiales y anuncios.'}
            </div>
          </div>
          {esDocente && (
            <div className="text-xs text-slate-400">
              {errorCargaClases
                ? 'Asegurate de tener backend y Odoo encendidos antes de crear clases.'
                : (puedeGestionarTalleres
                  ? 'Usa el boton + para crear tu primera clase.'
                  : 'Solo direccion puede crear talleres.')}
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {talleres.map((taller) => (
          <TallerCard
            key={taller.id}
            taller={taller}
            onOpenCurso={onOpenCurso}
            puedeGestionarTalleres={puedeGestionarTalleres}
            onEditar={onEditar}
            onEliminar={onEliminar}
          />
        ))}
      </div>
    </div>
  )
}

function SeccionClasesDocente({ talleres, usuario }) {
  const formatAssignedDate = (value) => {
    if (!value) return 'Sin registro'
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) return 'Sin registro'
    return date.toLocaleDateString('es-DO', { day: '2-digit', month: '2-digit', year: 'numeric' })
  }

  const normalizeName = (value) => String(value || '').trim().toLowerCase()
  const userId = Number.parseInt(usuario?.id, 10)
  const mine = (talleres || []).filter((taller) => {
    const teacherUserId = Number.parseInt(taller?.raw?.teacher_user_id, 10)
    if (Number.isInteger(userId) && userId > 0 && Number.isInteger(teacherUserId) && teacherUserId > 0) {
      return userId === teacherUserId
    }
    return normalizeName(taller?.docente) === normalizeName(usuario?.nombre)
  })

  return (
    <div className="p-8">
      <div className="mb-6 rounded-2xl border border-[#BEE8DF] bg-gradient-to-r from-[#ECFEF8] via-[#F3FFFC] to-[#F0FDFA] p-5 shadow-[0_8px_24px_rgba(20,184,166,0.10)]">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.14em] text-[#0F766E] font-semibold">Panel Docente</p>
            <h2 className="text-xl md:text-2xl font-semibold text-slate-800">Tus clases asignadas</h2>
            <p className="mt-1 text-sm text-slate-600">Consulta rapidamente codigos y fechas de cada clase.</p>
          </div>
          <div className="inline-flex items-center gap-2 rounded-xl border border-[#8FD9CC] bg-white/80 px-3 py-2">
            <span className="text-xs text-slate-500">Total</span>
            <span className="text-base font-semibold text-[#0F766E]">{mine.length}</span>
            <span className="text-xs text-slate-500">clase{mine.length === 1 ? '' : 's'}</span>
          </div>
        </div>
      </div>

      {mine.length === 0 && (
        <div className="empty-state rounded-2xl border border-dashed border-slate-300 bg-gradient-to-br from-slate-50 to-white p-8 text-sm text-slate-500 text-center">
          No tienes clases asignadas por ahora.
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {mine.map((taller) => (
          <div
            key={`doc-class-${taller.id}`}
            className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_10px_24px_rgba(15,23,42,0.06)] transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_16px_34px_rgba(15,23,42,0.12)]"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] uppercase tracking-[0.12em] text-slate-500 font-semibold">Clase</p>
                <h3 className="mt-1 text-base font-semibold text-slate-800">{taller.nombre || 'Sin nombre'}</h3>
              </div>
              <span className="rounded-full border border-[#A7E4D8] bg-[#ECFEF8] px-2.5 py-1 text-[11px] font-semibold text-[#0F766E]">
                Activa
              </span>
            </div>

            <div className="mt-4 space-y-2.5 text-sm">
              <div className="rounded-xl border border-slate-100 bg-slate-50/80 px-3 py-2.5 flex items-center justify-between gap-2">
                <span className="text-slate-500">Dia asignado</span>
                <span className="font-medium text-slate-700">{formatAssignedDate(taller.fechaAsignacion)}</span>
              </div>
              <div className="rounded-xl border border-slate-100 bg-slate-50/80 px-3 py-2.5 flex items-center justify-between gap-2">
                <span className="text-slate-500">Codigo de taller</span>
                <span className="font-mono text-[13px] font-semibold text-[#0F766E]">{taller.codigoClase || 'Sin codigo'}</span>
              </div>
              <div className="rounded-xl border border-slate-100 bg-slate-50/80 px-3 py-2.5 flex items-center justify-between gap-2">
                <span className="text-slate-500">Nombre de taller</span>
                <span className="font-medium text-slate-700">{taller.nombre || 'Sin nombre'}</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function SeccionModulosTalleres({ talleres, getModulesForClass, errorModulos, onAbrirModulo }) {
  const modulosFlat = (talleres || []).flatMap((taller) => (
    (getModulesForClass?.(taller) || []).map((modulo, index) => ({
      taller,
      modulo,
      index,
    }))
  ))

  return (
    <div className="p-8">
      {errorModulos && (
        <div className="mb-4 text-xs text-red-500">{errorModulos}</div>
      )}
      {modulosFlat.length === 0 && (
        <div className="empty-state rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-sm text-slate-500">
          No hay modulos registrados todavia.
        </div>
      )}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {modulosFlat.map(({ taller, modulo }) => (
            <ModuloCard
              key={`${taller.id}-${modulo.id}`}
              taller={taller}
              modulo={modulo}
              esDocente={false}
              onAbrir={() => onAbrirModulo?.(taller, modulo)}
            />
        ))}
      </div>
    </div>
  )
}

function SeccionModulos({ taller, modulos, esDocente, onCrearModulo, onActualizarModulo, onAbrirModulo, cargandoModulos, errorModulos }) {
  const [mostrarCrear, setMostrarCrear] = useState(false)
  const [formCrear, setFormCrear] = useState({
    nombre: '',
    descripcion: '',
  })
  const [errorCrear, setErrorCrear] = useState('')
  const [cargandoCrear, setCargandoCrear] = useState(false)
  const [editarModulo, setEditarModulo] = useState(null)
  const [formEditarModulo, setFormEditarModulo] = useState({
    nombre: '',
    descripcion: '',
  })
  const [errorEditarModulo, setErrorEditarModulo] = useState('')
  const [cargandoEditarModulo, setCargandoEditarModulo] = useState(false)

  const abrirCrear = () => {
    setFormCrear({
      nombre: '',
      descripcion: '',
    })
    setErrorCrear('')
    setMostrarCrear(true)
  }

  const crear = async () => {
    setCargandoCrear(true)
    const result = await onCrearModulo?.({
      nombre: formCrear.nombre,
      descripcion: formCrear.descripcion,
    })
    setCargandoCrear(false)
    if (!result?.ok) {
      setErrorCrear(result?.message || 'No se pudo crear el modulo.')
      return
    }
    setMostrarCrear(false)
  }

  const abrirEditor = (modulo) => {
    setEditarModulo(modulo)
    setFormEditarModulo({
      nombre: modulo?.nombre || '',
      descripcion: modulo?.descripcion || '',
    })
    setErrorEditarModulo('')
  }

  const guardarEdicionModulo = async () => {
    if (!editarModulo?.id || !taller?.id) return
    if (!formEditarModulo.nombre.trim()) {
      setErrorEditarModulo('Escribe el nombre del modulo')
      return
    }
    setCargandoEditarModulo(true)
    const result = await onActualizarModulo?.(taller.id, editarModulo.id, {
      nombre: formEditarModulo.nombre.trim(),
      descripcion: formEditarModulo.descripcion || '',
    })
    setCargandoEditarModulo(false)
    if (!result?.ok) {
      setErrorEditarModulo(result?.message || 'No se pudo actualizar el modulo.')
      return
    }
    setEditarModulo(null)
  }

  return (
    <div className="p-8">
      {errorModulos && <div className="mb-4 text-xs text-red-500">{errorModulos}</div>}
      <div className="mb-4 flex items-center justify-between">
        <div className="text-sm text-slate-500">
          Curso: <span className="font-semibold text-slate-700">{taller?.nombre || 'Sin curso seleccionado'}</span>
        </div>
        {esDocente && (
          <button
            onClick={abrirCrear}
            className="h-10 w-10 rounded-full border flex items-center justify-center text-lg font-semibold"
            style={{
              background: '#FAFEFE',
              color: '#1C2B2A',
              borderColor: 'rgba(26,58,42,0.35)',
            }}
            aria-label="Crear modulo"
            title="Crear modulo"
          >
            +
          </button>
        )}
      </div>
      {cargandoModulos && (
        <div className="mb-4 text-sm text-slate-500">Cargando modulos...</div>
      )}
      {!cargandoModulos && modulos.length === 0 && (
        <div className="empty-state rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-sm text-slate-500">
          No hay modulos creados todavia para este curso.
        </div>
      )}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {modulos.map((modulo) => (
          <ModuloCard
            key={modulo.id}
            taller={taller}
            modulo={modulo}
            esDocente={esDocente}
            onAbrir={() => onAbrirModulo?.(modulo)}
            onEditar={() => abrirEditor(modulo)}
          />
        ))}
      </div>

      {mostrarCrear && esDocente && (
        <div className="fixed inset-0 z-50 flex items-center justify-center" style={{ background: 'rgba(15,23,42,0.45)' }}>
          <div className="modal-surface w-full max-w-lg rounded-2xl bg-white border border-slate-200 p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <div className="text-sm font-semibold text-slate-800">Crear modulo</div>
              <button onClick={() => setMostrarCrear(false)} className="text-slate-400 hover:text-slate-600 text-lg leading-none" aria-label="Cerrar">x</button>
            </div>

            <label className="block text-xs font-medium text-slate-600 mb-1">Nombre</label>
            <input
              value={formCrear.nombre}
              onChange={(e) => setFormCrear((prev) => ({ ...prev, nombre: e.target.value }))}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm"
            />

            <label className="block text-xs font-medium text-slate-600 mt-3 mb-1">Descripcion</label>
            <textarea
              value={formCrear.descripcion}
              onChange={(e) => setFormCrear((prev) => ({ ...prev, descripcion: e.target.value }))}
              rows="3"
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm"
            />

            {errorCrear && <div className="text-red-500 text-xs mt-3">{errorCrear}</div>}

            <div className="mt-4 flex gap-2 justify-end">
              <button onClick={() => setMostrarCrear(false)} className="text-sm font-medium px-4 py-2 rounded-lg border border-slate-200 text-slate-600">Cancelar</button>
              <button
                onClick={crear}
                disabled={cargandoCrear}
                className="text-sm font-medium px-4 py-2 rounded-lg"
                style={{
                  background: DEFAULT_THEME_COLOR,
                  color: '#FAFEFE',
                  opacity: cargandoCrear ? 0.7 : 1,
                }}
              >
                {cargandoCrear ? 'Creando...' : 'Crear'}
              </button>
            </div>
          </div>
        </div>
      )}

      {editarModulo && esDocente && (
        <div className="fixed inset-0 z-50 flex items-center justify-center" style={{ background: 'rgba(15,23,42,0.45)' }}>
          <div className="modal-surface w-full max-w-lg rounded-2xl bg-white border border-slate-200 p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <div className="text-sm font-semibold text-slate-800">Editar modulo</div>
              <button onClick={() => setEditarModulo(null)} className="text-slate-400 hover:text-slate-600 text-lg leading-none" aria-label="Cerrar">x</button>
            </div>

            <label className="block text-xs font-medium text-slate-600 mb-1">Nombre</label>
            <input
              value={formEditarModulo.nombre}
              onChange={(e) => setFormEditarModulo((prev) => ({ ...prev, nombre: e.target.value }))}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm"
            />

            <label className="block text-xs font-medium text-slate-600 mt-3 mb-1">Descripcion</label>
            <textarea
              value={formEditarModulo.descripcion}
              onChange={(e) => setFormEditarModulo((prev) => ({ ...prev, descripcion: e.target.value }))}
              rows="3"
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm"
            />

            {errorEditarModulo && <div className="text-red-500 text-xs mt-3">{errorEditarModulo}</div>}

            <div className="mt-4 flex gap-2 justify-end">
              <button onClick={() => setEditarModulo(null)} className="text-sm font-medium px-4 py-2 rounded-lg border border-slate-200 text-slate-600">Cancelar</button>
              <button
                onClick={guardarEdicionModulo}
                disabled={cargandoEditarModulo}
                className="text-sm font-medium px-4 py-2 rounded-lg"
                style={{
                  background: DEFAULT_THEME_COLOR,
                  color: '#FAFEFE',
                  opacity: cargandoEditarModulo ? 0.7 : 1,
                }}
              >
                {cargandoEditarModulo ? 'Guardando...' : 'Guardar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function ModuloCard({ taller, modulo, esDocente, onAbrir, onEditar }) {
  const color = DEFAULT_THEME_COLOR
  const buttonTextColor = getContrastTextColor(color)

  return (
    <div
      className="card-detail no-banner-shadow rounded-xl overflow-hidden bg-white border border-slate-200 transition-all duration-300 hover:-translate-y-0.5"
    >
      <div
        className="relative h-28 px-5 pt-4 pb-3"
        style={{
          backgroundImage: `linear-gradient(135deg, rgba(15,23,42,0.26) 0%, rgba(15,23,42,0.16) 68%), url(${taller?.imagen})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
      >
        <div className="relative z-10">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="font-semibold text-white leading-tight" style={{ fontSize: '1.05rem' }}>
                {modulo.nombre}
              </h3>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-white/85">
                <span
                  className="px-2 py-0.5 rounded"
                  style={{ background: 'rgba(15, 23, 42, 0.35)', border: '1px solid rgba(255,255,255,0.15)' }}
                >
                  {taller?.periodo}
                </span>
                <span className="text-white/75">{taller?.docente}</span>
              </div>
            </div>
            <div
              className="w-10 h-10 rounded-md flex items-center justify-center text-xs font-semibold"
              style={{ background: 'rgba(255,255,255,0.22)', color, border: `1px solid ${toRgba(color, 0.55)}` }}
            >
              M
            </div>
          </div>

          <button
            onClick={onAbrir}
            className="absolute -bottom-4 right-5 w-10 h-10 rounded-full flex items-center justify-center text-base font-semibold border"
            style={{
              background: '#FAFEFE',
              color,
              borderColor: toRgba(color, 0.35),
            }}
            aria-label="Abrir modulo"
            title="Abrir modulo"
          >
            +
          </button>
        </div>
      </div>

        <div className="px-5 pt-5 pb-4">
          <p className="text-sm text-slate-600">{modulo.descripcion || 'Sin descripcion del modulo.'}</p>

          <button
            onClick={onAbrir}
          className="mt-4 w-full text-sm font-medium py-2.5 rounded-lg cursor-pointer border transition-all duration-200 hover:brightness-95"
          style={{
            background: color,
            color: buttonTextColor,
            borderColor: toRgba(color, 0.5),
          }}
          >
            Ir al modulo
          </button>
        </div>

      <div className="px-5 py-3 border-t border-slate-100 flex items-center justify-between gap-4 text-slate-500 bg-slate-50/60">
        {esDocente ? (
          <button
            onClick={onEditar}
            className="text-xs font-semibold px-3 py-1.5 rounded-full border bg-white"
            style={{ borderColor: toRgba(color, 0.35), color }}
          >
            Editar
          </button>
        ) : (
          <div />
        )}
        <button className="bg-transparent border-0 cursor-pointer transition-colors" style={{ color }}>
          <IconFolder />
        </button>
        <button className="bg-transparent border-0 cursor-pointer transition-colors" style={{ color }}>
          <IconMore />
        </button>
      </div>
    </div>
  )
}

function TallerCard({ taller, onOpenCurso, puedeGestionarTalleres, onEditar, onEliminar }) {
  const color = DEFAULT_THEME_COLOR
  const buttonTextColor = getContrastTextColor(color)

  return (
    <div
      className="card-detail no-banner-shadow rounded-xl overflow-hidden bg-white border border-slate-200 transition-all duration-300 hover:-translate-y-0.5"
    >
      <div
        className="relative h-28 px-5 pt-4 pb-3"
        style={{
          backgroundImage: `linear-gradient(135deg, rgba(15,23,42,0.26) 0%, rgba(15,23,42,0.16) 68%), url(${taller.imagen})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
      >
        <div className="relative z-10">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="font-semibold text-white leading-tight" style={{ fontSize: '1.05rem' }}>
                {taller.nombre}
              </h3>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-white/85">
                <span
                  className="px-2 py-0.5 rounded"
                  style={{ background: 'rgba(15, 23, 42, 0.35)', border: '1px solid rgba(255,255,255,0.15)' }}
                >
                  {taller.periodo}
                </span>
                <span className="text-white/75">{taller.docente}</span>
              </div>
            </div>
            <div
              className="w-10 h-10 rounded-md flex items-center justify-center text-xs font-semibold text-white"
              style={{ background: 'rgba(255,255,255,0.22)', border: '1px solid rgba(255,255,255,0.44)' }}
            >
              {taller.icono}
            </div>
          </div>

          <div
            className="absolute -bottom-4 right-5 w-10 h-10 rounded-full flex items-center justify-center text-xs font-semibold overflow-hidden"
            style={{
              background: '#FAFEFE',
              color,
              border: `2px solid ${toRgba(color, 0.28)}`,
            }}
          >
            {taller.teacherAvatarUrl ? (
              <img src={taller.teacherAvatarUrl} alt="Docente" className="w-full h-full object-cover" />
            ) : (
              taller.grados.length
            )}
          </div>
        </div>
      </div>

      <div className="px-5 pt-5 pb-4">
        <p className="text-sm text-slate-600">{taller.descripcion}</p>

        <button
          onClick={() => onOpenCurso?.(taller)}
          className="mt-4 w-full text-sm font-medium py-2.5 rounded-lg cursor-pointer border transition-all duration-200 hover:brightness-95"
          style={{
            background: color,
            color: buttonTextColor,
            borderColor: toRgba(color, 0.42),
          }}
        >
          Ir al curso
        </button>
      </div>

      <div className="px-5 py-3 border-t border-slate-100 flex items-center justify-between gap-4 text-slate-500 bg-slate-50/60">
        {puedeGestionarTalleres ? (
          <div className="flex items-center gap-2">
            <button
              onClick={() => onEditar?.(taller)}
              className="text-xs font-semibold px-3 py-1.5 rounded-full border bg-white"
              style={{ borderColor: toRgba(color, 0.35), color }}
            >
              Editar
            </button>
            <button
              onClick={() => onEliminar?.(taller)}
              className="text-xs font-semibold px-3 py-1.5 rounded-full border border-red-200 text-red-600 hover:text-red-700 hover:border-red-300 bg-white"
            >
              Eliminar
            </button>
          </div>
        ) : (
          <div />
        )}
        <button className="bg-transparent border-0 cursor-pointer transition-colors" style={{ color }}>
          <IconMore />
        </button>
      </div>
    </div>
  )
}

function IconFolder() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
      <path d="M3.5 7.5A1.5 1.5 0 0 1 5 6h4l1.5 2h8A1.5 1.5 0 0 1 20 9.5v8A1.5 1.5 0 0 1 18.5 19H5A1.5 1.5 0 0 1 3.5 17.5v-10Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  )
}

function SeccionReportes({ usuario }) {
  const [items, setItems] = useState([])
  const [processingId, setProcessingId] = useState('')
  const [flash, setFlash] = useState('')

  useEffect(() => {
    listCommunityReports()
      .then((rows) => setItems(rows || []))
      .catch(() => setItems([]))
  }, [])

  const resolveReport = async (id, valid) => {
    const report = items.find((item) => item.id === id)
    if (!report) return
    setProcessingId(id)
    try {
      if (valid && report.postId) {
        await deletePostModerator(report.postId, report.reason || 'Reporte validado por direccion.')
        const recipientUserId = Number.parseInt(report.postAuthorUserId, 10)
        if (Number.isInteger(recipientUserId) && recipientUserId > 0) {
          createNotification({
            type: 'community_report_valid',
            classId: null,
            assignmentId: null,
            moduleId: null,
            recipientUserIds: [recipientUserId],
            text: `Tu publicacion fue eliminada por el director. Motivo: ${report.reason || 'Reporte validado'}.`,
          })
        }
      }
      await resolveCommunityReport(id, valid ? 'valido' : 'no_valido', usuario?.nombre || 'Director')
      const next = items.map((item) => (item.id === id ? { ...item, status: valid ? 'valido' : 'no_valido', reviewedAt: new Date().toISOString(), reviewedBy: usuario?.nombre || 'Director' } : item))
      setItems(next)
      setFlash(valid ? 'Reporte validado: publicacion eliminada y usuario notificado.' : 'Reporte marcado como no valido.')
      setTimeout(() => setFlash(''), 2200)
    } finally {
      setProcessingId('')
    }
  }

  return (
    <div className="p-8">
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="text-base font-semibold text-slate-800 mb-3">Reportes de comunidad</div>
        {flash && <div className="mb-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">{flash}</div>}
        <div className="space-y-3">
          {items.map((item) => (
            <div key={item.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="text-sm font-semibold text-slate-700">{item.postTitle || 'Publicacion reportada'}</div>
              {item.postAuthorName && <div className="text-xs text-slate-500">Autor: {item.postAuthorName}</div>}
              {item.postText && <div className="text-xs text-slate-500">Publicacion: {item.postText}</div>}
              <div className="text-xs text-slate-500">Motivo: {item.reason}</div>
              {item.description && <div className="text-xs text-slate-500">Detalle: {item.description}</div>}
              <div className="mt-2 flex gap-2">
                <button disabled={processingId === item.id} onClick={() => resolveReport(item.id, true)} className="rounded-md bg-red-600 px-2 py-1 text-xs font-semibold text-white disabled:opacity-60">{processingId === item.id ? 'Procesando...' : 'Valido'}</button>
                <button disabled={processingId === item.id} onClick={() => resolveReport(item.id, false)} className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-700 disabled:opacity-60">No valido</button>
              </div>
            </div>
          ))}
          {items.length === 0 && <div className="text-sm text-slate-500">No hay reportes.</div>}
        </div>
      </div>
    </div>
  )
}

function IconBell() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M15 17H9m8-1v-4a5 5 0 1 0-10 0v4l-2 2h14l-2-2Zm-6 4h2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function IconMore() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="5" r="1.8" fill="currentColor" />
      <circle cx="12" cy="12" r="1.8" fill="currentColor" />
      <circle cx="12" cy="19" r="1.8" fill="currentColor" />
    </svg>
  )
}





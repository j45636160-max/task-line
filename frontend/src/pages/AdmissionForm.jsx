import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  chooseAdmissionWorkshop,
  getAdmissionTalleres,
  getStudentAdmissionRequests,
  submitAdmission,
} from '../api/odoo'
import { useAuth } from '../context/AuthContext'

const cardStyle = {
  background: '#FAFEFE',
  border: '1px solid #E4F6F3',
  borderRadius: 14,
  boxShadow: '0 10px 24px rgba(15, 23, 42, 0.06)',
}
const MAX_TALLERES = 3

function HomeHeader() {
  return (
    <nav className="w-full px-6 py-4 bg-[#F0F8F7E6] backdrop-blur-xl border-b border-[#E4F6F3] sticky top-0 z-20">
      <div className="max-w-6xl mx-auto flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div
            className="w-12 h-12 rounded-2xl bg-[#1C2B2A] text-white flex items-center justify-center font-semibold"
            style={{ boxShadow: '0 8px 20px rgba(26,58,42,0.35)' }}
          >
            IP
          </div>
          <div>
            <p className="text-sm font-semibold leading-none">
              <span className="text-[#1A9D87]">Task</span><span className="text-[#1C2B2A]">Line</span>
            </p>
            <p className="text-[11px] text-slate-500 mt-1">Plataforma de gestion academica</p>
          </div>
        </div>
        <a
          href="/login"
          className="text-sm font-medium px-5 py-2.5 rounded-full bg-[#1C2B2A] text-white hover:bg-[#1C2B2A] transition-all duration-200"
        >
          Login
        </a>
      </div>
    </nav>
  )
}

export default function AdmissionForm() {
  const { usuario } = useAuth()
  const [form, setForm] = useState({
    nombre: '',
    apellido: '',
    edad: '',
    email: '',
    razones: '',
    taller_ids: [],
  })
  const [talleres, setTalleres] = useState([])
  const [cargandoTalleres, setCargandoTalleres] = useState(true)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')
  const [okId, setOkId] = useState('')
  const [admissions, setAdmissions] = useState([])
  const [cargandoAdmissions, setCargandoAdmissions] = useState(false)
  const [busyChoiceKey, setBusyChoiceKey] = useState('')
  const [mostrarFormularioCompleto, setMostrarFormularioCompleto] = useState(false)

  useEffect(() => {
    let ignore = false
    const run = async (showLoader = false) => {
      if (showLoader) setCargandoTalleres(true)
      try {
        const rows = await getAdmissionTalleres()
        if (!ignore) {
          setTalleres(rows)
          const validIds = new Set(rows.map((taller) => taller.id))
          setForm((prev) => ({
            ...prev,
            taller_ids: prev.taller_ids.filter((id) => validIds.has(id)),
          }))
        }
      } catch (err) {
        if (!ignore) setError(err?.message || 'No se pudieron cargar los talleres.')
      } finally {
        if (!ignore) setCargandoTalleres(false)
      }
    }
    run(true)
    const refreshId = window.setInterval(() => run(false), 30000)
    return () => {
      ignore = true
      window.clearInterval(refreshId)
    }
  }, [])

  useEffect(() => {
    if (!usuario?.email) return
    setForm((prev) => (prev.email ? prev : { ...prev, email: usuario.email }))
  }, [usuario?.email])

  const loadAdmissions = useCallback(async (email) => {
    const safeEmail = String(email || '').trim()
    if (!safeEmail || !safeEmail.includes('@')) {
      setAdmissions([])
      return
    }
    setCargandoAdmissions(true)
    try {
      const rows = await getStudentAdmissionRequests(safeEmail)
      setAdmissions(rows)
    } catch (err) {
      setError(err?.message || 'No se pudo cargar el estado de tus solicitudes.')
    } finally {
      setCargandoAdmissions(false)
    }
  }, [])

  useEffect(() => {
    loadAdmissions(form.email)
  }, [form.email, loadAdmissions])

  const canSubmit = useMemo(() => (
    form.nombre.trim() &&
    form.apellido.trim() &&
    String(form.edad).trim() &&
    form.email.trim() &&
    form.razones.trim() &&
    form.taller_ids.length > 0 &&
    form.taller_ids.length <= MAX_TALLERES &&
    !enviando
  ), [form, enviando])

  const latestResolvedAdmission = useMemo(() => (
    (admissions || []).find((item) => item.status === 'accepted' || item.status === 'rejected') || null
  ), [admissions])

  const statusCompacto = latestResolvedAdmission && !mostrarFormularioCompleto

  const onChange = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  const toggleTaller = (id) => {
    setError('')
    setForm((prev) => {
      const has = prev.taller_ids.includes(id)
      if (!has && prev.taller_ids.length >= MAX_TALLERES) {
        setError(`Solo puedes seleccionar hasta ${MAX_TALLERES} talleres.`)
        return prev
      }
      return {
        ...prev,
        taller_ids: has ? prev.taller_ids.filter((item) => item !== id) : [...prev.taller_ids, id],
      }
    })
  }

  const onSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setOkId('')
    if (!canSubmit) {
      if (form.taller_ids.length > MAX_TALLERES) {
        setError(`Solo puedes seleccionar hasta ${MAX_TALLERES} talleres.`)
      } else {
        setError('Completa todos los campos y selecciona al menos un taller.')
      }
      return
    }
    setEnviando(true)
    try {
      const resp = await submitAdmission({
        nombre: form.nombre.trim(),
        apellido: form.apellido.trim(),
        edad: Number.parseInt(form.edad, 10),
        email: form.email.trim(),
        razones: form.razones.trim(),
        taller_ids: form.taller_ids,
        student_code: usuario?.codigoUnico || '',
      })
      setOkId(String(resp?.id || ''))
      setForm({
        nombre: '',
        apellido: '',
        edad: '',
        email: form.email.trim(),
        razones: '',
        taller_ids: [],
      })
      await loadAdmissions(form.email.trim())
    } catch (err) {
      setError(err?.message || 'No se pudo enviar la solicitud.')
    } finally {
      setEnviando(false)
    }
  }

  const chooseWorkshop = async (admissionId, tallerId) => {
    const key = `${admissionId}:${tallerId}`
    setBusyChoiceKey(key)
    setError('')
    try {
      await chooseAdmissionWorkshop(admissionId, {
        email: form.email.trim(),
        taller_id: tallerId,
      })
      await loadAdmissions(form.email.trim())
    } catch (err) {
      setError(err?.message || 'No se pudo completar tu eleccion.')
    } finally {
      setBusyChoiceKey('')
    }
  }

  const getStatusText = (status) => {
    if (status === 'accepted') return 'Aprobada'
    if (status === 'rejected') return 'Rechazada'
    if (status === 'choice_required') return 'Debes elegir taller'
    return 'Pendiente de revision'
  }

  return (
    <div className="min-h-screen bg-[#F0F8F7]">
      <HomeHeader />
      <div className="mx-auto max-w-4xl py-8 px-4 md:px-6">
        <div className="mb-4 flex items-center justify-between">
          <Link to="/home" className="text-sm text-[#1C2B2A] hover:text-[#1C2B2A]">
            Volver al inicio
          </Link>
        </div>

        <div style={{ ...cardStyle, borderTop: '4px solid #1C2B2A' }} className="p-6 md:p-7">
          <h1 className="font-semibold text-[#1C2B2A]" style={{ fontSize: 32, lineHeight: 1.2 }}>
            Solicitud de aplicacion a talleres
          </h1>
          <div className="mt-3 h-px w-full bg-slate-200" />
          <p className="mt-3 text-slate-600 text-sm md:text-base">
            Completa tus datos y selecciona los talleres que te interesan (maximo {MAX_TALLERES}).
          </p>
        </div>

        {statusCompacto && (
          <div style={cardStyle} className="mt-4 p-5 md:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs text-slate-500">Ultima solicitud #{latestResolvedAdmission.id}</p>
                <p className={`text-sm font-semibold ${latestResolvedAdmission.status === 'accepted' ? 'text-emerald-700' : 'text-red-700'}`}>
                  Estado: {latestResolvedAdmission.status === 'accepted' ? 'Aceptado' : 'Rechazado'}
                </p>
                {latestResolvedAdmission.status === 'accepted' && (
                  <p className="text-xs text-emerald-700 mt-1">
                    Codigo de clase: <strong>{latestResolvedAdmission.class_code || 'Pendiente'}</strong> | Codigo de estudiante: <strong>{latestResolvedAdmission.student_code || 'Pendiente'}</strong>
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setMostrarFormularioCompleto(true)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
              >
                Enviar nueva solicitud
              </button>
            </div>
          </div>
        )}

        <form onSubmit={onSubmit} className={`mt-4 space-y-4 ${statusCompacto ? 'opacity-70' : ''}`}>
          {statusCompacto && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-2 text-xs text-slate-600">
              El formulario esta comprimido porque ya tienes una solicitud finalizada.
            </div>
          )}
          <div style={cardStyle} className="p-6 md:p-7">
            <label className="text-[#1C2B2A] block mb-3 font-medium text-base md:text-lg">
              Nombre
            </label>
            <input
              value={form.nombre}
              onChange={(e) => onChange('nombre', e.target.value)}
              placeholder="Texto de respuesta corta"
              className="w-full text-sm md:text-base border-0 border-b border-slate-300 bg-transparent px-0 py-2 focus:outline-none focus:border-[#1C2B2A]"
            />
          </div>

          <div style={cardStyle} className="p-6 md:p-7">
            <label className="text-[#1C2B2A] block mb-3 font-medium text-base md:text-lg">
              Apellido
            </label>
            <input
              value={form.apellido}
              onChange={(e) => onChange('apellido', e.target.value)}
              placeholder="Texto de respuesta corta"
              className="w-full text-sm md:text-base border-0 border-b border-slate-300 bg-transparent px-0 py-2 focus:outline-none focus:border-[#1C2B2A]"
            />
          </div>

          <div style={cardStyle} className="p-6 md:p-7">
            <label className="text-[#1C2B2A] block mb-3 font-medium text-base md:text-lg">
              Edad
            </label>
            <input
              type="number"
              min="1"
              value={form.edad}
              onChange={(e) => onChange('edad', e.target.value)}
              placeholder="Ej: 16"
              className="w-full text-sm md:text-base border-0 border-b border-slate-300 bg-transparent px-0 py-2 focus:outline-none focus:border-[#1C2B2A]"
            />
          </div>

          <div style={cardStyle} className="p-6 md:p-7">
            <label className="text-[#1C2B2A] block mb-3 font-medium text-base md:text-lg">
              Correo electronico
            </label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => onChange('email', e.target.value)}
              placeholder="ejemplo@correo.com"
              className="w-full text-sm md:text-base border-0 border-b border-slate-300 bg-transparent px-0 py-2 focus:outline-none focus:border-[#1C2B2A]"
            />
            <p className="mt-2 text-xs text-slate-500">Usa un correo real y activo para recibir el resultado, codigo de clase y codigo de estudiante.</p>
          </div>

          <div style={cardStyle} className="p-6 md:p-7">
            <label className="text-[#1C2B2A] block mb-3 font-medium text-base md:text-lg">
              Razones para aplicar
            </label>
            <textarea
              rows={4}
              value={form.razones}
              onChange={(e) => onChange('razones', e.target.value)}
              placeholder="Cuentanos por que te interesa participar."
              className="w-full text-sm md:text-base border border-slate-300 rounded-lg bg-white px-3 py-3 focus:outline-none focus:border-[#1C2B2A]"
            />
          </div>

          <div style={cardStyle} className="p-6 md:p-7">
            <h2 className="text-[#1C2B2A] block mb-3 font-medium text-base md:text-lg">
              Talleres
            </h2>
            <p className="text-xs text-slate-500 mb-2">
              Seleccionados: {form.taller_ids.length}/{MAX_TALLERES}
            </p>
            {cargandoTalleres && <p className="text-slate-500 text-sm">Cargando talleres...</p>}
            {!cargandoTalleres && talleres.length === 0 && (
              <p className="text-slate-500 text-sm">No hay talleres activos por el momento.</p>
            )}
            <div className="space-y-3 mt-2">
              {talleres.map((taller) => (
                <label key={taller.id} className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.taller_ids.includes(taller.id)}
                    onChange={() => toggleTaller(taller.id)}
                    className="mt-1 h-4 w-4 accent-[#1C2B2A]"
                  />
                  <span className="text-sm md:text-base text-slate-800">
                    {taller.name}
                    {taller.maestro_name ? (
                      <span className="block text-xs md:text-sm text-slate-500">Maestro: {taller.maestro_name}</span>
                    ) : null}
                  </span>
                </label>
              ))}
            </div>
          </div>

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-red-700 text-sm">
              {error}
            </div>
          )}

          {okId && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-emerald-800 text-sm">
              Solicitud enviada con exito. ID: {okId}
            </div>
          )}

          <div style={cardStyle} className="p-6 md:p-7">
            <h2 className="text-[#1C2B2A] block mb-2 font-medium text-base md:text-lg">
              Estado de tus solicitudes
            </h2>
            {cargandoAdmissions && <p className="text-sm text-slate-500">Cargando estado...</p>}
            {!cargandoAdmissions && admissions.length === 0 && (
              <p className="text-sm text-slate-500">No hay solicitudes registradas para este correo.</p>
            )}

            <div className="space-y-3">
              {admissions.map((admission) => (
                <div key={admission.id} className="rounded-lg border border-slate-200 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-800">Solicitud #{admission.id}</p>
                    <span className="text-xs font-semibold text-slate-600">{getStatusText(admission.status)}</span>
                  </div>

                  {admission.status === 'rejected' && (
                    <p className="mt-2 text-xs text-red-600">
                      Tus talleres seleccionados fueron rechazados. Revisa tu correo para mas detalles.
                    </p>
                  )}

                  {admission.status === 'accepted' && (
                    <p className="mt-2 text-xs text-emerald-700">
                      Codigo de clase: <strong>{admission.class_code || 'Pendiente'}</strong> | Codigo de estudiante: <strong>{admission.student_code || 'Pendiente'}</strong>
                    </p>
                  )}

                  {admission.status === 'choice_required' && (
                    <div className="mt-2">
                      <p className="text-xs text-indigo-700">
                        Fuiste aceptado en mas de un taller. Elige uno para ver tu codigo de clase:
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {(admission.accepted_options || []).map((option) => {
                          const key = `${admission.id}:${option.taller_id}`
                          const busy = busyChoiceKey === key
                          return (
                            <button
                              key={key}
                              type="button"
                              disabled={busy}
                              onClick={() => chooseWorkshop(admission.id, option.taller_id)}
                              className="rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 disabled:opacity-60"
                            >
                              {busy ? 'Guardando...' : option.taller_name}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="pt-1">
            <button
              type="submit"
              disabled={!canSubmit || statusCompacto}
              className="rounded-lg px-6 py-2.5 text-sm font-semibold text-white"
              style={{ background: canSubmit && !statusCompacto ? '#1C2B2A' : '#8FADA9', cursor: canSubmit && !statusCompacto ? 'pointer' : 'not-allowed' }}
            >
              {enviando ? 'Enviando...' : 'Enviar solicitud'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}


import { useEffect, useState } from 'react'
import StudentView from './StudentView'
import { useAuth } from '../context/AuthContext'
import { createClass, getTeacherUsers } from '../api/odoo'
import { DEFAULT_THEME_COLOR } from '../utils/classTheme'

const DEFAULT_IMAGE = 'https://images.unsplash.com/photo-1515879218367-8466d910aaa4?auto=format&fit=crop&w=1400&q=60'

export default function TeacherView() {
  const { usuario } = useAuth()
  const esDirector = usuario?.rol === 'director'
  const esDocente = usuario?.rol === 'docente' || usuario?.rol === 'director'
  const [mostrarForm, setMostrarForm] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)
  const [error, setError] = useState('')
  const [okMessage, setOkMessage] = useState('')
  const [cargando, setCargando] = useState(false)
  const [enClase, setEnClase] = useState(false)
  const [docentes, setDocentes] = useState([])
  const [cargandoDocentes, setCargandoDocentes] = useState(false)
  const [form, setForm] = useState({
    name: '',
    imagen_file: null,
    imagen_preview: '',
    descripcion: '',
    encargado_id: '',
    encargado_nombre: '',
  })

  useEffect(() => {
    if (!esDirector) return
    let ignore = false
    const run = async () => {
      setCargandoDocentes(true)
      try {
        const rows = await getTeacherUsers()
        if (!ignore) {
          setDocentes(rows)
          setForm((prev) => {
            if (prev.encargado_id && rows.some((item) => String(item.id) === String(prev.encargado_id))) return prev
            const first = rows[0] || null
            return {
              ...prev,
              encargado_id: first ? String(first.id) : '',
              encargado_nombre: first?.nombre || '',
            }
          })
        }
      } catch (err) {
        if (!ignore) setError(err?.message || 'No se pudo cargar la lista de docentes.')
      } finally {
        if (!ignore) setCargandoDocentes(false)
      }
    }
    run()
    return () => {
      ignore = true
    }
  }, [esDirector])

  const onChange = (e) => {
    const { name, value } = e.target
    setForm((prev) => ({ ...prev, [name]: value }))
  }

  const onSelectEncargado = (e) => {
    const value = String(e.target.value || '')
    const selected = docentes.find((item) => String(item.id) === value)
    setForm((prev) => ({
      ...prev,
      encargado_id: value,
      encargado_nombre: selected?.nombre || '',
    }))
  }

  const onFileChange = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      const dataUrl = reader.result
      setForm((prev) => ({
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

  const crearClase = async () => {
    if (!form.name.trim()) {
      setError('Escribe el nombre de la clase')
      return
    }
    if (!form.encargado_id || !form.encargado_nombre) {
      setError('Selecciona un docente encargado para el taller.')
      return
    }
    setError('')
    setOkMessage('')
    setCargando(true)
    try {
      const created = await createClass({
        name: form.name.trim(),
        teacher_name: form.encargado_nombre || 'Docente',
        teacher_id: Number.parseInt(form.encargado_id, 10),
        imagen_file: form.imagen_file || null,
        descripcion: form.descripcion || 'Clase creada por el docente.',
        theme_color: DEFAULT_THEME_COLOR,
      })
      const classCode = String(created?.class_code || '').trim()
      if (classCode) {
        setOkMessage(`Taller creado. Codigo unico: ${classCode}`)
      } else {
        setOkMessage('Taller creado con exito.')
      }
      setForm({
        name: '',
        imagen_file: null,
        imagen_preview: '',
        descripcion: '',
        encargado_id: form.encargado_id,
        encargado_nombre: form.encargado_nombre,
      })
      setMostrarForm(false)
      setRefreshKey((k) => k + 1)
    } catch (err) {
      setError(err.message || 'Error creando clase')
    } finally {
      setCargando(false)
    }
  }

  return (
    <div className="relative">
      <StudentView
        refreshKey={refreshKey}
        esDocente={esDocente}
        puedeGestionarTalleres={esDirector}
        onActiveChange={(activo) => setEnClase(activo === 'clase')}
      />

      {!enClase && esDirector && (
        <button
          onClick={() => {
            setError('')
            setMostrarForm(true)
          }}
          className="fixed bottom-6 right-6 h-12 w-12 rounded-full text-[#1C2B2A] text-2xl font-semibold flex items-center justify-center shadow-lg"
          style={{ background: '#2BBFA4' }}
          aria-label="Crear clase"
        >
          +
        </button>
      )}

      {okMessage && !mostrarForm && (
        <div className="fixed bottom-6 right-20 z-40 max-w-sm rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700 shadow">
          {okMessage}
        </div>
      )}

      {mostrarForm && esDirector && (
        <div className="fixed inset-0 z-50 flex items-center justify-center" style={{ background: 'rgba(15,23,42,0.45)' }}>
          <div className="modal-surface w-full max-w-lg rounded-2xl bg-white border border-slate-200 p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <div className="text-sm font-semibold text-slate-800">Crear clase</div>
              <button onClick={() => setMostrarForm(false)} className="text-slate-400 hover:text-slate-600 text-lg leading-none" aria-label="Cerrar">x</button>
            </div>

            {okMessage && (
              <div className="mb-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
                {okMessage}
              </div>
            )}

            <label className="block text-xs font-medium text-slate-600 mb-1">Nombre</label>
            <input name="name" value={form.name} onChange={onChange} className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm" />

            <label className="block text-xs font-medium text-slate-600 mt-3 mb-1">Encargado del taller</label>
            <select
              value={form.encargado_id}
              onChange={onSelectEncargado}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm"
              disabled={cargandoDocentes}
            >
              {!form.encargado_id && <option value="">Selecciona un docente...</option>}
              {docentes.map((docente) => (
                <option key={docente.id} value={String(docente.id)}>
                  {docente.nombre}
                </option>
              ))}
            </select>
            {cargandoDocentes && <p className="mt-1 text-xs text-slate-500">Cargando docentes...</p>}

            <label className="block text-xs font-medium text-slate-600 mt-3 mb-1">Imagen (archivo)</label>
            <input type="file" accept="image/*" onChange={onFileChange} className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm" />
            {(form.imagen_preview || DEFAULT_IMAGE) && (
              <div className="mt-3 rounded-lg border border-slate-200 overflow-hidden">
                <img
                  src={form.imagen_preview || DEFAULT_IMAGE}
                  alt="Vista previa"
                  className="w-full h-36 object-cover"
                />
              </div>
            )}

            <label className="block text-xs font-medium text-slate-600 mt-3 mb-1">Descripcion</label>
            <textarea name="descripcion" value={form.descripcion} onChange={onChange} rows="3" className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm" />

            {error && <div className="text-red-500 text-xs mt-3">{error}</div>}

            <div className="mt-4 flex gap-2 justify-end">
              <button onClick={() => setMostrarForm(false)} className="text-sm font-medium px-4 py-2 rounded-lg border border-slate-200 text-slate-600">Cancelar</button>
              <button
                onClick={crearClase}
                disabled={cargando}
                className="text-sm font-medium px-4 py-2 rounded-lg"
                style={{
                  background: DEFAULT_THEME_COLOR,
                  color: '#FAFEFE',
                  opacity: cargando ? 0.7 : 1,
                  boxShadow: '0 10px 20px rgba(0,0,0,0.2)',
                }}
              >
                {cargando ? 'Creando...' : 'Crear'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}



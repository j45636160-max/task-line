import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { createTeacherApplication } from '../utils/teacherApplications'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const emptyForm = {
  nombre: '',
  correo: '',
  telefono: '',
  ubicacion: '',
  titulos: '',
  certificaciones: '',
  anosEnsenando: '',
  lugaresTrabajo: '',
  materiasExperiencia: '',
  materiasImparte: '',
  nivel: '',
  modalidad: 'online',
  aceptaTerminos: false,
  referencias: '',
}

export default function TeacherApplicationForm() {
  const navigate = useNavigate()
  const [fase, setFase] = useState(1)
  const [form, setForm] = useState(emptyForm)
  const [files, setFiles] = useState([])
  const [error, setError] = useState('')
  const [ok, setOk] = useState('')

  const onChange = (e) => {
    const { name, value, type, checked } = e.target
    setForm((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }))
    setError('')
  }

  const next = () => setFase((prev) => Math.min(5, prev + 1))
  const back = () => setFase((prev) => Math.max(1, prev - 1))

  const validate = () => {
    if (!form.nombre.trim()) return 'Nombre obligatorio.'
    if (!EMAIL_RE.test(form.correo.trim())) return 'Correo invalido.'
    if (!form.telefono.trim()) return 'Telefono obligatorio.'
    if (!form.ubicacion.trim()) return 'Ubicacion obligatoria.'
    if (!form.titulos.trim()) return 'Agrega tus titulos.'
    if (!form.anosEnsenando.trim()) return 'Indica tus anos de experiencia.'
    if (!form.materiasImparte.trim()) return 'Indica las materias que enseñas.'
    if (!form.nivel.trim()) return 'Indica el nivel.'
    if (!form.aceptaTerminos) return 'Debes aceptar los terminos.'
    return ''
  }

  const submit = () => {
    const msg = validate()
    if (msg) {
      setError(msg)
      return
    }
    const fileNames = Array.from(files || []).map((file) => file.name)
    createTeacherApplication({
      personal: {
        nombre: form.nombre.trim(),
        correo: form.correo.trim(),
        telefono: form.telefono.trim(),
        ubicacion: form.ubicacion.trim(),
      },
      formacion: {
        titulos: form.titulos.trim(),
        certificaciones: form.certificaciones.trim(),
      },
      experiencia: {
        anos: form.anosEnsenando.trim(),
        lugares: form.lugaresTrabajo.trim(),
        materias: form.materiasExperiencia.trim(),
      },
      area: {
        materias: form.materiasImparte.trim(),
        nivel: form.nivel.trim(),
        modalidad: form.modalidad,
      },
      legal: {
        aceptaTerminos: form.aceptaTerminos,
        referencias: form.referencias.trim(),
      },
      documentos: fileNames,
    })
    setOk('Solicitud enviada con exito.')
    setError('')
    setTimeout(() => navigate('/home'), 1200)
  }

  return (
    <div className="min-h-screen bg-[#F0F8F7] p-6">
      <div className="mx-auto max-w-3xl rounded-2xl border border-[#A8E4D8] bg-white p-6">
        <div className="mb-5 flex items-center justify-between">
          <h1 className="text-2xl font-semibold text-[#1C2B2A]">Formulario docente</h1>
          <Link to="/home" className="text-sm text-[#1A9D87]">Volver</Link>
        </div>

        {fase === 1 && (
          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-slate-700">Datos personales</h2>
            <input name="nombre" value={form.nombre} onChange={onChange} placeholder="Nombre completo" className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
            <input name="correo" value={form.correo} onChange={onChange} placeholder="Correo" className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
            <input name="telefono" value={form.telefono} onChange={onChange} placeholder="Telefono" className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
            <input name="ubicacion" value={form.ubicacion} onChange={onChange} placeholder="Ubicacion" className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
          </div>
        )}

        {fase === 2 && (
          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-slate-700">Formacion academica</h2>
            <textarea name="titulos" value={form.titulos} onChange={onChange} placeholder="Titulos" rows="3" className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
            <textarea name="certificaciones" value={form.certificaciones} onChange={onChange} placeholder="Certificaciones" rows="3" className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
          </div>
        )}

        {fase === 3 && (
          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-slate-700">Experiencia</h2>
            <input name="anosEnsenando" value={form.anosEnsenando} onChange={onChange} placeholder="Años enseñando" className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
            <textarea name="lugaresTrabajo" value={form.lugaresTrabajo} onChange={onChange} placeholder="Dónde ha trabajado" rows="3" className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
            <textarea name="materiasExperiencia" value={form.materiasExperiencia} onChange={onChange} placeholder="Materias impartidas" rows="3" className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
          </div>
        )}

        {fase === 4 && (
          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-slate-700">Areas que enseña</h2>
            <textarea name="materiasImparte" value={form.materiasImparte} onChange={onChange} placeholder="Materias" rows="3" className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
            <input name="nivel" value={form.nivel} onChange={onChange} placeholder="Nivel" className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
            <select name="modalidad" value={form.modalidad} onChange={onChange} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm">
              <option value="online">Online</option>
              <option value="presencial">Presencial</option>
              <option value="mixta">Mixta</option>
            </select>
          </div>
        )}

        {fase === 5 && (
          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-slate-700">Legal y documentos</h2>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" name="aceptaTerminos" checked={form.aceptaTerminos} onChange={onChange} />
              Aceptar terminos
            </label>
            <textarea name="referencias" value={form.referencias} onChange={onChange} placeholder="Referencias (opcional)" rows="3" className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Certificados o curriculum</label>
              <input type="file" multiple onChange={(e) => setFiles(e.target.files)} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
            </div>
          </div>
        )}

        {error && <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
        {ok && <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{ok}</div>}

        <div className="mt-6 flex justify-between">
          <button type="button" onClick={back} disabled={fase === 1} className="rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-700 disabled:opacity-40">Volver</button>
          {fase < 5 ? (
            <button type="button" onClick={next} className="rounded-lg bg-[#1A9D87] px-4 py-2 text-sm font-semibold text-white">Continuar</button>
          ) : (
            <button type="button" onClick={submit} className="rounded-lg bg-[#1A9D87] px-4 py-2 text-sm font-semibold text-white">Enviar solicitud</button>
          )}
        </div>
      </div>
    </div>
  )
}

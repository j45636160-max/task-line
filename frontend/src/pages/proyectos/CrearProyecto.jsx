import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getAllStoredGroups, getCatalogoProyectos, saveCatalogoProyectos } from '../../utils/localStorageData'

export default function CrearProyecto() {
  const navigate = useNavigate()
  const grupos = useMemo(() => getAllStoredGroups(), [])

  const [form, setForm] = useState({
    titulo: '',
    problema: '',
    objetivos: '',
    alcance: '',
    criterios: '',
    grupoRef: '',
  })
  const [error, setError] = useState('')

  const onChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  const onGuardar = () => {
    if (!form.titulo.trim()) {
      setError('El titulo del proyecto es obligatorio.')
      return
    }

    const grupo = grupos.find((item) => item.ref === form.grupoRef) || null
    const proyecto = {
      id: String(Date.now()),
      titulo: form.titulo.trim(),
      problema: form.problema.trim(),
      objetivos: form.objetivos.trim(),
      alcance: form.alcance.trim(),
      criterios: form.criterios.trim(),
      grupoRef: grupo?.ref || '',
      grupoNombre: grupo?.nombre || '',
      grupoIntegrantes: grupo?.integrantes || [],
      estado: 'Activo',
      createdAt: new Date().toISOString(),
    }

    const catalogo = getCatalogoProyectos()
    saveCatalogoProyectos([proyecto, ...catalogo])
    navigate('/proyectos')
  }

  return (
    <div className="min-h-screen bg-[#F0F8F7] px-6 py-8">
      <div className="mx-auto w-full max-w-3xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <button
          type="button"
          onClick={() => navigate('/proyectos')}
          className="mb-6 text-sm font-medium text-slate-600"
        >
          ← Volver
        </button>

        <h1 className="text-xl font-semibold text-slate-800">Crear proyecto</h1>

        <div className="mt-5 space-y-4">
          <Field label="Titulo del proyecto">
            <input
              value={form.titulo}
              onChange={(e) => onChange('titulo', e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
            />
          </Field>

          <Field label="Problema a resolver">
            <textarea
              value={form.problema}
              onChange={(e) => onChange('problema', e.target.value)}
              rows="4"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
            />
          </Field>

          <Field label="Objetivos">
            <textarea
              value={form.objetivos}
              onChange={(e) => onChange('objetivos', e.target.value)}
              rows="4"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
            />
          </Field>

          <Field label="Alcance">
            <textarea
              value={form.alcance}
              onChange={(e) => onChange('alcance', e.target.value)}
              rows="3"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
            />
          </Field>

          <Field label="Criterios de evaluacion">
            <textarea
              value={form.criterios}
              onChange={(e) => onChange('criterios', e.target.value)}
              rows="3"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
            />
          </Field>

          <Field label="Grupo asignado">
            <select
              value={form.grupoRef}
              onChange={(e) => onChange('grupoRef', e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
            >
              <option value="">Selecciona un grupo</option>
              {grupos.map((group) => (
                <option key={group.ref} value={group.ref}>
                  {group.nombre} (Trabajo {group.trabajoId})
                </option>
              ))}
            </select>
          </Field>

          {error && <div className="text-xs text-red-500">{error}</div>}

          <button
            type="button"
            onClick={onGuardar}
            className="w-full rounded-lg bg-[#1C2B2A] px-4 py-2 text-sm font-semibold text-white"
          >
            Guardar proyecto
          </button>
        </div>
      </div>
    </div>
  )
}

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-slate-600">{label}</span>
      {children}
    </label>
  )
}



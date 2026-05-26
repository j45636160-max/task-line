import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { getAllStoredGroups, getCatalogoProyectos, saveCatalogoProyectos } from '../../utils/localStorageData'

export default function DetalleProyecto() {
  const navigate = useNavigate()
  const { id } = useParams()
  const grupos = useMemo(() => getAllStoredGroups(), [])

  const [proyecto, setProyecto] = useState(null)
  const [editando, setEditando] = useState(false)
  const [form, setForm] = useState({
    titulo: '',
    problema: '',
    objetivos: '',
    alcance: '',
    criterios: '',
    grupoRef: '',
    estado: 'Activo',
  })

  useEffect(() => {
    const item = getCatalogoProyectos().find((project) => String(project.id) === String(id)) || null
    setProyecto(item)
    if (item) {
      setForm({
        titulo: item.titulo || '',
        problema: item.problema || '',
        objetivos: item.objetivos || '',
        alcance: item.alcance || '',
        criterios: item.criterios || '',
        grupoRef: item.grupoRef || '',
        estado: item.estado || 'Activo',
      })
    }
  }, [id])

  const onChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  const onGuardar = () => {
    if (!proyecto) return

    const grupo = grupos.find((item) => item.ref === form.grupoRef) || null
    const actualizado = {
      ...proyecto,
      titulo: form.titulo.trim(),
      problema: form.problema.trim(),
      objetivos: form.objetivos.trim(),
      alcance: form.alcance.trim(),
      criterios: form.criterios.trim(),
      grupoRef: grupo?.ref || '',
      grupoNombre: grupo?.nombre || '',
      grupoIntegrantes: grupo?.integrantes || [],
      estado: form.estado || 'Activo',
      updatedAt: new Date().toISOString(),
    }

    const catalogo = getCatalogoProyectos()
    const next = catalogo.map((item) => (String(item.id) === String(proyecto.id) ? actualizado : item))
    saveCatalogoProyectos(next)
    setProyecto(actualizado)
    setEditando(false)
  }

  if (!proyecto) {
    return (
      <div className="min-h-screen bg-[#F0F8F7] px-6 py-8">
        <div className="mx-auto w-full max-w-3xl rounded-xl border border-slate-200 bg-white p-6">
          <button type="button" onClick={() => navigate('/proyectos')} className="text-sm font-medium text-slate-600">
            ← Volver al catalogo
          </button>
          <p className="mt-4 text-sm text-slate-500">Proyecto no encontrado.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#F0F8F7] px-6 py-8">
      <div className="mx-auto w-full max-w-3xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-5 flex items-center justify-between gap-3">
          <button type="button" onClick={() => navigate('/proyectos')} className="text-sm font-medium text-slate-600">
            ← Volver al catalogo
          </button>
          {!editando ? (
            <button type="button" onClick={() => setEditando(true)} className="rounded-lg bg-[#1C2B2A] px-4 py-2 text-sm font-medium text-white">
              Editar
            </button>
          ) : (
            <button type="button" onClick={onGuardar} className="rounded-lg bg-[#1C2B2A] px-4 py-2 text-sm font-medium text-white">
              Guardar cambios
            </button>
          )}
        </div>

        <div className="space-y-4">
          <Field label="Titulo del proyecto" value={editando ? (
            <input value={form.titulo} onChange={(e) => onChange('titulo', e.target.value)} className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm" />
          ) : (proyecto.titulo || '-')} />

          <Field label="Problema a resolver" value={editando ? (
            <textarea value={form.problema} onChange={(e) => onChange('problema', e.target.value)} rows="4" className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm" />
          ) : (proyecto.problema || '-')} />

          <Field label="Objetivos" value={editando ? (
            <textarea value={form.objetivos} onChange={(e) => onChange('objetivos', e.target.value)} rows="4" className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm" />
          ) : (proyecto.objetivos || '-')} />

          <Field label="Alcance" value={editando ? (
            <textarea value={form.alcance} onChange={(e) => onChange('alcance', e.target.value)} rows="3" className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm" />
          ) : (proyecto.alcance || '-')} />

          <Field label="Criterios de evaluacion" value={editando ? (
            <textarea value={form.criterios} onChange={(e) => onChange('criterios', e.target.value)} rows="3" className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm" />
          ) : (proyecto.criterios || '-')} />

          <Field label="Grupo asignado" value={editando ? (
            <select value={form.grupoRef} onChange={(e) => onChange('grupoRef', e.target.value)} className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
              <option value="">Selecciona un grupo</option>
              {grupos.map((group) => (
                <option key={group.ref} value={group.ref}>
                  {group.nombre} (Trabajo {group.trabajoId})
                </option>
              ))}
            </select>
          ) : (proyecto.grupoNombre || '-')} />

          <Field label="Estado" value={editando ? (
            <select value={form.estado} onChange={(e) => onChange('estado', e.target.value)} className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
              <option value="Activo">Activo</option>
              <option value="En revision">En revision</option>
              <option value="Cerrado">Cerrado</option>
            </select>
          ) : (proyecto.estado || 'Activo')} />
        </div>
      </div>
    </div>
  )
}

function Field({ label, value }) {
  return (
    <div>
      <div className="mb-1 text-xs font-medium text-slate-600">{label}</div>
      <div className="text-sm text-slate-700">{value}</div>
    </div>
  )
}



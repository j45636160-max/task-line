import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getCatalogoProyectos, getFasesKey, getGroupMembersFromProject, readJson, writeJson } from '../../utils/localStorageData'

const FASES = ['Análisis', 'Diseño', 'Implementación', 'Pruebas', 'Entrega']

const buildInitialRows = () => FASES.map((fase) => ({
  fase,
  fechaInicio: '',
  fechaFin: '',
  responsable: '',
}))

export default function PlanificacionFases() {
  const navigate = useNavigate()
  const [proyectos, setProyectos] = useState([])
  const [proyectoId, setProyectoId] = useState('')
  const [planRows, setPlanRows] = useState(buildInitialRows())
  const [savedRows, setSavedRows] = useState([])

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
    if (!proyectoId) {
      setPlanRows(buildInitialRows())
      setSavedRows([])
      return
    }

    const key = getFasesKey(proyectoId)
    const stored = readJson(key, [])
    if (Array.isArray(stored) && stored.length === FASES.length) {
      setPlanRows(stored)
      setSavedRows(stored)
      return
    }

    setPlanRows(buildInitialRows())
    setSavedRows([])
  }, [proyectoId])

  const updateRow = (index, field, value) => {
    setPlanRows((prev) => prev.map((row, rowIndex) => (
      rowIndex === index ? { ...row, [field]: value } : row
    )))
  }

  const missingRows = planRows.filter((row) => !row.fechaFin || !String(row.responsable || '').trim())
  const calendarRows = [...planRows]
    .filter((row) => row.fechaFin)
    .sort((a, b) => String(a.fechaFin).localeCompare(String(b.fechaFin), 'es'))

  const onGuardar = () => {
    if (!proyectoId) return
    if (missingRows.length > 0) return
    const key = getFasesKey(proyectoId)
    writeJson(key, planRows)
    setSavedRows(planRows)
  }

  return (
    <div className="min-h-screen bg-[#F0F8F7] px-6 py-8">
      <div className="mx-auto w-full max-w-6xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-5 flex items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold text-slate-800">Planificacion por fases</h1>
          <button type="button" onClick={() => navigate('/dashboard')} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-600">
            Ir al dashboard
          </button>
        </div>

        <label className="mb-4 block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Seleccionar proyecto</span>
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

        {proyectoId && (
          <>
            {missingRows.length > 0 && (
              <div className="mb-4 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                Debes definir responsable y fecha de entrega (fecha fin) en cada fase antes de guardar.
              </div>
            )}
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="min-w-full border-collapse text-sm">
                <thead className="bg-slate-50 text-slate-700">
                  <tr>
                    <th className="border-b border-slate-200 px-3 py-2 text-left">Fase</th>
                    <th className="border-b border-slate-200 px-3 py-2 text-left">Fecha inicio</th>
                    <th className="border-b border-slate-200 px-3 py-2 text-left">Fecha fin</th>
                    <th className="border-b border-slate-200 px-3 py-2 text-left">Responsable</th>
                  </tr>
                </thead>
                <tbody>
                  {planRows.map((row, index) => (
                    <tr key={row.fase} className="bg-white">
                      <td className="border-b border-slate-100 px-3 py-2 font-medium text-slate-700">{row.fase}</td>
                      <td className="border-b border-slate-100 px-3 py-2">
                        <input
                          type="date"
                          value={row.fechaInicio}
                          onChange={(e) => updateRow(index, 'fechaInicio', e.target.value)}
                          className="w-full rounded-md border border-slate-200 bg-slate-50 px-2 py-1"
                        />
                      </td>
                      <td className="border-b border-slate-100 px-3 py-2">
                        <input
                          type="date"
                          value={row.fechaFin}
                          onChange={(e) => updateRow(index, 'fechaFin', e.target.value)}
                          required
                          className={`w-full rounded-md border px-2 py-1 ${row.fechaFin ? 'border-slate-200 bg-slate-50' : 'border-amber-400 bg-amber-50'}`}
                        />
                      </td>
                      <td className="border-b border-slate-100 px-3 py-2">
                        <select
                          value={row.responsable}
                          onChange={(e) => updateRow(index, 'responsable', e.target.value)}
                          className={`w-full rounded-md border px-2 py-1 ${String(row.responsable || '').trim() ? 'border-slate-200 bg-slate-50' : 'border-amber-400 bg-amber-50'}`}
                        >
                          <option value="">Selecciona responsable</option>
                          {responsables.map((persona) => (
                            <option key={`${persona.id}-${persona.nombre}`} value={persona.nombre}>
                              {persona.nombre}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <button
              type="button"
              onClick={onGuardar}
              disabled={missingRows.length > 0}
              className="mt-4 rounded-lg bg-[#1C2B2A] px-4 py-2 text-sm font-semibold text-white"
            >
              Guardar planificacion
            </button>

            <div className="mt-6 rounded-xl border border-slate-200 p-4">
              <h2 className="mb-2 text-sm font-semibold text-slate-700">Calendario de entregas por fase</h2>
              {calendarRows.length === 0 && <p className="text-xs text-slate-500">Aun no hay fechas de entrega registradas.</p>}
              <div className="space-y-2">
                {calendarRows.map((row) => (
                  <div key={`calendar-${row.fase}`} className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">
                    {row.fase} - entrega: {row.fechaFin} - responsable: {row.responsable || 'Sin responsable'}
                  </div>
                ))}
              </div>
            </div>

            {savedRows.length > 0 && (
              <div className="mt-6">
                <h2 className="mb-3 text-sm font-semibold text-slate-700">Planificacion guardada</h2>
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="min-w-full border-collapse text-sm">
                    <thead className="bg-slate-50 text-slate-700">
                      <tr>
                        <th className="border-b border-slate-200 px-3 py-2 text-left">Fase</th>
                        <th className="border-b border-slate-200 px-3 py-2 text-left">Fecha inicio</th>
                        <th className="border-b border-slate-200 px-3 py-2 text-left">Fecha fin</th>
                        <th className="border-b border-slate-200 px-3 py-2 text-left">Responsable</th>
                      </tr>
                    </thead>
                    <tbody>
                      {savedRows.map((row) => (
                        <tr key={`saved-${row.fase}`} className="bg-white">
                          <td className="border-b border-slate-100 px-3 py-2 font-medium text-slate-700">{row.fase}</td>
                          <td className="border-b border-slate-100 px-3 py-2 text-slate-600">{row.fechaInicio || '-'}</td>
                          <td className="border-b border-slate-100 px-3 py-2 text-slate-600">{row.fechaFin || '-'}</td>
                          <td className="border-b border-slate-100 px-3 py-2 text-slate-600">{row.responsable || '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}


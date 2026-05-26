import { useMemo, useState } from 'react'
import { panel, ScopeSelectors, shell, useWorkspaceScope } from './projectWorkspace/shared'

const FIXED_PHASES = ['Analisis', 'Diseno', 'Implementacion', 'Pruebas', 'Entrega']

const mkDefaultPhases = () => FIXED_PHASES.map((name, idx) => ({
  id: `phase_${idx + 1}`,
  name,
  startDate: '',
  dueDate: '',
  responsible: '',
  delivered: false,
}))

export default function Planeacion() {
  const scope = useWorkspaceScope()
  const [saving, setSaving] = useState(false)
  const phases = useMemo(() => {
    const current = Array.isArray(scope.workspace?.phases) ? scope.workspace.phases : []
    if (current.length === FIXED_PHASES.length) return current
    return mkDefaultPhases().map((base, idx) => ({ ...base, ...(current[idx] || {}) }))
  }, [scope.workspace])

  const persistPhases = async (nextPhases) => {
    const current = scope.workspace && typeof scope.workspace === 'object' ? scope.workspace : {}
    setSaving(true)
    await scope.saveWorkspace({ ...current, phases: nextPhases })
    setSaving(false)
  }

  const updatePhase = async (phaseId, field, value) => {
    const next = phases.map((phase) => (phase.id === phaseId ? { ...phase, [field]: value } : phase))
    await persistPhases(next)
  }

  const calendarRows = [...phases]
    .filter((phase) => phase.dueDate)
    .sort((a, b) => String(a.dueDate).localeCompare(String(b.dueDate), 'es'))

  const missingDueDateRows = phases.filter((phase) => !phase.dueDate)
  const missingResponsibleRows = phases.filter((phase) => !String(phase.responsible || '').trim())
  const formIsComplete = missingDueDateRows.length === 0 && missingResponsibleRows.length === 0

  return (
    <div className={shell}>
      <div className={panel}>
        <h1 className="text-xl font-semibold text-slate-800 mb-4">Planificacion por fases</h1>
        <ScopeSelectors scope={scope} />
        {(scope.loading || saving) && <p className="text-xs text-slate-500 mb-3">Guardando...</p>}
        {scope.error && <p className="text-xs text-red-500 mb-3">{scope.error}</p>}
        {!formIsComplete && (
          <div className="mb-4 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            Debes completar cada fase con responsable y fecha de entrega para cumplir la planificacion por fases.
          </div>
        )}
        {formIsComplete && (
          <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
            Planificacion completa. Todas las fases tienen responsable y fecha de entrega.
          </div>
        )}

        <div className="space-y-3">
          {phases.map((phase, idx) => (
            <div key={phase.id} className="rounded-lg border border-slate-200 p-4 bg-slate-50">
              <div className="font-semibold text-slate-700 mb-3">{idx + 1}. {phase.name}</div>
              <div className="mb-2 text-[11px] text-slate-500">La fecha de entrega es obligatoria para el estudiante.</div>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
                <input
                  type="date"
                  value={phase.startDate || ''}
                  onChange={(e) => updatePhase(phase.id, 'startDate', e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  type="date"
                  value={phase.dueDate || ''}
                  onChange={(e) => updatePhase(phase.id, 'dueDate', e.target.value)}
                  required
                  className={`rounded-lg border px-3 py-2 text-sm ${phase.dueDate ? 'border-slate-300' : 'border-amber-400 bg-amber-50'}`}
                />
                <input
                  value={phase.responsible || ''}
                  onChange={(e) => updatePhase(phase.id, 'responsible', e.target.value)}
                  placeholder="Responsable"
                  className={`rounded-lg border px-3 py-2 text-sm ${String(phase.responsible || '').trim() ? 'border-slate-300' : 'border-amber-400 bg-amber-50'}`}
                />
                <button
                  type="button"
                  onClick={() => updatePhase(phase.id, 'delivered', !phase.delivered)}
                  className={`rounded-lg px-3 py-2 text-sm font-semibold ${phase.delivered ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-700'}`}
                >
                  {phase.delivered ? 'Entregada' : 'Pendiente'}
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-5 rounded-lg border border-slate-200 p-4">
          <h2 className="text-sm font-semibold text-slate-700 mb-2">Calendario de entregas</h2>
          {calendarRows.length === 0 && <p className="text-xs text-slate-500">Define fechas de entrega para visualizar el calendario.</p>}
          <div className="space-y-2">
            {calendarRows.map((phase) => (
              <div key={phase.id} className="rounded-md bg-slate-50 border border-slate-200 px-3 py-2 text-sm text-slate-700">
                {phase.name} - entrega: {phase.dueDate} - responsable: {phase.responsible || 'Sin responsable'}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

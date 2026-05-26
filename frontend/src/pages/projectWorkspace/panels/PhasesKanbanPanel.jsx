import { KANBAN_COLUMNS, PHASE_STATUS, PHASES, PRIORITY } from '../shared/constants'
import { box, btn, grid2, input } from '../shared/styles'

export default function PhasesKanbanPanel({ workspace, setWorkspace, canEdit, addTask, moveTask, onSave }) {
  return (
    <div style={{ display: 'grid', gap: 10 }}>
      {(workspace.phases || []).map((phase) => (
        <div key={phase.id} style={box()}>
          <b>{phase.name}</b>
          <div style={grid2()}>
            <input type="date" value={phase.startDate || ''} disabled={!canEdit} onChange={(e) => setWorkspace((prev) => ({ ...prev, phases: prev.phases.map((p) => p.id === phase.id ? { ...p, startDate: e.target.value } : p) }))} style={input()} />
            <input type="date" value={phase.endDate || ''} disabled={!canEdit} onChange={(e) => setWorkspace((prev) => ({ ...prev, phases: prev.phases.map((p) => p.id === phase.id ? { ...p, endDate: e.target.value } : p) }))} style={input()} />
            <input value={phase.responsible || ''} disabled={!canEdit} onChange={(e) => setWorkspace((prev) => ({ ...prev, phases: prev.phases.map((p) => p.id === phase.id ? { ...p, responsible: e.target.value } : p) }))} placeholder="Responsable" style={input()} />
            <select value={phase.status || 'Pendiente'} disabled={!canEdit} onChange={(e) => setWorkspace((prev) => ({ ...prev, phases: prev.phases.map((p) => p.id === phase.id ? { ...p, status: e.target.value } : p) }))} style={input()}>{PHASE_STATUS.map((s) => <option key={s} value={s}>{s}</option>)}</select>
          </div>
          <textarea value={phase.feedback || ''} disabled={!canEdit} onChange={(e) => setWorkspace((prev) => ({ ...prev, phases: prev.phases.map((p) => p.id === phase.id ? { ...p, feedback: e.target.value } : p) }))} placeholder="Retroalimentacion de fase" style={{ ...input(), minHeight: 68, marginTop: 6 }} />
        </div>
      ))}
      {canEdit && <button style={btn(true)} onClick={onSave}>Guardar fases</button>}

      <div style={box()}>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <b>Kanban de tareas</b>
          {canEdit && <button style={btn(true)} onClick={addTask}>+ Tarea</button>}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginTop: 8 }}>
          {KANBAN_COLUMNS.map((col) => (
            <div key={col} style={{ border: '1px solid #CBD5E1', borderRadius: 10, padding: 8, background: '#F8FAFC' }}>
              <div style={{ fontWeight: 700 }}>{col}</div>
              {(workspace.tasks || []).filter((t) => t.status === col).map((task) => (
                <div key={task.id} style={{ border: '1px solid #E2E8F0', borderRadius: 8, marginTop: 6, padding: 6, background: '#fff' }}>
                  <input value={task.name || ''} disabled={!canEdit} onChange={(e) => setWorkspace((prev) => ({ ...prev, tasks: prev.tasks.map((t) => t.id === task.id ? { ...t, name: e.target.value } : t) }))} style={input()} />
                  <select value={task.priority || 'Media'} disabled={!canEdit} onChange={(e) => setWorkspace((prev) => ({ ...prev, tasks: prev.tasks.map((t) => t.id === task.id ? { ...t, priority: e.target.value } : t) }))} style={{ ...input(), marginTop: 6 }}>{PRIORITY.map((p) => <option key={p} value={p}>{p}</option>)}</select>
                  <select value={task.phaseId || 'phase_1'} disabled={!canEdit} onChange={(e) => setWorkspace((prev) => ({ ...prev, tasks: prev.tasks.map((t) => t.id === task.id ? { ...t, phaseId: e.target.value } : t) }))} style={{ ...input(), marginTop: 6 }}>{(workspace.phases || PHASES).map((p, i) => <option key={p.id || p} value={p.id || `phase_${i + 1}`}>{p.name || p}</option>)}</select>
                  {canEdit && (
                    <div style={{ display: 'flex', gap: 5, marginTop: 6 }}>
                      {KANBAN_COLUMNS.filter((k) => k !== col).map((dest) => <button key={dest} style={btn()} onClick={() => moveTask(task.id, dest)}>{dest}</button>)}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

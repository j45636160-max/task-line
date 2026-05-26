import { box, btn, grid2, input } from '../shared/styles'

function Metric({ title, value }) {
  return (
    <div style={{ border: '1px solid #E2E8F0', borderRadius: 10, padding: 10, background: '#F8FAFC' }}>
      <div style={{ color: '#64748B', fontSize: 12 }}>{title}</div>
      <div style={{ color: '#0F766E', fontWeight: 700 }}>{value}</div>
    </div>
  )
}

export default function TrackingPanel({ workspace, setWorkspace, canEdit, uid, progress, onSave }) {
  return (
    <div style={{ display: 'grid', gap: 8 }}>
      <div style={box()}>
        <b>Asistencia</b>
        {canEdit && <button style={{ ...btn(true), marginTop: 8 }} onClick={() => setWorkspace((prev) => ({ ...prev, attendance: [...(prev.attendance || []), { id: uid('att'), estudiante: '', fecha: '', presente: true }] }))}>+ Registro</button>}
        {(workspace.attendance || []).map((a) => (
          <div key={a.id} style={{ ...grid2(), marginTop: 8 }}>
            <input value={a.estudiante || ''} disabled={!canEdit} onChange={(e) => setWorkspace((prev) => ({ ...prev, attendance: prev.attendance.map((x) => x.id === a.id ? { ...x, estudiante: e.target.value } : x) }))} style={input()} placeholder="Estudiante" />
            <input type="date" value={a.fecha || ''} disabled={!canEdit} onChange={(e) => setWorkspace((prev) => ({ ...prev, attendance: prev.attendance.map((x) => x.id === a.id ? { ...x, fecha: e.target.value } : x) }))} style={input()} />
          </div>
        ))}
      </div>
      <div style={box()}>
        <b>Calendario de hitos</b>
        {canEdit && <button style={{ ...btn(true), marginTop: 8 }} onClick={() => setWorkspace((prev) => ({ ...prev, milestones: [...(prev.milestones || []), { id: uid('hlt'), titulo: '', fecha: '', tipo: 'Entrega' }] }))}>+ Hito</button>}
        {(workspace.milestones || []).map((m) => (
          <div key={m.id} style={{ ...grid2(), marginTop: 8 }}>
            <input value={m.titulo || ''} disabled={!canEdit} onChange={(e) => setWorkspace((prev) => ({ ...prev, milestones: prev.milestones.map((x) => x.id === m.id ? { ...x, titulo: e.target.value } : x) }))} style={input()} placeholder="Titulo" />
            <input type="date" value={m.fecha || ''} disabled={!canEdit} onChange={(e) => setWorkspace((prev) => ({ ...prev, milestones: prev.milestones.map((x) => x.id === m.id ? { ...x, fecha: e.target.value } : x) }))} style={input()} />
          </div>
        ))}
      </div>
      <div style={{ ...box(), display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 8 }}>
        <Metric title="Avance tareas" value={`${progress.taskPct}%`} />
        <Metric title="Avance fases" value={`${progress.phasePct}%`} />
        <Metric title="Avance total" value={`${progress.final}%`} />
      </div>
      {canEdit && <button style={btn(true)} onClick={onSave}>Guardar seguimiento</button>}
    </div>
  )
}

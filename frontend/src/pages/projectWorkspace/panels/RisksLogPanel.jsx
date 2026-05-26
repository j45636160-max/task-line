import { box, btn, grid2, input } from '../shared/styles'

export default function RisksLogPanel({ workspace, setWorkspace, canEdit, uid, onSave }) {
  return (
    <div style={{ display: 'grid', gap: 8 }}>
      <div style={box()}>
        <b>Gestion de riesgos</b>
        {canEdit && <button style={{ ...btn(true), marginTop: 8 }} onClick={() => setWorkspace((prev) => ({ ...prev, risks: [...(prev.risks || []), { id: uid('risk'), riesgo: '', impacto: 'Medio', probabilidad: 'Media', mitigacion: '' }] }))}>+ Riesgo</button>}
        {(workspace.risks || []).map((r) => (
          <div key={r.id} style={{ ...grid2(), marginTop: 8 }}>
            <input value={r.riesgo || ''} disabled={!canEdit} onChange={(e) => setWorkspace((prev) => ({ ...prev, risks: prev.risks.map((x) => x.id === r.id ? { ...x, riesgo: e.target.value } : x) }))} style={input()} placeholder="Riesgo" />
            <input value={r.mitigacion || ''} disabled={!canEdit} onChange={(e) => setWorkspace((prev) => ({ ...prev, risks: prev.risks.map((x) => x.id === r.id ? { ...x, mitigacion: e.target.value } : x) }))} style={input()} placeholder="Mitigacion" />
          </div>
        ))}
      </div>
      <div style={box()}>
        <b>Bitacora tecnica</b>
        {canEdit && <button style={{ ...btn(true), marginTop: 8 }} onClick={() => setWorkspace((prev) => ({ ...prev, technicalLog: [...(prev.technicalLog || []), { id: uid('log'), decision: '', incidencia: '', solucion: '' }] }))}>+ Entrada</button>}
        {(workspace.technicalLog || []).map((log) => (
          <div key={log.id} style={{ ...grid2(), marginTop: 8 }}>
            <input value={log.decision || ''} disabled={!canEdit} onChange={(e) => setWorkspace((prev) => ({ ...prev, technicalLog: prev.technicalLog.map((x) => x.id === log.id ? { ...x, decision: e.target.value } : x) }))} style={input()} placeholder="Decision" />
            <input value={log.incidencia || ''} disabled={!canEdit} onChange={(e) => setWorkspace((prev) => ({ ...prev, technicalLog: prev.technicalLog.map((x) => x.id === log.id ? { ...x, incidencia: e.target.value } : x) }))} style={input()} placeholder="Incidencia" />
          </div>
        ))}
      </div>
      {canEdit && <button style={btn(true)} onClick={onSave}>Guardar riesgos y bitacora</button>}
    </div>
  )
}

import { PHASES } from '../shared/constants'
import { box, btn, grid2, input } from '../shared/styles'

export default function EvidencePanel({ workspace, setWorkspace, canEdit, canSubmit, actorName, uid, onSave }) {
  const deliverables = Array.isArray(workspace.deliverables) ? workspace.deliverables : []

  const addSubmission = (deliverableId) => {
    if (!canSubmit) return
    const changeNote = window.prompt('Describe que cambio en esta reentrega:')
    if (changeNote === null) return
    const fileUrl = window.prompt('Enlace del archivo entregado:')
    if (!fileUrl || !String(fileUrl).trim()) return
    setWorkspace((prev) => ({
      ...prev,
      deliverables: (prev.deliverables || []).map((item) => {
        if (item.id !== deliverableId) return item
        const currentSubmissions = Array.isArray(item.submissions) ? item.submissions : []
        const version = currentSubmissions.length + 1
        return {
          ...item,
          status: 'en_revision',
          submissions: [
            ...currentSubmissions,
            {
              id: uid('sub'),
              version,
              changeNote: String(changeNote || '').trim() || 'Sin detalle',
              fileUrl: String(fileUrl || '').trim(),
              submittedBy: actorName || 'Estudiante',
              submittedAt: new Date().toISOString(),
            },
          ],
        }
      }),
    }))
  }

  const returnDeliverable = (deliverableId) => {
    if (!canEdit) return
    const reason = window.prompt('Indica la razon de devolucion (obligatoria):')
    if (!reason || !String(reason).trim()) return
    setWorkspace((prev) => ({
      ...prev,
      deliverables: (prev.deliverables || []).map((item) => {
        if (item.id !== deliverableId) return item
        const feedbackHistory = Array.isArray(item.feedbackHistory) ? item.feedbackHistory : []
        return {
          ...item,
          status: 'devuelto',
          feedbackHistory: [
            {
              id: uid('ret'),
              reason: String(reason).trim(),
              by: actorName || 'Docente',
              at: new Date().toISOString(),
            },
            ...feedbackHistory,
          ],
        }
      }),
    }))
  }

  const approveDeliverable = (deliverableId) => {
    if (!canEdit) return
    setWorkspace((prev) => ({
      ...prev,
      deliverables: (prev.deliverables || []).map((item) => item.id === deliverableId ? { ...item, status: 'aprobado' } : item),
    }))
  }

  const toggleFeatured = (deliverableId) => {
    if (!canEdit) return
    setWorkspace((prev) => ({
      ...prev,
      deliverables: (prev.deliverables || []).map((item) => item.id === deliverableId ? { ...item, featured: !item.featured } : item),
      featuredProjects: (prev.deliverables || [])
        .map((item) => item.id === deliverableId ? { ...item, featured: !item.featured } : item)
        .filter((item) => item.featured)
        .map((item) => ({
          id: item.id,
          name: `Proyecto ${item.fase || ''}`.trim(),
          team: item.submissions?.[0]?.submittedBy || 'Sin grupo',
          tech: item.tipo || 'Entregable',
          createdAt: item.submissions?.[0]?.submittedAt || new Date().toISOString(),
        })),
    }))
  }

  return (
    <div style={{ display: 'grid', gap: 8 }}>
      <div style={box()}>
        <b>Entregables por fase y versionado</b>
        {canEdit && <button style={{ ...btn(true), marginTop: 8 }} onClick={() => setWorkspace((prev) => ({ ...prev, deliverables: [...(prev.deliverables || []), { id: uid('del'), fase: 'Analisis', tipo: 'PDF', url: '', version: 1, notes: '', status: 'pendiente', submissions: [], feedbackHistory: [] }] }))}>+ Entregable</button>}
        {deliverables.map((d) => (
          <div key={d.id} style={{ ...grid2(), marginTop: 8 }}>
            <select value={d.fase || 'Analisis'} disabled={!canEdit} onChange={(e) => setWorkspace((prev) => ({ ...prev, deliverables: prev.deliverables.map((x) => x.id === d.id ? { ...x, fase: e.target.value } : x) }))} style={input()}>{PHASES.map((p) => <option key={p} value={p}>{p}</option>)}</select>
            <select value={d.tipo || 'PDF'} disabled={!canEdit} onChange={(e) => setWorkspace((prev) => ({ ...prev, deliverables: prev.deliverables.map((x) => x.id === d.id ? { ...x, tipo: e.target.value } : x) }))} style={input()}>{['PDF', 'ZIP', 'GitHub'].map((t) => <option key={t} value={t}>{t}</option>)}</select>
            <input value={d.url || ''} disabled={!canEdit} onChange={(e) => setWorkspace((prev) => ({ ...prev, deliverables: prev.deliverables.map((x) => x.id === d.id ? { ...x, url: e.target.value } : x) }))} style={input()} placeholder="Enlace" />
            <input type="number" value={d.version || 1} disabled={!canEdit} onChange={(e) => setWorkspace((prev) => ({ ...prev, deliverables: prev.deliverables.map((x) => x.id === d.id ? { ...x, version: Number(e.target.value) || 1 } : x) }))} style={input()} />
            <textarea value={d.notes || ''} disabled={!canEdit} onChange={(e) => setWorkspace((prev) => ({ ...prev, deliverables: prev.deliverables.map((x) => x.id === d.id ? { ...x, notes: e.target.value } : x) }))} style={{ ...input(), gridColumn: '1 / -1', minHeight: 54 }} placeholder="Notas de cambio" />
            <div style={{ gridColumn: '1 / -1', display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {canSubmit && <button style={btn(true)} onClick={() => addSubmission(d.id)}>Entregar/Reentregar</button>}
              {canEdit && <button style={btn()} onClick={() => returnDeliverable(d.id)}>Devolver</button>}
              {canEdit && <button style={btn()} onClick={() => approveDeliverable(d.id)}>Aprobar</button>}
              {canEdit && <button style={btn()} onClick={() => toggleFeatured(d.id)}>{d.featured ? '★ Destacado' : '☆ Destacar en galeria'}</button>}
              <span style={{ alignSelf: 'center', fontSize: 12, color: '#475569' }}>Estado: {d.status || 'pendiente'}</span>
            </div>
            {Array.isArray(d.feedbackHistory) && d.feedbackHistory.length > 0 && (
              <div style={{ gridColumn: '1 / -1', border: '1px dashed #99f6e4', borderRadius: 10, padding: 8, background: '#ecfeff' }}>
                {d.feedbackHistory.slice(0, 3).map((item) => (
                  <details key={item.id} style={{ marginBottom: 6 }}>
                    <summary style={{ cursor: 'pointer', color: '#0f766e', fontWeight: 600 }}>Mensaje de devolucion ({new Date(item.at).toLocaleString()})</summary>
                    <div style={{ marginTop: 4, color: '#334155' }}>{item.reason}</div>
                  </details>
                ))}
              </div>
            )}
            {Array.isArray(d.submissions) && d.submissions.length > 0 && (
              <div style={{ gridColumn: '1 / -1', border: '1px solid #e2e8f0', borderRadius: 10, padding: 8 }}>
                <b style={{ fontSize: 12 }}>Versiones enviadas</b>
                {d.submissions.slice().reverse().map((s) => (
                  <div key={s.id} style={{ marginTop: 6, fontSize: 12, color: '#475569' }}>
                    v{s.version} - {s.submittedBy} - {new Date(s.submittedAt).toLocaleString()} - {s.changeNote}
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
      <div style={box()}>
        <b>Registro de evidencias</b>
        {canEdit && <button style={{ ...btn(true), marginTop: 8 }} onClick={() => setWorkspace((prev) => ({ ...prev, evidence: [...(prev.evidence || []), { id: uid('evd'), tipo: 'Foto', enlace: '', detalle: '' }] }))}>+ Evidencia</button>}
        {(workspace.evidence || []).map((e) => (
          <div key={e.id} style={{ ...grid2(), marginTop: 8 }}>
            <select value={e.tipo || 'Foto'} disabled={!canEdit} onChange={(v) => setWorkspace((prev) => ({ ...prev, evidence: prev.evidence.map((x) => x.id === e.id ? { ...x, tipo: v.target.value } : x) }))} style={input()}>{['Foto', 'Captura', 'Video'].map((t) => <option key={t} value={t}>{t}</option>)}</select>
            <input value={e.enlace || ''} disabled={!canEdit} onChange={(v) => setWorkspace((prev) => ({ ...prev, evidence: prev.evidence.map((x) => x.id === e.id ? { ...x, enlace: v.target.value } : x) }))} style={input()} placeholder="Enlace" />
            <textarea value={e.detalle || ''} disabled={!canEdit} onChange={(v) => setWorkspace((prev) => ({ ...prev, evidence: prev.evidence.map((x) => x.id === e.id ? { ...x, detalle: v.target.value } : x) }))} style={{ ...input(), gridColumn: '1 / -1', minHeight: 50 }} placeholder="Detalle" />
          </div>
        ))}
      </div>
      {(canEdit || canSubmit) && <button style={btn(true)} onClick={onSave}>Guardar evidencias</button>}
    </div>
  )
}

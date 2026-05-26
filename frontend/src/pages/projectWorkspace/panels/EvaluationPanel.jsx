import { LEVELS } from '../shared/constants'
import { box, btn, help, input } from '../shared/styles'

export default function EvaluationPanel({ workspace, setWorkspace, canEdit, uid, calculateRubric, onSave }) {
  return (
    <div style={box()}>
      <b>Rubrica configurable</b>
      <p style={help()}>Calculo automatico + ponderacion por criterio.</p>
      {canEdit && <button style={btn(true)} onClick={() => setWorkspace((prev) => ({ ...prev, rubric: { ...prev.rubric, criteria: [...(prev.rubric?.criteria || []), { id: uid('crit'), name: 'Criterio', weight: 20, levels: { Excelente: 20, Bueno: 16, Regular: 12, Insuficiente: 8 }, comment: '' }] } }))}>+ Criterio</button>}
      {(workspace.rubric?.criteria || []).map((c) => (
        <div key={c.id} style={{ marginTop: 8, border: '1px solid #CBD5E1', borderRadius: 8, padding: 8 }}>
          <input value={c.name || ''} disabled={!canEdit} onChange={(e) => setWorkspace((prev) => ({ ...prev, rubric: { ...prev.rubric, criteria: prev.rubric.criteria.map((x) => x.id === c.id ? { ...x, name: e.target.value } : x) } }))} style={input()} />
          <input type="number" value={c.weight || 0} disabled={!canEdit} onChange={(e) => setWorkspace((prev) => ({ ...prev, rubric: { ...prev.rubric, criteria: prev.rubric.criteria.map((x) => x.id === c.id ? { ...x, weight: Number(e.target.value) || 0 } : x) } }))} style={{ ...input(), marginTop: 6 }} placeholder="Ponderacion" />
          <select value={(workspace.rubric?.evaluation?.scores || {})[c.id] || 'Insuficiente'} onChange={(e) => setWorkspace((prev) => ({ ...prev, rubric: { ...prev.rubric, evaluation: { ...prev.rubric.evaluation, scores: { ...(prev.rubric?.evaluation?.scores || {}), [c.id]: e.target.value } } } }))} style={{ ...input(), marginTop: 6 }}>
            {LEVELS.map((level) => <option key={level} value={level}>{level}</option>)}
          </select>
          <textarea value={c.comment || ''} disabled={!canEdit} onChange={(e) => setWorkspace((prev) => ({ ...prev, rubric: { ...prev.rubric, criteria: prev.rubric.criteria.map((x) => x.id === c.id ? { ...x, comment: e.target.value } : x) } }))} style={{ ...input(), marginTop: 6, minHeight: 56 }} placeholder="Comentario" />
        </div>
      ))}
      <div style={{ marginTop: 10, fontWeight: 700, color: '#0F766E' }}>Nota final: {calculateRubric(workspace.rubric?.criteria || [], workspace.rubric?.evaluation?.scores || {})}</div>
      {canEdit && <button style={{ ...btn(true), marginTop: 8 }} onClick={onSave}>Guardar evaluacion</button>}
    </div>
  )
}

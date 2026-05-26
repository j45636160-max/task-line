import { box, btn, grid2, input } from '../shared/styles'

export default function ReportsClosePanel({ workspace, setWorkspace, canEdit, canClose, onSave, onCloseProject }) {
  return (
    <div style={{ display: 'grid', gap: 8 }}>
      <div style={box()}>
        <b>Repositorios y enlaces tecnicos</b>
        <div style={grid2()}>
          <input value={workspace.repositories?.repo || ''} disabled={!canEdit} onChange={(e) => setWorkspace((prev) => ({ ...prev, repositories: { ...(prev.repositories || {}), repo: e.target.value } }))} placeholder="Repositorio" style={input()} />
          <input value={workspace.repositories?.ramas || ''} disabled={!canEdit} onChange={(e) => setWorkspace((prev) => ({ ...prev, repositories: { ...(prev.repositories || {}), ramas: e.target.value } }))} placeholder="Ramas" style={input()} />
          <input value={workspace.repositories?.demo || ''} disabled={!canEdit} onChange={(e) => setWorkspace((prev) => ({ ...prev, repositories: { ...(prev.repositories || {}), demo: e.target.value } }))} placeholder="Demo" style={input()} />
          <input value={workspace.repositories?.enlaces || ''} disabled={!canEdit} onChange={(e) => setWorkspace((prev) => ({ ...prev, repositories: { ...(prev.repositories || {}), enlaces: e.target.value } }))} placeholder="Enlaces" style={input()} />
        </div>
      </div>
      <div style={box()}>
        <b>Permisos por rol</b>
        {(workspace.rolePermissions || []).map((p) => (
          <div key={p.role} style={{ display: 'grid', gridTemplateColumns: '1fr repeat(3, auto)', gap: 8, marginTop: 8, alignItems: 'center' }}>
            <span>{p.role}</span>
            <label><input type="checkbox" disabled={!canEdit} checked={Boolean(p.canEdit)} onChange={(e) => setWorkspace((prev) => ({ ...prev, rolePermissions: prev.rolePermissions.map((x) => x.role === p.role ? { ...x, canEdit: e.target.checked } : x) }))} /> Editar</label>
            <label><input type="checkbox" disabled={!canEdit} checked={Boolean(p.canApprove)} onChange={(e) => setWorkspace((prev) => ({ ...prev, rolePermissions: prev.rolePermissions.map((x) => x.role === p.role ? { ...x, canApprove: e.target.checked } : x) }))} /> Aprobar</label>
            <label><input type="checkbox" disabled={!canEdit} checked={Boolean(p.canClose)} onChange={(e) => setWorkspace((prev) => ({ ...prev, rolePermissions: prev.rolePermissions.map((x) => x.role === p.role ? { ...x, canClose: e.target.checked } : x) }))} /> Cerrar</label>
          </div>
        ))}
      </div>
      <div style={box()}>
        <b>Cierre y archivo del proyecto</b>
        <textarea value={workspace.closeout?.lessonsLearned || ''} disabled={!canClose} onChange={(e) => setWorkspace((prev) => ({ ...prev, closeout: { ...(prev.closeout || {}), lessonsLearned: e.target.value } }))} style={{ ...input(), minHeight: 70, marginTop: 8 }} placeholder="Lecciones aprendidas" />
        <div style={{ marginTop: 8, color: '#64748B' }}>Estado: {workspace.closeout?.closed ? `Cerrado (${workspace.closeout?.archivedAt || ''})` : 'Abierto'}</div>
        {canClose && !workspace.closeout?.closed && <button style={{ ...btn(true), marginTop: 8 }} onClick={onCloseProject}>Cerrar y archivar</button>}
      </div>
      {canEdit && <button style={btn(true)} onClick={onSave}>Guardar reportes y cierre</button>}
    </div>
  )
}

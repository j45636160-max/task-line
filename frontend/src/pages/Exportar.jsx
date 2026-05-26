import { useNavigate } from 'react-router-dom'
import { panel, ScopeSelectors, shell, useWorkspaceScope } from './projectWorkspace/shared'

const makePdfLikePrint = (title, bodyHtml) => {
  const w = window.open('', '_blank', 'width=900,height=700')
  if (!w) return
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"/><title>${title}</title><style>body{font-family:Arial;padding:24px;color:#0f172a}header{border-bottom:3px solid #0f766e;padding-bottom:8px;margin-bottom:16px}footer{position:fixed;bottom:10px;left:24px;right:24px;border-top:1px solid #cbd5e1;padding-top:8px;font-size:12px;color:#475569}table{width:100%;border-collapse:collapse}th,td{padding:8px;border-bottom:1px solid #e2e8f0;text-align:left}.brand{color:#0f766e;font-weight:700}</style></head><body><header><h2><span class="brand">TaskLine</span> - ${title}</h2><p>Empresa: TaskLine Campus</p></header>${bodyHtml}<footer>TaskLine Campus | Reporte final | ${new Date().toLocaleString()}</footer></body></html>`)
  w.document.close()
  w.focus()
  w.print()
}

export default function Exportar() {
  const navigate = useNavigate()
  const scope = useWorkspaceScope()

  const onExport = () => {
    const ws = scope.workspace || {}
    const phases = Array.isArray(ws.phases) ? ws.phases : []
    const tasks = Array.isArray(ws.tasks) ? ws.tasks : []
    const rubric = Array.isArray(ws.rubricaRows) ? ws.rubricaRows : []
    const devoluciones = Array.isArray(ws.feedbackHistory) ? ws.feedbackHistory : []
    const resultados = Array.isArray(ws.resultsSummary) ? ws.resultsSummary : []
    const historial = Array.isArray(ws.bitacoraEntries) ? ws.bitacoraEntries : []
    const html = `
      <h3>Portada</h3>
      <p>Proyecto: ${scope.assignments.find((a) => String(a.id) === String(scope.assignmentId))?.name || 'Sin nombre'}</p>
      <h3>Fases</h3>
      <table><thead><tr><th>Fase</th><th>Inicio</th><th>Entrega</th><th>Responsable</th><th>Estado</th></tr></thead><tbody>${phases.map((p) => `<tr><td>${p.name}</td><td>${p.startDate || ''}</td><td>${p.endDate || p.dueDate || ''}</td><td>${p.responsible || ''}</td><td>${p.delivered ? 'Entregada' : (p.status || 'Pendiente')}</td></tr>`).join('')}</tbody></table>
      <h3>Tareas</h3>
      <table><thead><tr><th>Tarea</th><th>Prioridad</th><th>Responsable</th></tr></thead><tbody>${tasks.map((t) => `<tr><td>${t.name || ''}</td><td>${t.priority || ''}</td><td>${t.responsible || ''}</td></tr>`).join('')}</tbody></table>
      <h3>Calificaciones / Rubrica</h3>
      <table><thead><tr><th>#</th><th>Requerimiento</th><th>Puntos</th><th>Estado</th></tr></thead><tbody>${rubric.map((r, i) => `<tr><td>${i + 1}</td><td>${r.requirement || ''}</td><td>${r.points || 0}</td><td>${r.mark === 'ok' ? 'Cumple' : r.mark === 'x' ? 'No cumple' : 'Sin marcar'}</td></tr>`).join('')}</tbody></table>
      <h3>Historial de devoluciones</h3>
      <table><thead><tr><th>Elemento</th><th>Razon</th><th>Fecha</th></tr></thead><tbody>${devoluciones.map((d) => `<tr><td>${d.target || ''}</td><td>${d.reason || ''}</td><td>${d.createdAt ? new Date(d.createdAt).toLocaleString() : ''}</td></tr>`).join('')}</tbody></table>
      <h3>Bitacora</h3>
      <table><thead><tr><th>Estudiante</th><th>Fase</th><th>Evidencia</th><th>Fecha</th></tr></thead><tbody>${historial.map((h) => `<tr><td>${h.student || ''}</td><td>${h.phase || ''}</td><td>${h.evidence || ''}</td><td>${h.at ? new Date(h.at).toLocaleString() : ''}</td></tr>`).join('')}</tbody></table>
      <h3>Resultados finales</h3>
      <table><thead><tr><th>Calificacion final</th><th>Total devoluciones</th><th>Total versiones</th></tr></thead><tbody>${resultados.map((r) => `<tr><td>${r.finalGrade || 0}</td><td>${r.devoluciones || 0}</td><td>${r.totalVersiones || 0}</td></tr>`).join('')}</tbody></table>
    `
    makePdfLikePrint('Informe final del proyecto', html)
  }

  return (
    <div className={shell}><div className={panel}><div className="mb-4 flex items-center gap-2"><button onClick={() => navigate(-1)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700">Volver</button><h1 className="text-xl font-semibold text-slate-800">Exportacion de informe final</h1></div>
      <ScopeSelectors scope={scope} />
      <button onClick={onExport} className="mt-2 rounded-lg bg-[#1D9E75] px-4 py-2 text-sm font-semibold text-white">Generar PDF</button>
    </div></div>
  )
}

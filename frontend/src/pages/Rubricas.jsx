import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { panel, ScopeSelectors, shell, useWorkspaceScope } from './projectWorkspace/shared'

const makePdfLikePrint = (title, bodyHtml) => {
  const w = window.open('', '_blank', 'width=900,height=700')
  if (!w) return
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"/><title>${title}</title><style>body{font-family:Arial;padding:24px;color:#0f172a}header{border-bottom:3px solid #0f766e;padding-bottom:8px;margin-bottom:16px}footer{position:fixed;bottom:10px;left:24px;right:24px;border-top:1px solid #cbd5e1;padding-top:8px;font-size:12px;color:#475569}table{width:100%;border-collapse:collapse}th,td{padding:8px;border-bottom:1px solid #e2e8f0;text-align:left}</style></head><body><header><h2>TaskLine - ${title}</h2></header>${bodyHtml}<footer>TaskLine | Reporte generado ${new Date().toLocaleString()}</footer></body></html>`)
  w.document.close()
  w.focus()
  w.print()
}

export default function Rubricas() {
  const navigate = useNavigate()
  const scope = useWorkspaceScope()
  const rows = Array.isArray(scope.workspace?.rubricaRows) ? scope.workspace.rubricaRows : []
  const [newReq, setNewReq] = useState('')
  const [newPts, setNewPts] = useState('10')

  const saveRows = async (nextRows) => {
    const current = scope.workspace && typeof scope.workspace === 'object' ? scope.workspace : {}
    await scope.saveWorkspace({ ...current, rubricaRows: nextRows })
  }

  const addRow = async () => {
    const req = String(newReq || '').trim()
    const pts = Number.parseInt(newPts, 10)
    if (!req || !Number.isInteger(pts) || pts <= 0) return
    await saveRows([
      ...rows,
      { id: `rub_${Date.now()}`, requirement: req, points: pts, mark: 'none', comment: '' },
    ])
    setNewReq('')
    setNewPts('10')
  }

  const markAsX = async (id) => {
    const next = rows.map((row) => (row.id === id ? { ...row, mark: 'x' } : row))
    await saveRows(next)
  }

  const markAsOk = async (id) => {
    const next = rows.map((row) => (row.id === id ? { ...row, mark: 'ok' } : row))
    await saveRows(next)
  }

  const setComment = async (id, comment) => {
    const next = rows.map((row) => (row.id === id ? { ...row, comment } : row))
    await saveRows(next)
  }

  const total = useMemo(() => rows.reduce((acc, row) => acc + (row.mark === 'ok' ? Number(row.points || 0) : 0), 0), [rows])

  const exportPdf = () => {
    const html = `
      <table>
        <thead><tr><th>#</th><th>Requerimiento</th><th>Puntos</th><th>Estado</th><th>Comentario</th></tr></thead>
        <tbody>${rows.map((row, idx) => `<tr><td>${idx + 1}</td><td>${row.requirement}</td><td>${row.points}</td><td>${row.mark === 'ok' ? 'Cotejo positivo' : row.mark === 'x' ? 'No cumple' : 'Sin marcar'}</td><td>${row.comment || ''}</td></tr>`).join('')}</tbody>
      </table>
      <p><b>Total acumulado:</b> ${total}</p>
    `
    makePdfLikePrint('Rubrica de proyecto', html)
  }

  return (
    <div className={shell}>
      <div className={panel}>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2"><button onClick={() => navigate(-1)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700">Volver</button><h1 className="text-xl font-semibold text-slate-800">Rubricas configurables</h1></div>
          <button onClick={exportPdf} className="rounded-lg bg-[#1D9E75] px-3 py-2 text-xs font-semibold text-white">Descargar PDF</button>
        </div>
        <ScopeSelectors scope={scope} />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-3">
          <input value={newReq} onChange={(e) => setNewReq(e.target.value)} placeholder="Requerimiento" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          <input type="number" min="1" value={newPts} onChange={(e) => setNewPts(e.target.value)} placeholder="Puntos" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          <button onClick={addRow} className="rounded-lg bg-[#0f766e] px-3 py-2 text-sm font-semibold text-white">Agregar rubrica</button>
        </div>

        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-slate-500"><th>#</th><th>Requerimiento</th><th>Puntos</th><th>Marcacion</th><th>Comentario</th></tr>
          </thead>
          <tbody>
            {rows.map((row, idx) => (
              <tr key={row.id} className="border-t border-slate-200">
                <td className="py-2">{idx + 1}</td>
                <td>{row.requirement}</td>
                <td>{row.points}</td>
                <td>
                  <button onClick={() => markAsX(row.id)} onDoubleClick={() => markAsOk(row.id)} className="rounded-md border border-slate-300 px-2 py-1 text-xs font-semibold">
                    {row.mark === 'ok' ? '✓' : row.mark === 'x' ? 'X' : '-'}
                  </button>
                </td>
                <td>
                  <input
                    value={row.comment || ''}
                    onChange={(e) => setComment(row.id, e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-2 py-1 text-xs"
                    placeholder="Comentario por criterio"
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-700">Total de puntos acumulados: {total}</div>
      </div>
    </div>
  )
}

import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { panel, ScopeSelectors, shell, useWorkspaceScope } from './projectWorkspace/shared'
import { useAuth } from '../context/AuthContext'

export default function Asistencia() {
  const navigate = useNavigate()
  const { usuario } = useAuth()
  const scope = useWorkspaceScope()
  const rows = Array.isArray(scope.workspace?.participationFlags) ? scope.workspace.participationFlags : []
  const [draft, setDraft] = useState({ group: '', student: '', task: '', noParticipation: false, reason: '' })
  const [leaderComments, setLeaderComments] = useState({})
  const isStudent = usuario?.rol === 'estudiante'

  const addRow = async () => {
    if (!String(draft.student || '').trim() || !String(draft.task || '').trim()) return
    const current = scope.workspace && typeof scope.workspace === 'object' ? scope.workspace : {}
    const next = [
      ...rows,
      {
        id: `part_${Date.now()}`,
        group: draft.group.trim() || 'Sin grupo',
        student: draft.student.trim(),
        task: draft.task.trim(),
        noParticipation: Boolean(draft.noParticipation),
        reason: String(draft.reason || '').trim(),
        createdAt: new Date().toISOString(),
      },
    ]
    await scope.saveWorkspace({ ...current, participationFlags: next })
    setDraft({ group: '', student: '', task: '', noParticipation: false, reason: '' })
  }

  const runLeaderFlow = async () => {
    if (!isStudent) return
    const allIn = window.confirm('Todos participaron en la tarea?')
    const namesRaw = window.prompt('Escribe los integrantes separados por coma:') || ''
    const members = namesRaw.split(',').map((item) => item.trim()).filter(Boolean)
    const noMembers = allIn ? [] : ((window.prompt('Quienes NO participaron? separados por coma:') || '')
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean))
    if (members.length === 0) return
    const comments = {}
    members.forEach((name) => {
      comments[name] = window.prompt(`Agregar comentario de rendimiento para ${name}:`) || ''
    })
    setLeaderComments(comments)

    const current = scope.workspace && typeof scope.workspace === 'object' ? scope.workspace : {}
    const participationFlags = [
      ...(Array.isArray(current.participationFlags) ? current.participationFlags : []),
      ...noMembers.map((name) => ({
        id: `part_${Date.now()}_${name}`,
        group: 'Grupo lider',
        student: name,
        task: 'Entrega de grupo',
        noParticipation: true,
        reason: 'Marcado por lider',
        createdAt: new Date().toISOString(),
      })),
    ]
    const peerPerformance = {
      ...(current.peerPerformance || {}),
      comments,
      updatedAt: new Date().toISOString(),
    }
    await scope.saveWorkspace({ ...current, participationFlags, peerPerformance })
  }

  return (
    <div className={shell}><div className={panel}><div className="mb-4 flex items-center gap-2"><button onClick={() => navigate(-1)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700">Volver</button><h1 className="text-xl font-semibold text-slate-800">Control de asistencia y participacion</h1></div>
      <ScopeSelectors scope={scope} />
      {isStudent && <button onClick={runLeaderFlow} className="mb-3 rounded-lg bg-[#1D9E75] px-3 py-2 text-xs font-semibold text-white">Entrega de grupo (lider)</button>}
      <div className="grid grid-cols-1 md:grid-cols-6 gap-2 mb-3">
        <input value={draft.group} onChange={(e) => setDraft((p) => ({ ...p, group: e.target.value }))} placeholder="Grupo" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <input value={draft.student} onChange={(e) => setDraft((p) => ({ ...p, student: e.target.value }))} placeholder="Estudiante" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <input value={draft.task} onChange={(e) => setDraft((p) => ({ ...p, task: e.target.value }))} placeholder="Tarea" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <label className="flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm"><input type="checkbox" checked={draft.noParticipation} onChange={(e) => setDraft((p) => ({ ...p, noParticipation: e.target.checked }))} />Sin participacion</label>
        <input value={draft.reason} onChange={(e) => setDraft((p) => ({ ...p, reason: e.target.value }))} placeholder="Razon" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <button onClick={addRow} className="rounded-lg bg-[#0f766e] px-3 py-2 text-sm font-semibold text-white">Guardar</button>
      </div>
      <table className="w-full text-sm"><thead><tr className="text-left text-slate-500"><th>Grupo</th><th>Estudiante</th><th>Tarea</th><th>Estado</th></tr></thead><tbody>{rows.map((r) => <tr key={r.id} className="border-t border-slate-200"><td className="py-2">{r.group}</td><td>{r.student}</td><td>{r.task}</td><td>{r.noParticipation ? <span className="rounded-full bg-red-100 px-2 py-1 text-xs font-semibold text-red-700">Sin participacion</span> : <span className="rounded-full bg-emerald-100 px-2 py-1 text-xs font-semibold text-emerald-700">Participacion</span>}</td></tr>)}</tbody></table>
      {Object.keys(leaderComments).length > 0 && <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">Comentarios del lider registrados y enviados al docente.</div>}
    </div></div>
  )
}

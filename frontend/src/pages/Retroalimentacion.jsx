import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { panel, ScopeSelectors, shell, useWorkspaceScope } from './projectWorkspace/shared'

export default function Retroalimentacion() {
  const location = useLocation()
  const navigate = useNavigate()
  const deliveryContext = useMemo(() => {
    const fromState = location.state && typeof location.state === 'object' ? location.state : {}
    let fromStorage = {}
    if (typeof window !== 'undefined') {
      try {
        fromStorage = JSON.parse(window.localStorage.getItem('sync_lab_delivery_context') || '{}') || {}
      } catch {
        fromStorage = {}
      }
    }
    return {
      classId: fromState.classId || '',
      assignmentId: fromState.assignmentId || fromStorage.trabajoId || '',
      studentId: fromState.studentId || fromStorage.studentId || '',
      fromDeliveryZone: Boolean(fromState.fromDeliveryZone),
      fromPath: fromState.fromPath || '',
    }
  }, [location.state])
  const scope = useWorkspaceScope({ classId: deliveryContext.classId, assignmentId: deliveryContext.assignmentId })
  const history = Array.isArray(scope.workspace?.feedbackHistory) ? scope.workspace.feedbackHistory : []
  const deliveries = Array.isArray(scope.workspace?.deliveries) ? scope.workspace.deliveries : []
  const [openId, setOpenId] = useState('')
  const [tab, setTab] = useState(location.state?.initialTab === 'versiones' ? 'versiones' : 'correcciones')

  const filteredHistory = useMemo(() => {
    if (!deliveryContext.studentId) return history
    return history.filter((item) => String(item?.studentId || item?.userId || '') === String(deliveryContext.studentId))
  }, [history, deliveryContext.studentId])

  const grouped = useMemo(() => {
    const out = {}
    filteredHistory.forEach((item) => {
      const key = item.student || 'Sin estudiante'
      if (!out[key]) out[key] = []
      out[key].push(item)
    })
    return out
  }, [filteredHistory])

  const autoRecords = useMemo(() => {
    return deliveries
      .filter((delivery) => !deliveryContext.studentId || String(delivery?.userId || '') === String(deliveryContext.studentId))
      .flatMap((delivery) => {
        const student = delivery?.studentName || `Estudiante ${delivery?.userId || ''}`.trim()
        const versions = Array.isArray(delivery?.versions) ? delivery.versions : []
        return versions.map((version, index) => ({
          id: `auto_${delivery?.userId || 'na'}_${index + 1}_${version?.createdAt || ''}`,
          student,
          deliverable: version?.label || 'Entregable',
          version: version?.version || index + 1,
          changes: version?.privateComment || 'Sin detalle de cambios.',
          createdAt: version?.createdAt || new Date().toISOString(),
        }))
      })
  }, [deliveries, deliveryContext.studentId])

  const groupedVersions = useMemo(() => {
    const out = {}
    autoRecords.forEach((item) => {
      const key = item.student || 'Sin estudiante'
      if (!out[key]) out[key] = []
      out[key].push(item)
    })
    return out
  }, [autoRecords])

  useEffect(() => {
    if (!openId && filteredHistory.length > 0) {
      setOpenId(filteredHistory[0].id || '')
    }
  }, [openId, filteredHistory])

  const goBack = () => {
    if (deliveryContext.fromDeliveryZone) {
      navigate(-1)
      return
    }
    if (deliveryContext.fromPath) {
      navigate(deliveryContext.fromPath)
      return
    }
    navigate('/teacher')
  }

  return (
    <div className={shell}>
      <div
        className={panel}
        style={{
          borderColor: '#9fded7',
          background: 'linear-gradient(145deg, #effbf8 0%, #ffffff 55%, #e7f8f4 100%)',
          boxShadow: '0 24px 55px -38px rgba(15,118,110,0.55)',
        }}
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button onClick={goBack} className="rounded-xl border px-3 py-2 text-xs font-semibold transition" style={{ borderColor: '#67c6b8', color: '#0f766e', background: 'rgba(255,255,255,0.7)' }}>Volver</button>
            <h1 className="text-xl font-semibold text-slate-800">Correcciones y control de versiones</h1>
          </div>
          <div className="rounded-xl border p-1" style={{ borderColor: '#a5dfd7', background: 'rgba(255,255,255,0.72)' }}>
            <button onClick={() => setTab('correcciones')} className="rounded-lg px-3 py-1.5 text-xs font-semibold transition" style={{ background: tab === 'correcciones' ? '#0f766e' : 'transparent', color: tab === 'correcciones' ? '#fff' : '#0f766e' }}>Correcciones</button>
            <button onClick={() => setTab('versiones')} className="rounded-lg px-3 py-1.5 text-xs font-semibold transition" style={{ background: tab === 'versiones' ? '#0f766e' : 'transparent', color: tab === 'versiones' ? '#fff' : '#0f766e' }}>Versiones</button>
          </div>
        </div>
        {!deliveryContext.fromDeliveryZone && <ScopeSelectors scope={scope} />}

        {tab === 'correcciones' && (
          <div className="space-y-4">
            {Object.entries(grouped).map(([student, items]) => (
              <div key={student} className="rounded-xl border p-3" style={{ borderColor: '#b8e7e1', background: 'linear-gradient(165deg, #dbf3ee 0%, #f9fefd 100%)' }}>
                <div className="font-semibold text-slate-700 mb-2">Historial - {student}</div>
                <div className="space-y-2">
                  {items.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setOpenId((prev) => prev === item.id ? '' : item.id)}
                      className={`w-full text-left rounded-2xl border px-3 py-2 transition-all ${openId === item.id ? 'border-[#0f766e] bg-[#e6f7f4] shadow-md' : 'border-slate-200 bg-white hover:border-[#5eead4]'}`}
                    >
                      <div className="text-sm font-semibold text-slate-700">{item.target}</div>
                      <div className="text-xs text-slate-500">{new Date(item.createdAt).toLocaleString()}</div>
                      {openId === item.id && <div className="mt-2 text-sm text-slate-700">{item.reason}</div>}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            {filteredHistory.length === 0 && <p className="text-xs text-slate-500">Sin devoluciones registradas.</p>}
          </div>
        )}

        {tab === 'versiones' && (
          <div className="space-y-3">
            {Object.entries(groupedVersions).map(([student, items]) => (
              <div key={student} className="rounded-xl border p-3" style={{ borderColor: '#b8e7e1', background: 'linear-gradient(165deg, #dbf3ee 0%, #f9fefd 100%)' }}>
                <div className="font-semibold text-slate-700 mb-2">{student}</div>
                <div className="space-y-2">
                  {items.map((item) => (
                    <div key={item.id} className="rounded-md border border-slate-200 bg-white p-2 text-sm transition hover:shadow-md">
                      <div className="font-semibold">v{item.version} - {item.deliverable}</div>
                      <div className="text-slate-600">{item.changes}</div>
                      <div className="text-xs text-slate-500 mt-1">{new Date(item.createdAt).toLocaleString()}</div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
            {autoRecords.length === 0 && <p className="text-xs text-slate-500">Sin versiones registradas.</p>}
          </div>
        )}
      </div>
    </div>
  )
}

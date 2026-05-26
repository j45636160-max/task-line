import { useEffect, useState } from 'react'
import { decideAdmissionRequest, getTeacherAdmissionRequests, sendTeacherApplicationDecisionEmail } from '../api/odoo'
import { useAuth } from '../context/AuthContext'
import { listTeacherApplications, updateTeacherApplicationStatus } from '../utils/teacherApplications'

const statusLabel = {
  pending_review: 'Pendiente de revision',
  rejected: 'Rechazada',
  accepted: 'Aprobada',
  choice_required: 'Candidato para varios talleres',
}

const statusTone = {
  pending_review: 'text-amber-700 bg-amber-50 border-amber-200',
  rejected: 'text-red-700 bg-red-50 border-red-200',
  accepted: 'text-emerald-700 bg-emerald-50 border-emerald-200',
  choice_required: 'text-indigo-700 bg-indigo-50 border-indigo-200',
}

const decisionLabel = {
  pending: 'Sin decision',
  accepted: 'Aceptado',
  rejected: 'Rechazado',
}

const decisionTone = {
  pending: 'text-slate-600',
  accepted: 'text-emerald-700',
  rejected: 'text-red-700',
}

const teacherStatusLabel = {
  pending_review: 'Pendiente de revision',
  accepted: 'Aceptado',
  rejected: 'Rechazado',
}

const teacherStatusTone = {
  pending_review: 'text-amber-700 bg-amber-50 border-amber-200',
  accepted: 'text-emerald-700 bg-emerald-50 border-emerald-200',
  rejected: 'text-red-700 bg-red-50 border-red-200',
}

export default function TeacherRequestsSection() {
  const { usuario } = useAuth()
  const [requests, setRequests] = useState([])
  const [teacherRequests, setTeacherRequests] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyKey, setBusyKey] = useState('')
  const [tab, setTab] = useState('estudiantes')
  const isDirector = String(usuario?.rol || '').toLowerCase() === 'director'

  const load = async () => {
    setLoading(true)
    try {
      const rows = await getTeacherAdmissionRequests({
        teacherName: usuario?.nombre || '',
        role: usuario?.rol || '',
      })
      setRequests(rows)
      if (isDirector) {
        setTeacherRequests(listTeacherApplications())
      }
      setError('')
    } catch (err) {
      setError(err?.message || 'No se pudieron cargar las solicitudes.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [usuario?.nombre, usuario?.rol, isDirector])

  const decide = async ({ admissionId, tallerId, decision }) => {
    const key = `${admissionId}:${tallerId}:${decision}`
    setBusyKey(key)
    try {
      const updated = await decideAdmissionRequest(admissionId, {
        taller_id: tallerId,
        decision,
        teacherName: usuario?.nombre || '',
        role: usuario?.rol || '',
      })
      setRequests((prev) => prev.map((item) => (item.id === admissionId ? updated : item)))
    } catch (err) {
      setError(err?.message || 'No se pudo registrar la decision.')
    } finally {
      setBusyKey('')
    }
  }

  const decideTeacher = async ({ requestId, decision }) => {
    const key = `teacher:${requestId}:${decision}`
    setBusyKey(key)
    try {
      const current = teacherRequests.find((item) => item.id === requestId)
      const updated = updateTeacherApplicationStatus(requestId, decision, usuario?.nombre || '')
      if (!updated) {
        setError('No se pudo actualizar la solicitud del maestro.')
        return
      }
      setTeacherRequests((prev) => prev.map((item) => (item.id === requestId ? updated : item)))
      if (current?.personal?.correo) {
        await sendTeacherApplicationDecisionEmail({
          email: current.personal.correo,
          applicantName: current?.personal?.nombre || '',
          decision,
          reviewerName: usuario?.nombre || 'Direccion',
        })
      }
      setError('')
    } catch (err) {
      setError(err?.message || 'No se pudo enviar el correo al postulante.')
    } finally {
      setBusyKey('')
    }
  }

  if (loading) {
    return <div className="px-8 pb-8 text-sm text-slate-500">Cargando solicitudes...</div>
  }

  return (
    <div className="px-8 pb-8">
      {isDirector && (
        <div className="mb-4 inline-flex rounded-xl border border-slate-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setTab('estudiantes')}
            className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${tab === 'estudiantes' ? 'bg-[#1A9D87] text-white' : 'text-slate-600'}`}
          >
            Estudiantes
          </button>
          <button
            type="button"
            onClick={() => setTab('maestros')}
            className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${tab === 'maestros' ? 'bg-[#1A9D87] text-white' : 'text-slate-600'}`}
          >
            Maestros
          </button>
        </div>
      )}

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {(tab === 'estudiantes' || !isDirector) && requests.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-sm text-slate-500">
          No tienes solicitudes asignadas por ahora.
        </div>
      )}

      {(tab === 'estudiantes' || !isDirector) && (
        <div className="space-y-4">
        {requests.map((request) => (
          <div key={request.id} className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm text-slate-500">Solicitud #{request.id}</p>
                <h3 className="text-base font-semibold text-slate-800">
                  {request.nombre} {request.apellido}
                </h3>
                <p className="text-sm text-slate-500">{request.email}</p>
              </div>
              <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${statusTone[request.status] || statusTone.pending_review}`}>
                {statusLabel[request.status] || request.status}
              </span>
            </div>

            <p className="mt-3 text-sm text-slate-600">{request.razones}</p>

            <div className="mt-4 space-y-3">
              {(request.choices || []).map((choice) => {
                const keyAccept = `${request.id}:${choice.taller_id}:accepted`
                const keyReject = `${request.id}:${choice.taller_id}:rejected`
                const isBusy = busyKey === keyAccept || busyKey === keyReject
                const isPending = choice.decision === 'pending'
                const showActions = choice.can_decide && isPending

                return (
                  <div key={`${request.id}-${choice.taller_id}`} className={`rounded-lg border border-slate-200 ${showActions ? 'p-3' : 'px-3 py-2.5'}`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-slate-800">{choice.taller_name}</p>
                        <p className="text-xs text-slate-500">Encargado: {choice.maestro_name || 'Sin asignar'}</p>
                      </div>
                      <span className={`text-xs font-semibold ${decisionTone[choice.decision] || decisionTone.pending}`}>
                        {decisionLabel[choice.decision] || choice.decision}
                      </span>
                    </div>

                    {showActions && (
                      <div className="mt-3 flex gap-2">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => decide({ admissionId: request.id, tallerId: choice.taller_id, decision: 'accepted' })}
                          className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 disabled:opacity-60"
                        >
                          {isBusy && busyKey === keyAccept ? 'Guardando...' : 'Aceptar'}
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => decide({ admissionId: request.id, tallerId: choice.taller_id, decision: 'rejected' })}
                          className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 disabled:opacity-60"
                        >
                          {isBusy && busyKey === keyReject ? 'Guardando...' : 'Rechazar'}
                        </button>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>

            {request.status === 'accepted' && (
              <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
                Codigo de clase: <strong>{request.class_code || 'Pendiente'}</strong> | Codigo de estudiante: <strong>{request.student_code || 'Pendiente'}</strong>
              </div>
            )}
          </div>
        ))}
        </div>
      )}

      {isDirector && tab === 'maestros' && (
        <div className="space-y-4">
          {teacherRequests.length === 0 && (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-sm text-slate-500">
              Aun no hay solicitudes de maestros.
            </div>
          )}

          {teacherRequests.map((item) => (
            <div key={`teacher-request-${item.id}`} className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm text-slate-500">Solicitud maestro #{item.id}</p>
                  <h3 className="text-base font-semibold text-slate-800">{item?.personal?.nombre || 'Sin nombre'}</h3>
                  <p className="text-sm text-slate-500">{item?.personal?.correo || 'Sin correo'}</p>
                </div>
                <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${teacherStatusTone[item?.status] || teacherStatusTone.pending_review}`}>
                  {teacherStatusLabel[item?.status] || teacherStatusLabel.pending_review}
                </span>
              </div>

              <div className="mt-3 grid gap-2 text-sm text-slate-600 md:grid-cols-2">
                <p><strong>Telefono:</strong> {item?.personal?.telefono || 'N/A'}</p>
                <p><strong>Ubicacion:</strong> {item?.personal?.ubicacion || 'N/A'}</p>
                <p><strong>Años:</strong> {item?.experiencia?.anos || 'N/A'}</p>
                <p><strong>Nivel:</strong> {item?.area?.nivel || 'N/A'}</p>
                <p className="md:col-span-2"><strong>Materias:</strong> {item?.area?.materias || 'N/A'}</p>
                <p className="md:col-span-2"><strong>Certificaciones:</strong> {item?.formacion?.certificaciones || 'N/A'}</p>
                <p className="md:col-span-2"><strong>Documentos:</strong> {(item?.documentos || []).join(', ') || 'Sin archivos'}</p>
                {item?.reviewed_at && (
                  <p className="md:col-span-2 text-xs text-slate-500">
                    Revisado por {item?.reviewed_by || 'Direccion'} el {new Date(item.reviewed_at).toLocaleString()}
                  </p>
                )}
              </div>

              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  disabled={busyKey === `teacher:${item.id}:accepted`}
                  onClick={() => decideTeacher({ requestId: item.id, decision: 'accepted' })}
                  className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 disabled:opacity-60"
                >
                  {busyKey === `teacher:${item.id}:accepted` ? 'Guardando...' : 'Aceptar'}
                </button>
                <button
                  type="button"
                  disabled={busyKey === `teacher:${item.id}:rejected`}
                  onClick={() => decideTeacher({ requestId: item.id, decision: 'rejected' })}
                  className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 disabled:opacity-60"
                >
                  {busyKey === `teacher:${item.id}:rejected` ? 'Guardando...' : 'Rechazar'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

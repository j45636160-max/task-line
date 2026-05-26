import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { panel, shell } from './projectWorkspace/shared'

export default function Galeria({ embedded = false }) {
  const navigate = useNavigate()
  const { usuario } = useAuth()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const sorted = useMemo(() => [...items].sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || ''))), [items])

  useEffect(() => {
    let ignore = false
    const load = async () => {
      setLoading(true)
      setError('')
      try {
        const headers = { 'x-sync-user': JSON.stringify(usuario || {}) }
        const res = await fetch('/api/gallery', { headers })
        const data = await res.json()
        if (!res.ok || !data?.ok) throw new Error(data?.message || 'No se pudo cargar la galeria.')
        if (!ignore) setItems(Array.isArray(data?.items) ? data.items : [])
      } catch (err) {
        if (!ignore) {
          setItems([])
          setError(err?.message || 'No se pudo cargar la galeria.')
        }
      } finally {
        if (!ignore) setLoading(false)
      }
    }
    load()
    return () => { ignore = true }
  }, [usuario])

  const Wrapper = ({ children }) => {
    if (embedded) return <div className="px-8 pb-8">{children}</div>
    return <div className={shell}><div className={panel}>{children}</div></div>
  }

  return (
    <Wrapper>
      {!embedded && <div className="mb-4 flex items-center gap-2"><button onClick={() => navigate(-1)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700">Volver</button><h1 className="text-xl font-semibold text-slate-800">Galeria de finalistas</h1></div>}
      {loading && <p className="text-xs text-slate-500 mb-3">Cargando galeria...</p>}
      {error && <p className="text-xs text-red-500 mb-3">{error}</p>}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">{sorted.map((p) => <div key={p.id} className="rounded-lg border border-slate-200 p-4"><div className="h-28 rounded bg-slate-100 mb-2" /><p className="font-semibold text-slate-700">{p.name}</p><p className="text-sm text-slate-600">{p.team || 'Sin grupo'}</p><p className="text-sm text-slate-500 mt-1">{p.tech || 'Sin ficha tecnica'}</p><div className="mt-2 rounded-md border border-slate-200 bg-slate-50 p-2 text-xs text-slate-600"><div><b>Taller:</b> {p.className || 'Sin taller'}</div><div><b>Docente:</b> {p.teacherName || 'Sin docente'}</div><div><b>Estado:</b> {p.reviewStatus || 'pending'}</div><div><b>Nota:</b> {p.grade ?? 'Sin nota'}</div></div><p className="text-xs text-slate-400 mt-2">{p.createdAt ? new Date(p.createdAt).toLocaleDateString() : ''}</p></div>)}</div>
      {sorted.length === 0 && <p className="text-xs text-slate-500">No hay proyectos destacados todavia.</p>}
    </Wrapper>
  )
}

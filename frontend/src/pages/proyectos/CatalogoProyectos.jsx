import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getCatalogoProyectos } from '../../utils/localStorageData'

export default function CatalogoProyectos() {
  const navigate = useNavigate()
  const [proyectos, setProyectos] = useState([])

  useEffect(() => {
    setProyectos(getCatalogoProyectos())
  }, [])

  return (
    <div className="min-h-screen bg-[#F0F8F7] px-6 py-8">
      <div className="mx-auto w-full max-w-6xl">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold text-slate-800">Catalogo de proyectos</h1>
            <p className="mt-1 text-sm text-slate-500">Gestiona proyectos y revisa su grupo asignado.</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-600"
            >
              Ir al dashboard
            </button>
            <button
              type="button"
              onClick={() => navigate('/proyectos/nuevo')}
              className="rounded-lg bg-[#1C2B2A] px-4 py-2 text-sm font-medium text-white"
            >
              Nuevo proyecto
            </button>
          </div>
        </div>

        {proyectos.length === 0 && (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-500">
            No hay proyectos registrados todavia.
          </div>
        )}

        {proyectos.length > 0 && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {proyectos.map((proyecto) => (
              <button
                key={proyecto.id}
                type="button"
                onClick={() => navigate(`/proyectos/${proyecto.id}`)}
                className="rounded-xl border border-slate-200 bg-white p-5 text-left shadow-sm transition-all hover:-translate-y-0.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-base font-semibold text-slate-800">{proyecto.titulo || 'Proyecto sin titulo'}</h2>
                  <span className="rounded-full bg-emerald-100 px-2 py-1 text-[11px] font-semibold text-emerald-700">
                    {proyecto.estado || 'Activo'}
                  </span>
                </div>
                <p className="mt-3 text-sm text-slate-500">
                  Grupo asignado: <span className="font-medium text-slate-700">{proyecto.grupoNombre || 'Sin grupo'}</span>
                </p>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}


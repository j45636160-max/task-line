import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

const baseItems = [
  { id: 'inicio', label: 'Inicio', Icon: IconHome },
  { id: 'clases', label: 'Clases', Icon: IconModules, docenteOnly: true },
  { id: 'solicitudes', label: 'Solicitudes', Icon: IconChecklist, docenteOnly: true },
  { id: 'task_match', label: 'Task Match', Icon: IconSpark, docenteOnly: true },
  { id: 'calendario', label: 'Calendario', Icon: IconCalendar },
  { id: 'comunidad', label: 'Comunidad', Icon: IconCommunity },
  { id: 'galeria', label: 'Galeria', Icon: IconAward },
  { id: 'perfil', label: 'Perfil', Icon: IconProfile },
  { id: 'reportes', label: 'Reportes', Icon: IconChecklist, directorOnly: true },
]

const groupedItems = [
  {
    section: 'PROYECTOS',
    items: [
      { id: 'cronograma', label: 'Cronograma', Icon: IconGantt },
    ],
  },
  {
    section: 'ADMIN',
    directorOnly: true,
    items: [
      { id: 'exportar', label: 'Exportar informe', path: '/exportar', Icon: IconFileExport },
      { id: 'historial', label: 'Historial academico', path: '/historial', Icon: IconHistory },
    ],
  },
]

const isInvalidAvatarEndpoint = (url) => /\/api\/auth\/avatar\/(?!\d+$)[^/]+$/i.test(String(url || '').trim())

export default function Sidebar({ activo, setActivo }) {
  const { usuario } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [collapsed, setCollapsed] = useState(false)
  const [avatarErrorFor, setAvatarErrorFor] = useState('')
  const rolLabel = usuario?.rol === 'docente' ? 'Docente' : usuario?.rol === 'director' ? 'Direccion' : 'Estudiante'
  const avatarUrl = isInvalidAvatarEndpoint(usuario?.fotoUrl) ? '' : (usuario?.fotoUrl || '')
  const isTeacher = usuario?.rol === 'docente' || usuario?.rol === 'director'
  const isStudent = usuario?.rol === 'estudiante'
  const isDirector = usuario?.rol === 'director'
  const visibleBaseItems = baseItems.filter((item) => {
    if (item.docenteOnly && !isTeacher) return false
    if (item.directorOnly && !isDirector) return false
    return true
  })
  const visibleGroups = groupedItems
    .filter((group) => {
      if (group.directorOnly && !isDirector) return false
      if (group.hideForStudent && isStudent) return false
      return true
    })
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => {
        if (item.docenteOnly && !isTeacher) return false
        if (item.directorOnly && !isDirector) return false
        return true
      }),
    }))
    .filter((group) => group.items.length > 0)

  const onSelectItem = (item) => {
    if (item.path) {
      navigate(item.path)
      return
    }
    setActivo?.(item.id)
  }

  return (
    <div
      className="sidebar-shell flex flex-col h-screen sticky top-0 transition-all duration-300"
      style={{
        width: collapsed ? 68 : 220,
        background: 'linear-gradient(180deg, #1C2B2A 0%, #1C2B2A 100%)',
        borderRight: '1px solid rgba(168,228,216,0.28)',
        minWidth: collapsed ? 68 : 220,
      }}
    >
      <div className="flex items-center justify-between px-4 py-5" style={{ borderBottom: '1px solid rgba(168,228,216,0.20)' }}>
        {!collapsed && (
          <div className="flex flex-col">
            <span className="text-lg font-bold tracking-tight">
              <span style={{ color: '#2BBFA4' }}>Task</span>
              <span style={{ color: '#E4F6F3' }}>Line</span>
            </span>
            <span className="text-[11px] uppercase tracking-[0.2em]" style={{ color: 'rgba(255,255,255,0.35)' }}>Campus</span>
          </div>
        )}
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="text-slate-400 hover:text-white transition-colors cursor-pointer bg-transparent border-0 ml-auto"
          style={{ fontSize: 18 }}
        >
          {collapsed ? '<' : '>'}
        </button>
      </div>

      <nav className="flex-1 px-2 py-4 flex flex-col gap-1">
        {visibleBaseItems.map((item) => {
          const routeActive = item.path ? location.pathname.startsWith(item.path) : false
          const isActive = routeActive || (!item.path && activo === item.id)

          return (
            <button
              key={item.id}
              onClick={() => onSelectItem(item)}
              className={`nav-item flex items-center gap-3 px-3 py-2.5 rounded-xl cursor-pointer border-0 transition-all duration-200 w-full text-left ${isActive ? 'is-active' : ''}`}
              style={{
                background: isActive ? 'rgba(43,191,164,0.22)' : 'transparent',
                color: isActive ? '#E4F6F3' : 'rgba(255,255,255,0.74)',
                borderLeft: isActive ? '2px solid #2BBFA4' : '2px solid transparent',
              }}
            >
              <span style={{ minWidth: 22, display: 'grid', placeItems: 'center' }}>
                <item.Icon active={isActive} />
              </span>
              {!collapsed && <span className="text-sm font-medium">{item.label}</span>}
            </button>
          )
        })}

        {visibleGroups.map((group) => (
          <div key={group.section} className="mt-3">
            {!collapsed && (
              <div
                className="px-3 pb-1 text-[10px] uppercase tracking-[0.16em]"
                style={{ color: 'rgba(255,255,255,0.45)' }}
              >
                {group.section}
              </div>
            )}
            <div className="flex flex-col gap-1">
              {group.items.map((item) => {
                const routeActive = item.path ? location.pathname.startsWith(item.path) : false
                const isActive = routeActive || (!item.path && activo === item.id)

                return (
                  <button
                    key={item.id}
                    onClick={() => onSelectItem(item)}
                    className={`nav-item flex items-center gap-3 px-3 py-2.5 rounded-xl cursor-pointer border-0 transition-all duration-200 w-full text-left ${isActive ? 'is-active' : ''}`}
                    style={{
                      background: isActive ? 'rgba(43,191,164,0.22)' : 'transparent',
                      color: isActive ? '#E4F6F3' : 'rgba(255,255,255,0.74)',
                      borderLeft: isActive ? '2px solid #2BBFA4' : '2px solid transparent',
                    }}
                  >
                    <span style={{ minWidth: 22, display: 'grid', placeItems: 'center' }}>
                      <item.Icon active={isActive} />
                    </span>
                    {!collapsed && <span className="text-sm font-medium">{item.label}</span>}
                  </button>
                )
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="px-3 py-4" style={{ borderTop: '1px solid rgba(168,228,216,0.20)' }}>
        {!collapsed && (
          <div className="px-2">
            <div className="flex items-center gap-3">
              <div
                className="rounded-full overflow-hidden flex items-center justify-center"
                style={{
                  width: 42,
                  height: 42,
                  background: 'rgba(255,255,255,0.14)',
                  border: '1px solid rgba(255,255,255,0.25)',
                }}
              >
                {avatarUrl && avatarErrorFor !== avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt="Foto de perfil"
                    className="w-full h-full object-cover"
                    onError={() => setAvatarErrorFor(avatarUrl)}
                  />
                ) : (
                  <span className="text-xs font-semibold text-white/80">
                    {(usuario?.nombre || 'U').trim().charAt(0).toUpperCase()}
                  </span>
                )}
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-white truncate">{usuario?.nombre}</div>
                <div className="text-xs mt-0.5 truncate" style={{ color: 'rgba(255,255,255,0.35)' }}>{usuario?.email}</div>
                <div className="mt-2 inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold role-badge">
                  {rolLabel}
                </div>
                {usuario?.codigoUnico && (
                  <div className="text-xs font-mono mt-1" style={{ color: '#F5DFA0', opacity: 0.85 }}>{usuario.codigoUnico}</div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function IconHome({ active }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
      <path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4v-5H9v5H5a1 1 0 0 1-1-1v-9.5Z" stroke={active ? '#2BBFA4' : 'rgba(255,255,255,0.6)'} strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  )
}

function IconCalendar({ active }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
      <rect x="4" y="5" width="16" height="15" rx="2" stroke={active ? '#2BBFA4' : 'rgba(255,255,255,0.6)'} strokeWidth="1.6" />
      <path d="M8 3v4M16 3v4" stroke={active ? '#2BBFA4' : 'rgba(255,255,255,0.6)'} strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}

function IconCommunity({ active }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
      <path d="M7 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" stroke={active ? '#2BBFA4' : 'rgba(255,255,255,0.6)'} strokeWidth="1.6" />
      <path d="M17 13a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z" stroke={active ? '#2BBFA4' : 'rgba(255,255,255,0.6)'} strokeWidth="1.6" />
      <path d="M3.5 19a4.5 4.5 0 0 1 9 0" stroke={active ? '#2BBFA4' : 'rgba(255,255,255,0.6)'} strokeWidth="1.6" strokeLinecap="round" />
      <path d="M14 19a3.5 3.5 0 0 1 7 0" stroke={active ? '#2BBFA4' : 'rgba(255,255,255,0.6)'} strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}

function IconProfile({ active }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="8" r="3.5" stroke={active ? '#2BBFA4' : 'rgba(255,255,255,0.6)'} strokeWidth="1.6" />
      <path d="M4 20a8 8 0 0 1 16 0" stroke={active ? '#2BBFA4' : 'rgba(255,255,255,0.6)'} strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}

function IconChecklist({ active }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
      <rect x="4" y="4" width="16" height="16" rx="2.5" stroke={active ? '#2BBFA4' : 'rgba(255,255,255,0.6)'} strokeWidth="1.6" />
      <path d="m8 9 1.6 1.6L12 8.2M8 14h8M8 17h8" stroke={active ? '#2BBFA4' : 'rgba(255,255,255,0.6)'} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function IconModules({ active }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
      <rect x="3.5" y="5" width="7.5" height="6.5" rx="1.4" stroke={active ? '#2BBFA4' : 'rgba(255,255,255,0.6)'} strokeWidth="1.5" />
      <rect x="13" y="5" width="7.5" height="6.5" rx="1.4" stroke={active ? '#2BBFA4' : 'rgba(255,255,255,0.6)'} strokeWidth="1.5" />
      <rect x="3.5" y="13" width="7.5" height="6.5" rx="1.4" stroke={active ? '#2BBFA4' : 'rgba(255,255,255,0.6)'} strokeWidth="1.5" />
      <rect x="13" y="13" width="7.5" height="6.5" rx="1.4" stroke={active ? '#2BBFA4' : 'rgba(255,255,255,0.6)'} strokeWidth="1.5" />
    </svg>
  )
}

function IconSpark({ active }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
      <path d="M12 3.5 14.1 9l5.4 2.1-5.4 2.1L12 18.5l-2.1-5.3L4.5 11 9.9 9 12 3.5Z" stroke={active ? '#2BBFA4' : 'rgba(255,255,255,0.6)'} strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M18.5 4.5 19.2 6l1.6.7-1.6.7-.7 1.6-.7-1.6-1.6-.7 1.6-.7.7-1.5Z" fill={active ? '#2BBFA4' : 'rgba(255,255,255,0.6)'} />
    </svg>
  )
}

function IconGantt({ active }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
      <path d="M4 19h16M6 8h8M10 12h7M7 16h6" stroke={active ? '#2BBFA4' : 'rgba(255,255,255,0.6)'} strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}

function IconAward({ active }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="9" r="4" stroke={active ? '#2BBFA4' : 'rgba(255,255,255,0.6)'} strokeWidth="1.6" />
      <path d="M10 13.5 8 20l4-2 4 2-2-6.5" stroke={active ? '#2BBFA4' : 'rgba(255,255,255,0.6)'} strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  )
}

function IconFileExport({ active }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z" stroke={active ? '#2BBFA4' : 'rgba(255,255,255,0.6)'} strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M14 3v5h5M12 17v-6m0 0-2 2m2-2 2 2" stroke={active ? '#2BBFA4' : 'rgba(255,255,255,0.6)'} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function IconHistory({ active }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
      <path d="M4 12a8 8 0 1 0 2.3-5.7M4 4v4h4M12 8v5l3 2" stroke={active ? '#2BBFA4' : 'rgba(255,255,255,0.6)'} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
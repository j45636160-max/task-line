import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export default function Register() {
  const { register } = useAuth()
  const navigate = useNavigate()

  const [fase, setFase] = useState(1)
  const [form, setForm] = useState({
    nombreCompleto: '', codigo: '', fechaNacimiento: '', rol: '',
    email: '', password: '', confirmPassword: ''
  })
  const [carruselIndex, setCarruselIndex] = useState(0)
  const [fade, setFade] = useState(true)
  const [animDir, setAnimDir] = useState('forward')
  const [animating, setAnimating] = useState(false)
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [cargando, setCargando] = useState(false)

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value })
    setFieldErrors((prev) => ({ ...prev, [e.target.name]: '' }))
  }

  const formatFecha = (fecha) => {
    if (!fecha) return '-- / -- / ----'
    const [y, m, d] = fecha.split('-')
    return `${d} / ${m} / ${y}`
  }

  const cambiarFase = (nuevaFase) => {
    if (animating) return
    setAnimDir(nuevaFase > fase ? 'forward' : 'backward')
    setAnimating(true)
    setTimeout(() => {
      setFase(nuevaFase)
      setAnimating(false)
    }, 320)
  }

  const validatePhase1 = () => {
    const errors = {}
    if (!form.nombreCompleto.trim()) errors.nombreCompleto = 'Nombre obligatorio'
    if (!form.rol) errors.rol = 'Selecciona un rol'
    if ((form.rol === 'estudiante' || form.rol === 'docente') && !form.codigo.trim()) {
      errors.codigo = 'Codigo obligatorio para este rol'
    }
    setFieldErrors((prev) => ({ ...prev, ...errors }))
    return Object.keys(errors).length === 0
  }

  const validatePhase2 = () => {
    const errors = {}
    if (!form.email.trim()) errors.email = 'Correo obligatorio'
    else if (!EMAIL_RE.test(form.email.trim())) errors.email = 'Correo invalido'
    if (!form.password) errors.password = 'Contrasena obligatoria'
    else if (form.password.length < 6) errors.password = 'Minimo 6 caracteres'
    if (!form.confirmPassword) errors.confirmPassword = 'Confirma la contrasena'
    else if (form.password !== form.confirmPassword) errors.confirmPassword = 'Las contrasenas no coinciden'
    setFieldErrors((prev) => ({ ...prev, ...errors }))
    return Object.keys(errors).length === 0
  }

  const handleRegister = async () => {
    setError('')
    if (!validatePhase1()) {
      cambiarFase(1)
      return
    }
    if (!validatePhase2()) {
      cambiarFase(2)
      return
    }
    setCargando(true)
    try {
      await register({
        nombreCompleto: form.nombreCompleto,
        email: form.email.trim(),
        password: form.password,
        rol: form.rol,
        codigoAsignado: form.codigo,
        fechaNacimiento: form.fechaNacimiento,
        codigoUnico: null
      })
      navigate('/login')
    } catch (err) {
      setError(err.message || 'Error al crear la cuenta')
    } finally {
      setCargando(false)
    }
  }

  const frases = [
    { titulo: 'Gestiona tus proyectos con claridad y orden', subtitulo: 'La plataforma disenada para escuelas tecnicas que quieren llevar sus proyectos al siguiente nivel con herramientas modernas.', icono: '📊', tag: 'Gestion' },
    { titulo: 'Colabora con tu equipo en tiempo real', subtitulo: 'Asigna tareas, define roles y manten a todos sincronizados desde un solo lugar, sin importar donde esten.', icono: '🤝', tag: 'Colaboracion' },
    { titulo: 'Seguimiento visual de cada etapa', subtitulo: 'Visualiza el avance de tus proyectos con tableros intuitivos y reportes automaticos que hablan por si solos.', icono: '?', tag: 'Seguimiento' },
    { titulo: 'Disenado para el aprendizaje tecnico', subtitulo: 'Una herramienta que entiende como trabajan los estudiantes y docentes de hoy, adaptada a tu institucion.', icono: '🎓', tag: 'Educacion' },
  ]

  useEffect(() => {
    const interval = setInterval(() => {
      setFade(false)
      setTimeout(() => { setCarruselIndex(i => (i + 1) % frases.length); setFade(true) }, 400)
    }, 4500)
    return () => clearInterval(interval)
  }, [])

  const goTo = (i) => { setFade(false); setTimeout(() => { setCarruselIndex(i); setFade(true) }, 400) }

  const btnPrimaryHover = '#1A9D87'
  const btnPrimaryBase = '#1A9D87'

  const inputClass = 'w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-800 placeholder-slate-300 focus:outline-none focus:border-[#1A9D87] focus:bg-white transition-colors'

  return (
    <div className="min-h-screen flex" style={{ background: 'linear-gradient(145deg, #F0F8F7 0%, #E4F6F3 100%)' }}>
      <div className="w-full flex" style={{ minHeight: '100vh' }}>

        {/* PANEL IZQUIERDO */}
        <div className="hidden md:flex w-1/2 flex-col relative overflow-hidden"
          style={{ background: 'linear-gradient(145deg, #1C2B2A 0%, #1C2B2A 42%, #1A9D87 100%)', padding: '28px' }}>

          <div className="absolute inset-0 pointer-events-none overflow-hidden">
            <div className="absolute inset-0" style={{ backgroundImage: 'radial-gradient(circle, rgba(212,160,23,0.13) 1px, transparent 1px)', backgroundSize: '28px 28px' }} />
            <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse at center, rgba(8,22,15,0.7) 0%, transparent 75%)' }} />
            <svg className="absolute inset-0 w-full h-full" style={{ opacity: 0.06 }}>
              <defs>
                <pattern id="diag" patternUnits="userSpaceOnUse" width="60" height="60" patternTransform="rotate(35)">
                  <line x1="0" y1="0" x2="0" y2="60" stroke="#C8930A" strokeWidth="0.8" />
                </pattern>
              </defs>
              <rect width="100%" height="100%" fill="url(#diag)" />
            </svg>
            <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse at center, rgba(8,22,15,0.76) 20%, transparent 72%)' }} />
            {[340, 260, 180, 100].map((size, i) => (
              <div key={i} className="absolute rounded-full" style={{ width: size, height: size, top: -size / 2.5, right: -size / 2.5, border: `1px solid rgba(212,160,23,${0.06 + i * 0.02})`, animation: `pulse ${5 + i}s ease-in-out ${i * 0.8}s infinite` }} />
            ))}
            {[280, 200, 120].map((size, i) => (
              <div key={i} className="absolute rounded-full" style={{ width: size, height: size, bottom: -size / 3, left: -size / 3, border: `1px solid rgba(212,160,23,${0.05 + i * 0.02})`, animation: `pulse ${6 + i}s ease-in-out ${i * 1.2 + 1}s infinite` }} />
            ))}
            <div className="absolute" style={{ width: 320, height: 320, top: '50%', left: '50%', transform: 'translate(-50%, -50%)', background: 'radial-gradient(circle, rgba(68,138,102,0.26) 0%, transparent 70%)', borderRadius: '50%' }} />
          </div>

          {/* Logo */}
          <div className="relative z-10 flex items-center justify-between mb-5">
            <div className="text-xl font-bold tracking-tight">
              <span style={{ color: '#2BBFA4' }}>Task</span>
              <span style={{ color: '#123B35' }}>Line</span>
            </div>
            <div className="text-xs px-2.5 py-1 rounded-full"
              style={{ background: 'rgba(212,160,23,0.1)', border: '1px solid rgba(212,160,23,0.2)', color: 'rgba(212,160,23,0.8)' }}>
              v2.0
            </div>
          </div>

          {/* Carrusel */}
          <div className="relative z-10 flex-1 flex flex-col rounded-2xl overflow-hidden"
            style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(212,160,23,0.16)', padding: '28px' }}>
            <div className="absolute top-0 left-0 rounded-tl-2xl pointer-events-none" style={{ width: 200, height: 200, background: 'radial-gradient(circle at top left, rgba(212,160,23,0.08), transparent 65%)' }} />
            <div className="absolute bottom-0 right-0 rounded-br-2xl pointer-events-none" style={{ width: 160, height: 160, background: 'radial-gradient(circle at bottom right, rgba(212,160,23,0.1), transparent 65%)' }} />

            <div className="mb-6" style={{ transition: 'opacity 0.4s ease', opacity: fade ? 1 : 0 }}>
              <span className="text-xs font-medium px-3 py-1 rounded-full"
                style={{ background: 'rgba(212,160,23,0.1)', border: '1px solid rgba(212,160,23,0.2)', color: '#C8930A', letterSpacing: '0.05em' }}>
                {frases[carruselIndex].tag}
              </span>
            </div>

            <div className="flex-1 flex flex-col justify-center" style={{ transition: 'opacity 0.4s ease', opacity: fade ? 1 : 0 }}>
              <div className="mb-7 flex items-center gap-4">
                <div className="flex items-center justify-center rounded-2xl flex-shrink-0"
                  style={{ width: 60, height: 60, background: 'rgba(212,160,23,0.08)', border: '1px solid rgba(212,160,23,0.2)' }}>
                  <span style={{ color: '#C8930A', fontSize: 28 }}>{frases[carruselIndex].icono}</span>
                </div>
                <div style={{ height: '1px', flex: 1, background: 'linear-gradient(to right, rgba(212,160,23,0.25), transparent)' }} />
              </div>
              <h2 className="font-bold text-white leading-snug mb-4" style={{ fontSize: '1.5rem', lineHeight: '1.4' }}>
                {frases[carruselIndex].titulo}
              </h2>
              <p style={{ color: 'rgba(255,255,255,0.74)', fontSize: '0.95rem', lineHeight: '1.85' }}>
                {frases[carruselIndex].subtitulo}
              </p>
            </div>

            <div className="flex items-center justify-between mt-8">
              <div className="flex gap-2">
                {frases.map((_, i) => (
                  <button key={i} onClick={() => goTo(i)} className="rounded-full border-0 cursor-pointer transition-all duration-300"
                    style={{ width: i === carruselIndex ? 28 : 7, height: 7, background: i === carruselIndex ? '#C8930A' : 'rgba(212,160,23,0.2)', padding: 0 }} />
                ))}
              </div>
              <span style={{ color: 'rgba(255,255,255,0.2)', fontSize: '0.75rem' }}>
                {String(carruselIndex + 1).padStart(2, '0')} / {String(frases.length).padStart(2, '0')}
              </span>
            </div>
          </div>

          {/* Footer */}
          <div className="relative z-10 flex items-center justify-between mt-5">
            <span style={{ color: 'rgba(255,255,255,0.2)', fontSize: '0.7rem', letterSpacing: '0.08em' }}>(c) 2026 TaskLine</span>
            <div className="flex gap-4">
              {['Privacidad', 'Terminos'].map(t => (
                <span key={t} style={{ color: 'rgba(255,255,255,0.2)', fontSize: '0.7rem', cursor: 'pointer', letterSpacing: '0.04em' }}>{t}</span>
              ))}
            </div>
          </div>
        </div>

        {/* PANEL DERECHO */}
        <div className="flex-1 bg-white flex flex-col px-10 py-8 overflow-y-auto min-h-screen">

          <div className="mb-5">
            {fase === 1 && <><h2 className="font-bold text-slate-800 mb-1" style={{ fontSize: '1.6rem' }}>Cuentanos sobre ti</h2><p className="text-slate-400" style={{ fontSize: '0.95rem' }}>Informacion basica de tu perfil</p></>}
            {fase === 2 && <><h2 className="font-bold text-slate-800 mb-1" style={{ fontSize: '1.6rem' }}>Crea tus credenciales</h2><p className="text-slate-400" style={{ fontSize: '0.95rem' }}>Estos datos seran tu acceso al sistema</p></>}
            {fase === 3 && <><h2 className="font-bold text-slate-800 mb-1" style={{ fontSize: '1.6rem' }}>Tu tarjeta de perfil</h2><p className="text-slate-400" style={{ fontSize: '0.95rem' }}>Asi te veran en TaskLine</p></>}
          </div>

          {/* Barra de progreso */}
          <div className="mb-7">
            <div className="flex items-center mb-3">
              {[1, 2, 3].map((s, i) => (
                <div key={s} className="flex items-center flex-1 last:flex-none">
                  <div className="relative flex-shrink-0" style={{ width: 32, height: 32 }}>
                    {fase === s && (
                      <div className="absolute inset-0 rounded-full"
                        style={{ background: 'rgba(36,86,63,0.2)', animation: 'stepPulse 1.8s ease-in-out infinite', borderRadius: '50%' }} />
                    )}
                    <div className="absolute inset-0 rounded-full flex items-center justify-center text-xs font-semibold transition-all"
                      style={{
                        background: fase > s ? '#1A9D87' : fase === s ? '#1A9D87' : '#F0F8F7',
                        color: fase >= s ? '#FAFEFE' : '#8FADA9',
                        border: fase > s ? 'none' : fase === s ? 'none' : '1.5px solid #E4F6F3',
                        boxShadow: fase === s ? '0 0 0 4px rgba(212,160,23,0.22)' : 'none',
                        transition: 'all 0.4s cubic-bezier(0.4,0,0.2,1)',
                      }}>
                      {fase > s
                        ? <svg width="13" height="13" viewBox="0 0 13 13" fill="none"><path d="M2 6.5L5.5 10L11 3" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                        : s}
                    </div>
                  </div>
                  {i < 2 && (
                    <div className="flex-1 mx-2 rounded-full overflow-hidden" style={{ height: 3, background: '#F0F8F7' }}>
                      <div className="h-full rounded-full"
                        style={{
                          width: fase > s ? '100%' : '0%',
                          background: 'linear-gradient(to right, #1A9D87, #1A9D87)',
                          transition: 'width 0.55s cubic-bezier(0.4,0,0.2,1)',
                        }} />
                    </div>
                  )}
                </div>
              ))}
            </div>
            <div className="flex">
              {[{ label: 'Datos personales', step: 1 }, { label: 'Credenciales', step: 2 }, { label: 'Vista previa', step: 3 }].map(({ label, step }, i) => (
                <span key={i} className="flex-1 text-center text-xs transition-all duration-300"
                  style={{ color: fase === step ? '#1A9D87' : fase > step ? '#8FADA9' : '#A8E4D8', fontWeight: fase === step ? 600 : 400 }}>
                  {label}
                </span>
              ))}
            </div>
          </div>

          {/* Fases */}
          <div className="flex-1 flex flex-col" style={{
            opacity: animating ? 0 : 1,
            transform: animating ? animDir === 'forward' ? 'translateX(18px)' : 'translateX(-18px)' : 'translateX(0px)',
            transition: 'opacity 0.32s ease, transform 0.32s ease',
          }}>

            {/* FASE 1 */}
            {fase === 1 && (
              <div className="flex-1 flex flex-col">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1.5">Nombre completo</label>
                  <input type="text" name="nombreCompleto" value={form.nombreCompleto} onChange={handleChange} placeholder="Juan Perez" className={`${inputClass} ${fieldErrors.nombreCompleto ? 'border-red-400 bg-red-50' : ''}`} />
                  {fieldErrors.nombreCompleto && <div className="text-xs text-red-500 mt-1">{fieldErrors.nombreCompleto}</div>}
                </div>
                <div className="mt-3">
                  <label className="block text-xs font-medium text-slate-600 mb-1.5">Codigo</label>
                  <input type="text" name="codigo" value={form.codigo} onChange={handleChange} placeholder="Ej: #IP-8F2K9A" className={inputClass} />
                  {fieldErrors.codigo && <div className="text-xs text-red-500 mt-1">{fieldErrors.codigo}</div>}
                </div>
                <div className="mt-3">
                  <label className="block text-xs font-medium text-slate-600 mb-1.5">Fecha de nacimiento</label>
                  <input type="date" name="fechaNacimiento" value={form.fechaNacimiento} onChange={handleChange}
                    className={inputClass} />
                </div>
                <div className="mt-3">
                  <label className="block text-xs font-medium text-slate-600 mb-2">Rol</label>
                  <div className="grid grid-cols-3 gap-3">
                    {['Estudiante', 'Docente', 'Director'].map((r) => (
                      <button key={r} type="button" onClick={() => { setForm({ ...form, rol: r.toLowerCase() }); setFieldErrors((prev) => ({ ...prev, rol: '' })) }}
                        className="py-2.5 rounded-lg text-sm font-medium border transition-all duration-200 cursor-pointer"
                        style={{ background: form.rol === r.toLowerCase() ? '#1A9D87' : '#FAFEFE', color: form.rol === r.toLowerCase() ? '#FAFEFE' : '#8FADA9', borderColor: form.rol === r.toLowerCase() ? '#1A9D87' : '#E4F6F3' }}>
                        {r}
                      </button>
                    ))}
                  </div>
                  {fieldErrors.rol && <div className="text-xs text-red-500 mt-2">{fieldErrors.rol}</div>}
                </div>
                <button onClick={() => { if (validatePhase1()) cambiarFase(2) }}
                  className="mt-7 w-full text-white font-medium rounded-lg py-3 text-sm transition-colors duration-200 cursor-pointer"
                  style={{ background: btnPrimaryBase }}
                  onMouseEnter={e => e.currentTarget.style.background = btnPrimaryHover}
                  onMouseLeave={e => e.currentTarget.style.background = btnPrimaryBase}>
                  Continuar →
                </button>
                <p className="text-center text-xs text-slate-400 mt-4">
                  ¿Ya tienes cuenta?{' '}
                  <Link to="/login" className="text-[#C8930A] hover:text-[#C8930A] font-medium">Inicia sesion</Link>
                </p>
              </div>
            )}

            {/* FASE 2 */}
            {fase === 2 && (
              <div className="flex-1 flex flex-col">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1.5">Correo electronico</label>
                  <input type="email" name="email" value={form.email} onChange={handleChange} placeholder="juan@escuela.do" className={`${inputClass} ${fieldErrors.email ? 'border-red-400 bg-red-50' : ''}`} />
                  {fieldErrors.email && <div className="text-xs text-red-500 mt-1">{fieldErrors.email}</div>}
                </div>
                <div className="mt-3">
                  <label className="block text-xs font-medium text-slate-600 mb-1.5">Contrasena</label>
                  <input type="password" name="password" value={form.password} onChange={handleChange} placeholder="â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢" className={`${inputClass} ${fieldErrors.password ? 'border-red-400 bg-red-50' : ''}`} />
                  {fieldErrors.password && <div className="text-xs text-red-500 mt-1">{fieldErrors.password}</div>}
                </div>
                <div className="mt-3">
                  <label className="block text-xs font-medium text-slate-600 mb-1.5">Confirmar contrasena</label>
                  <input type="password" name="confirmPassword" value={form.confirmPassword} onChange={handleChange} placeholder="â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢" className={`${inputClass} ${fieldErrors.confirmPassword ? 'border-red-400 bg-red-50' : ''}`} />
                  {fieldErrors.confirmPassword && <div className="text-xs text-red-500 mt-1">{fieldErrors.confirmPassword}</div>}
                </div>
                <button onClick={() => { if (validatePhase2()) cambiarFase(3) }}
                  className="mt-7 w-full text-white font-medium rounded-lg py-3 text-sm transition-colors duration-200 cursor-pointer"
                  style={{ background: btnPrimaryBase }}
                  onMouseEnter={e => e.currentTarget.style.background = btnPrimaryHover}
                  onMouseLeave={e => e.currentTarget.style.background = btnPrimaryBase}>
                  Continuar →
                </button>
                <button onClick={() => cambiarFase(1)}
                  className="w-full mt-2 border border-slate-200 text-slate-500 rounded-lg py-2.5 text-sm cursor-pointer bg-transparent transition-colors duration-200"
                  onMouseEnter={e => { e.currentTarget.style.borderColor = '#A8E4D8'; e.currentTarget.style.color = '#3D5250' }}
                  onMouseLeave={e => { e.currentTarget.style.borderColor = '#E4F6F3'; e.currentTarget.style.color = '#8FADA9' }}>
                  ← Volver
                </button>
              </div>
            )}

            {/* FASE 3 */}
            {fase === 3 && (
              <div className="flex-1 flex flex-col">
                <div className="rounded-2xl p-5 relative overflow-hidden mb-5"
                  style={{ background: 'linear-gradient(135deg, #1A9D87 0%, #1A9D87 100%)' }}>
                  <div className="absolute rounded-full pointer-events-none"
                    style={{ width: 130, height: 130, top: -35, right: -35, background: 'rgba(255,255,255,0.05)' }} />
                  <div className="absolute rounded-full pointer-events-none"
                    style={{ width: 90, height: 90, bottom: -25, left: -25, background: 'rgba(255,255,255,0.05)' }} />
                  <span className="absolute top-4 right-4 text-xs font-bold tracking-widest" style={{ color: 'rgba(255,255,255,0.22)' }}>TaskLine</span>
                  <div className="flex items-center gap-4 mb-4">
                    <div className="w-12 h-12 rounded-full flex items-center justify-center flex-shrink-0"
                      style={{ background: 'rgba(255,255,255,0.1)', border: '2px dashed rgba(255,255,255,0.3)' }}>
                      <span className="text-xs text-center leading-tight" style={{ color: 'rgba(255,255,255,0.4)' }}>foto</span>
                    </div>
                    <div>
                      <div className="text-base font-semibold text-white">{form.nombreCompleto || 'Nombre Completo'}</div>
                      <div className="text-xs mt-0.5" style={{ color: 'rgba(255,255,255,0.55)' }}>{form.rol || 'Rol'}</div>
                    </div>
                  </div>
                  <div className="mb-3" style={{ height: '0.5px', background: 'rgba(255,255,255,0.12)' }} />
                  <div className="grid grid-cols-2 gap-3">
                    {[
                      { label: 'Nacimiento', val: formatFecha(form.fechaNacimiento) },
                      { label: 'Codigo', val: form.codigo || '----' },
                      { label: 'Correo', val: form.email || 'correo@escuela.do' },
                    ].map(({ label, val }) => (
                      <div key={label}>
                        <div style={{ color: 'rgba(255,255,255,0.38)', fontSize: '9px' }} className="uppercase tracking-wider mb-0.5">{label}</div>
                        <div className="text-xs" style={{ color: 'rgba(255,255,255,0.85)' }}>{val}</div>
                      </div>
                    ))}
                  </div>
                </div>

                {error && (
                  <div className="text-red-400 text-sm bg-red-500/10 border border-red-500/20 rounded-lg px-4 py-2.5 mb-3">
                    {error}
                  </div>
                )}

                <button
                  onClick={handleRegister}
                  disabled={cargando}
                  className="w-full text-white font-medium rounded-lg py-3 text-sm transition-colors duration-200 cursor-pointer"
                  style={{ background: cargando ? '#1A9D87DD' : btnPrimaryBase }}
                  onMouseEnter={e => !cargando && (e.currentTarget.style.background = btnPrimaryHover)}
                  onMouseLeave={e => !cargando && (e.currentTarget.style.background = btnPrimaryBase)}>
                  {cargando ? 'Creando cuenta...' : 'Crear cuenta'}
                </button>
                <button onClick={() => cambiarFase(2)}
                  className="w-full mt-2 border border-slate-200 text-slate-500 rounded-lg py-2.5 text-sm cursor-pointer bg-transparent transition-colors duration-200"
                  onMouseEnter={e => { e.currentTarget.style.borderColor = '#A8E4D8'; e.currentTarget.style.color = '#3D5250' }}
                  onMouseLeave={e => { e.currentTarget.style.borderColor = '#E4F6F3'; e.currentTarget.style.color = '#8FADA9' }}>
                  ← Volver
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      <style>{`
        @keyframes float {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-10px); }
        }
        @keyframes stepPulse {
          0%, 100% { transform: scale(1); opacity: 0.6; }
          50% { transform: scale(1.55); opacity: 0; }
        }
      `}</style>
    </div>
  )
}






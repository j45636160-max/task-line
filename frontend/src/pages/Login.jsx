import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const FRASES = [
  {
    titulo: 'Gestiona tus proyectos con claridad',
    subtitulo: 'Organiza tareas y seguimiento en una sola plataforma.',
    tag: 'Gestion',
  },
  {
    titulo: 'Colabora con tu equipo en tiempo real',
    subtitulo: 'Docentes y estudiantes sincronizados en cada etapa.',
    tag: 'Colaboracion',
  },
  {
    titulo: 'Visualiza el progreso facilmente',
    subtitulo: 'Tableros simples para ver avances y pendientes.',
    tag: 'Seguimiento',
  },
]

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()

  const [form, setForm] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [cargando, setCargando] = useState(false)
  const [carruselIndex, setCarruselIndex] = useState(0)
  const [fade, setFade] = useState(true)

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }))
    setFieldErrors((prev) => ({ ...prev, [e.target.name]: '' }))
  }

  const validate = () => {
    const errors = {}
    if (!form.email.trim()) errors.email = 'Correo obligatorio'
    else if (!EMAIL_RE.test(form.email.trim())) errors.email = 'Correo invalido'
    if (!form.password) errors.password = 'Contrasena obligatoria'
    setFieldErrors(errors)
    return Object.keys(errors).length === 0
  }

  const handleLogin = async () => {
    setError('')
    if (!validate()) return

    setCargando(true)
    try {
      await login({
        email: form.email.trim(),
        password: form.password,
        rol: '',
        nombreCompleto: '',
        codigoAsignado: '',
        fechaNacimiento: '',
      })
      navigate('/dashboard')
    } catch (err) {
      setError(err.message || 'Error al iniciar sesion')
    } finally {
      setCargando(false)
    }
  }

  useEffect(() => {
    const interval = setInterval(() => {
      setFade(false)
      setTimeout(() => {
        setCarruselIndex((i) => (i + 1) % FRASES.length)
        setFade(true)
      }, 250)
    }, 4500)
    return () => clearInterval(interval)
  }, [])

  const inputClass = 'w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-800 placeholder-slate-300 focus:outline-none focus:border-[#1A9D87] focus:bg-white transition-colors'

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-[50px] md:px-8" style={{ background: 'linear-gradient(145deg, #F0F8F7 0%, #E4F6F3 100%)' }}>
      <div className="w-full max-w-6xl h-[calc(100vh-100px)] rounded-3xl overflow-hidden shadow-2xl border border-[#D6EBE7] bg-white">
        <div className="w-full h-full flex">
          <div className="hidden md:flex w-1/2 h-full relative overflow-hidden" style={{ background: 'linear-gradient(145deg, #1C2B2A 0%, #1C2B2A 40%, #1A9D87 100%)' }}>
            <div className="absolute inset-0" style={{ backgroundImage: 'radial-gradient(circle, rgba(212,160,23,0.12) 1px, transparent 1px)', backgroundSize: '28px 28px' }} />
            <div className="relative z-10 p-11 flex flex-col w-full">
              <div className="flex items-center justify-between mb-8">
                <div className="text-xl font-bold tracking-tight">
                  <span style={{ color: '#2BBFA4' }}>Task</span>
                  <span style={{ color: '#123B35' }}>Line</span>
                </div>
                <div className="text-xs px-2.5 py-1 rounded-full" style={{ background: 'rgba(212,160,23,0.1)', border: '1px solid rgba(212,160,23,0.2)', color: 'rgba(212,160,23,0.85)' }}>v2.0</div>
              </div>

              <div className="flex-1 rounded-2xl border p-7 flex flex-col justify-center" style={{ background: 'rgba(255,255,255,0.03)', borderColor: 'rgba(212,160,23,0.16)', opacity: fade ? 1 : 0.25, transition: 'opacity 0.25s ease' }}>
                <span className="text-xs font-medium px-3 py-1 rounded-full inline-block w-fit mb-6" style={{ background: 'rgba(212,160,23,0.1)', border: '1px solid rgba(212,160,23,0.2)', color: '#C8930A', letterSpacing: '0.05em' }}>
                  {FRASES[carruselIndex].tag}
                </span>
                <h2 className="font-bold text-white leading-snug mb-4" style={{ fontSize: '1.6rem' }}>{FRASES[carruselIndex].titulo}</h2>
                <p style={{ color: 'rgba(255,255,255,0.76)', fontSize: '0.96rem', lineHeight: '1.8' }}>{FRASES[carruselIndex].subtitulo}</p>
              </div>

              <div className="flex gap-2 mt-6">
                {FRASES.map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setCarruselIndex(i)}
                    className="rounded-full border-0 cursor-pointer transition-all duration-300"
                    style={{ width: i === carruselIndex ? 26 : 7, height: 7, background: i === carruselIndex ? '#C8930A' : 'rgba(212,160,23,0.25)', padding: 0 }}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="w-full md:w-1/2 h-full bg-white p-10 md:p-12 flex flex-col justify-center overflow-y-auto">
            <h1 className="font-bold text-slate-800 mb-2" style={{ fontSize: '2.15rem' }}>Iniciar sesion</h1>
            <p className="text-slate-400 mb-8" style={{ fontSize: '1rem' }}>Ingresa con tu correo y contrasena</p>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">Gmail</label>
              <input
                type="email"
                name="email"
                value={form.email}
                onChange={handleChange}
                placeholder="tucorreo@gmail.com"
                className={`${inputClass} ${fieldErrors.email ? 'border-red-400 bg-red-50' : ''}`}
              />
              {fieldErrors.email && <div className="text-xs text-red-500 mt-1">{fieldErrors.email}</div>}
            </div>

            <div className="mt-4">
              <label className="block text-xs font-medium text-slate-600 mb-1.5">Password</label>
              <input
                type="password"
                name="password"
                value={form.password}
                onChange={handleChange}
                placeholder="********"
                className={`${inputClass} ${fieldErrors.password ? 'border-red-400 bg-red-50' : ''}`}
              />
              {fieldErrors.password && <div className="text-xs text-red-500 mt-1">{fieldErrors.password}</div>}
            </div>

            {error && (
              <div className="text-red-500 text-sm bg-red-50 border border-red-200 rounded-lg px-4 py-2.5 mt-4">
                {error}
              </div>
            )}

            <button
              type="button"
              onClick={handleLogin}
              disabled={cargando}
              className="mt-7 w-full text-white font-semibold rounded-lg py-3.5 text-base transition-colors duration-200 cursor-pointer disabled:cursor-not-allowed disabled:opacity-70"
              style={{ background: cargando ? '#1A9D87DD' : '#1A9D87' }}
            >
              {cargando ? 'Ingresando...' : 'Entrar'}
            </button>

            <p className="text-center text-xs text-slate-400 mt-4">
              No tienes cuenta? <Link to="/register" className="text-[#C8930A] font-medium">Registrate</Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

import { useEffect, useRef, useState } from 'react'
import { getClasses, updateProfilePhoto } from '../api/odoo'
import { useAuth } from '../context/AuthContext'

export default function Profile() {
  const { usuario, refreshAvatar, logout } = useAuth()
  const isTeacher = usuario?.rol === 'docente' || usuario?.rol === 'director'
  const fileInputRef = useRef(null)
  const [avatarError, setAvatarError] = useState(false)
  const [subiendoFoto, setSubiendoFoto] = useState(false)
  const [mensajeFoto, setMensajeFoto] = useState('')
  const [errorFoto, setErrorFoto] = useState('')
  const [fotoPreview, setFotoPreview] = useState(usuario?.fotoUrl || '')
  const [classesAssigned, setClassesAssigned] = useState(0)
  const [studentsOverall, setStudentsOverall] = useState(0)
  const [form, setForm] = useState({
    nombre: usuario?.nombre || 'Estudiante',
    email: usuario?.email || 'correo@escuela.edu',
    fechaNacimiento: usuario?.fechaNacimiento || '2008-05-12',
    bio: usuario?.bio || 'Apasionado por aprender y colaborar en proyectos tecnicos.',
  })

  useEffect(() => {
    setAvatarError(false)
    setFotoPreview(usuario?.fotoUrl || '')
    setForm((prev) => ({
      ...prev,
      nombre: usuario?.nombre || prev.nombre,
      email: usuario?.email || prev.email,
    }))
  }, [usuario?.fotoUrl, usuario?.nombre, usuario?.email])

  useEffect(() => {
    let ignore = false

    const normalizeName = (value) => String(value || '').trim().toLowerCase()
    const userId = Number.parseInt(usuario?.id, 10)
    const role = String(usuario?.rol || '').trim().toLowerCase()

    getClasses({ includeAll: true })
      .then((rows) => {
        if (ignore) return
        const all = Array.isArray(rows) ? rows : []
        const mine = role === 'docente'
          ? all.filter((item) => {
            const teacherUserId = Number.parseInt(item?.teacher_user_id, 10)
            if (Number.isInteger(userId) && userId > 0 && Number.isInteger(teacherUserId) && teacherUserId > 0) {
              return userId === teacherUserId
            }
            return normalizeName(item?.teacher_name) === normalizeName(usuario?.nombre)
          })
          : all

        const uniqueStudentKeys = new Set()
        mine.forEach((clase) => {
          const students = Array.isArray(clase?.students) ? clase.students : []
          students.forEach((student) => {
            const email = String(student?.email || '').trim().toLowerCase()
            const id = String(student?.id || student?.user_id || '').trim()
            const key = email || id
            if (key) uniqueStudentKeys.add(key)
          })
        })

        setClassesAssigned(mine.length)
        setStudentsOverall(uniqueStudentKeys.size)
      })
      .catch(() => {
        if (ignore) return
        setClassesAssigned(0)
        setStudentsOverall(0)
      })

    return () => { ignore = true }
  }, [usuario?.id, usuario?.rol, usuario?.nombre])

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  const readFileAsDataUrl = (file) => new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(new Error('No se pudo leer la imagen'))
    reader.readAsDataURL(file)
  })

  const onPickPhoto = () => {
    fileInputRef.current?.click()
  }

  const onFileChange = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    setMensajeFoto('')
    setErrorFoto('')

    if (!file.type.startsWith('image/')) {
      setErrorFoto('Selecciona un archivo de imagen valido.')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setErrorFoto('La imagen supera 5MB. Usa una mas liviana.')
      return
    }
    if (!usuario?.id) {
      setErrorFoto('No se encontro la sesion del usuario.')
      return
    }

    setSubiendoFoto(true)
    try {
      const dataUrl = await readFileAsDataUrl(file)
      if (typeof dataUrl !== 'string') {
        throw new Error('No se pudo procesar la imagen')
      }

      setFotoPreview(dataUrl)
      setAvatarError(false)

      await updateProfilePhoto(usuario.id, {
        name: file.name,
        mimetype: file.type || 'application/octet-stream',
        data: dataUrl,
      })

      refreshAvatar?.()
      setMensajeFoto('Foto de perfil actualizada.')
    } catch (err) {
      setErrorFoto(err.message || 'No se pudo actualizar la foto de perfil.')
    } finally {
      setSubiendoFoto(false)
    }
  }

  const avatarSrc = !avatarError ? (fotoPreview || usuario?.fotoUrl || '') : ''

  const downloadProfileCardPdf = () => {
    const roleLabel = isTeacher ? 'Docente' : 'Estudiante'
    const html = `<!doctype html><html><head><meta charset="utf-8"/><title>Tarjeta</title><style>
      body{margin:0;font-family:Segoe UI,Arial,sans-serif;background:#edf8f6;color:#0f172a}
      .page{max-width:980px;margin:0 auto;padding:28px}
      .header{padding:20px 22px;border-radius:16px;background:linear-gradient(115deg,#0f766e,#14b8a6);color:#fff;box-shadow:0 18px 34px -22px rgba(15,118,110,.75)}
      .brand{font-size:22px;font-weight:800;letter-spacing:.02em}
      .meta{font-size:12px;opacity:.9;margin-top:5px}
      .card{margin-top:16px;background:linear-gradient(135deg,#1C2B2A 0%,#1A9D87 100%);color:#fff;border-radius:18px;padding:18px;position:relative;overflow:hidden}
      .bubble{position:absolute;border-radius:999px;background:rgba(255,255,255,.08)}
      .r1{width:160px;height:160px;top:-45px;right:-45px}
      .r2{width:110px;height:110px;bottom:-30px;left:-30px}
      .head{display:flex;gap:14px;align-items:center}
      .avatar{width:58px;height:58px;border-radius:999px;border:2px dashed rgba(255,255,255,.45);display:flex;align-items:center;justify-content:center;overflow:hidden;background:rgba(255,255,255,.12)}
      .avatar img{width:100%;height:100%;object-fit:cover}
      .code{font-family:Consolas,monospace;color:rgba(255,255,255,.7);font-size:12px}
      .divider{height:1px;background:rgba(255,255,255,.18);margin:14px 0}
      .grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}
      .label{font-size:10px;text-transform:uppercase;letter-spacing:.09em;color:rgba(255,255,255,.55)}
      .value{font-size:13px;color:rgba(255,255,255,.95);margin-top:2px}
      .footer{margin-top:16px;padding-top:10px;border-top:1px solid #c9e9e3;font-size:11px;color:#64748b}
    </style></head><body><div class="page">
      <div class="header"><div class="brand">TaskLine · Tarjeta Academica</div><div class="meta">${roleLabel} · ${new Date().toLocaleDateString()}</div></div>
      <div class="card"><div class="bubble r1"></div><div class="bubble r2"></div>
        <div class="head">
          <div class="avatar">${avatarSrc ? `<img src="${avatarSrc}" alt="foto"/>` : '<span style="font-size:11px;color:rgba(255,255,255,.55)">foto</span>'}</div>
          <div><div style="font-size:20px;font-weight:700">${String(form.nombre || 'Nombre Completo')}</div><div style="font-size:12px;color:rgba(255,255,255,.75)">${roleLabel}</div><div class="code">${String(usuario?.codigoUnico || '#IP-8F2K9A')}</div></div>
        </div>
        <div class="divider"></div>
        <div class="grid">
          <div><div class="label">Correo</div><div class="value">${String(form.email || '-')}</div></div>
          <div><div class="label">Nacimiento</div><div class="value">${String(form.fechaNacimiento || '-')}</div></div>
        </div>
      </div>
      <div class="footer">Documento interno · TaskLine · ${new Date().toLocaleString()}</div>
    </div></body></html>`
    const w = window.open('', '_blank', 'width=1020,height=740')
    if (!w) return
    w.document.write(html)
    w.document.close()
    w.focus()
    w.print()
  }

  return (
    <div className="px-8 pt-6 pb-8">
      <div className="grid grid-cols-1 lg:grid-cols-[320px_minmax(0,1fr)] gap-6">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-col items-center">
            <div className="relative">
              <div
                className="rounded-full overflow-hidden flex items-center justify-center"
                style={{ width: 88, height: 88, background: '#E4F6F3', border: '1px solid #A8E4D8' }}
              >
                {avatarSrc ? (
                  <img
                    src={avatarSrc}
                    alt="Foto de perfil"
                    className="w-full h-full object-cover"
                    onError={() => setAvatarError(true)}
                  />
                ) : (
                  <span className="text-lg font-semibold text-slate-500">
                    {(form.nombre || 'U').trim().charAt(0).toUpperCase()}
                  </span>
                )}
              </div>
              <button
                onClick={onPickPhoto}
                disabled={subiendoFoto}
                className="absolute -bottom-1 -right-1 rounded-full flex items-center justify-center"
                style={{ width: 28, height: 28, background: '#FAFEFE', border: '1px solid #A8E4D8', boxShadow: '0 6px 12px rgba(15,23,42,0.12)' }}
                title="Cambiar foto"
              >
                <IconCameraSmall />
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={onFileChange}
              />
            </div>

            <div className="mt-3 text-base font-semibold text-slate-800">{form.nombre}</div>
            <div className="text-xs text-slate-400">{form.email}</div>

            {subiendoFoto && <div className="text-xs text-slate-500 mt-2">Subiendo foto...</div>}
            {mensajeFoto && <div className="text-xs text-emerald-600 mt-2">{mensajeFoto}</div>}
            {errorFoto && <div className="text-xs text-red-500 mt-2">{errorFoto}</div>}

            {usuario?.codigoUnico && (
              <div className="text-xs font-mono mt-2" style={{ color: '#1C2B2A' }}>{usuario.codigoUnico}</div>
            )}
          </div>

          <div className="mt-4 border-t border-slate-100 pt-4">
            <div className="text-xs font-semibold text-slate-500 mb-2">{isTeacher ? 'Codigo de docente' : 'Codigo de estudiante'}</div>
            <div className="text-sm font-mono" style={{ color: '#1C2B2A' }}>
              {usuario?.codigoUnico || '#IP-8F2K9A'}
            </div>
          </div>


          <div className="mt-4 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={logout}
              className="w-full rounded-lg px-3 py-2 text-sm font-semibold transition-colors"
              style={{ background: '#FFF5F5', color: '#B42318', border: '1px solid #FECACA' }}
            >
              Cerrar sesion
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-6">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div>
                <div className="text-sm font-semibold text-slate-800">Informacion personal</div>
                <div className="text-xs text-slate-400">Manten tu informacion actualizada</div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FieldCard label="Nombre completo">
                <input name="nombre" value={form.nombre} onChange={handleChange} className="w-full border-0 bg-transparent text-sm text-slate-700 focus:outline-none" />
              </FieldCard>
              <FieldCard label="Correo">
                <input name="email" value={form.email} onChange={handleChange} className="w-full border-0 bg-transparent text-sm text-slate-700 focus:outline-none" />
              </FieldCard>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="text-sm font-semibold text-slate-800">{isTeacher ? 'Tarjeta de docente' : 'Tarjeta de estudiante'}</div>
              <button
                type="button"
                onClick={downloadProfileCardPdf}
                className="rounded-md border border-[#0f766e] bg-white px-3 py-1.5 text-xs font-semibold text-[#0f766e] hover:bg-[#ecfdf9]"
              >
                Descargar
              </button>
            </div>
            <div className="rounded-2xl p-5 relative overflow-hidden" style={{ background: 'linear-gradient(135deg, #1C2B2A 0%, #1A9D87 100%)' }}>
              <div className="absolute rounded-full pointer-events-none" style={{ width: 130, height: 130, top: -35, right: -35, background: 'rgba(255,255,255,0.05)' }} />
              <div className="absolute rounded-full pointer-events-none" style={{ width: 90, height: 90, bottom: -25, left: -25, background: 'rgba(255,255,255,0.05)' }} />
              <span className="absolute top-4 right-4 text-xs font-bold tracking-widest" style={{ color: 'rgba(255,255,255,0.22)' }}>TaskLine</span>

              <div className="flex items-center gap-4 mb-4">
                <div className="w-12 h-12 rounded-full overflow-hidden flex items-center justify-center flex-shrink-0" style={{ background: 'rgba(255,255,255,0.1)', border: '2px dashed rgba(255,255,255,0.3)' }}>
                  {avatarSrc ? (
                    <img src={avatarSrc} alt="Foto" className="w-full h-full object-cover" onError={() => setAvatarError(true)} />
                  ) : (
                    <span className="text-xs text-center leading-tight" style={{ color: 'rgba(255,255,255,0.4)' }}>foto</span>
                  )}
                </div>
                <div>
                  <div className="text-base font-semibold text-white">{form.nombre || 'Nombre Completo'}</div>
                  <div className="text-xs mt-0.5" style={{ color: 'rgba(255,255,255,0.55)' }}>{isTeacher ? 'Docente' : 'Estudiante'}</div>
                  <div className="text-xs font-mono mt-0.5" style={{ color: 'rgba(255,255,255,0.32)' }}>
                    {usuario?.codigoUnico || '#IP-8F2K9A'}
                  </div>
                </div>
              </div>

              <div className="mb-3" style={{ height: '0.5px', background: 'rgba(255,255,255,0.12)' }} />
              <div className="grid grid-cols-2 gap-3">
                {[
                  { label: 'Correo', val: form.email || 'correo@escuela.do' },
                  { label: 'Nacimiento', val: form.fechaNacimiento || '----' },
                ].map(({ label, val }) => (
                  <div key={label}>
                    <div style={{ color: 'rgba(255,255,255,0.38)', fontSize: '9px' }} className="uppercase tracking-wider mb-0.5">{label}</div>
                    <div className="text-xs" style={{ color: 'rgba(255,255,255,0.85)' }}>{val}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="text-sm font-semibold text-slate-800 mb-2">Resumen academico</div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                { label: 'Clases asignadas', value: String(classesAssigned) },
                { label: 'Estudiantes en general', value: String(studentsOverall) },
                { label: 'Rol', value: isTeacher ? 'Docente' : 'Estudiante' },
              ].map((item) => (
                <div key={item.label} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <div className="text-xs text-slate-400">{item.label}</div>
                  <div className="text-base font-semibold text-slate-700 mt-1">{item.value}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function FieldCard({ label, children }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 transition-all duration-200 hover:border-[#C8930A] hover:bg-white hover:shadow-sm">
      <label className="block text-xs font-medium text-slate-600 mb-1.5">{label}</label>
      <div className="flex items-center gap-2">
        {children}
        <IconChevron />
      </div>
    </div>
  )
}

function IconChevron() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
      <path d="M9 6l6 6-6 6" stroke="#C8930A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function IconCameraSmall() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
      <path d="M4 7.5h3l1.5-2h7l1.5 2H20a1.5 1.5 0 0 1 1.5 1.5v7A1.5 1.5 0 0 1 20 18.5H4A1.5 1.5 0 0 1 2.5 17V9A1.5 1.5 0 0 1 4 7.5Z" stroke="#C8930A" strokeWidth="1.6" strokeLinejoin="round" />
      <circle cx="12" cy="12.5" r="3" stroke="#C8930A" strokeWidth="1.6" />
    </svg>
  )
}


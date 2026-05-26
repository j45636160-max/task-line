import { useMemo, useRef, useState } from 'react'
import { createAssignment } from '../api/odoo'
import { useAuth } from '../context/AuthContext'

const C = {
  green900: '#052e16', green800: '#14532d', green700: '#15803d', green600: '#16a34a', green500: '#22c55e',
  green400: '#4ade80', green300: '#86efac', green200: '#bbf7d0', green100: '#dcfce7', green50: '#f0fdf4',
  yellow500: '#eab308', yellow300: '#fde047', yellow100: '#fef9c3', yellow50: '#fefce8',
  slate900: '#0f172a', slate800: '#1e293b', slate700: '#334155', slate600: '#475569', slate500: '#64748b',
  slate400: '#94a3b8', slate300: '#cbd5e1', slate200: '#e2e8f0', slate100: '#f1f5f9', slate50: '#f8fafc',
  white: '#ffffff', red500: '#ef4444', red50: '#fef2f2',
}

const MOCK_STUDENTS = [
  { id: 1, name: 'Ana Garcia', initials: 'AG' },
  { id: 2, name: 'Luis Martinez', initials: 'LM' },
  { id: 3, name: 'Carla Perez', initials: 'CP' },
  { id: 4, name: 'Diego Ramirez', initials: 'DR' },
  { id: 5, name: 'Sofia Torres', initials: 'ST' },
  { id: 6, name: 'Marcos Diaz', initials: 'MD' },
  { id: 7, name: 'Valeria Nunez', initials: 'VN' },
  { id: 8, name: 'Javier Lopez', initials: 'JL' },
]

const ROLES = ['Lider', 'Documentacion', 'Desarrollador/a']
const PHASES = ['Analisis', 'Diseno', 'Desarrollo', 'Pruebas', 'Entrega final']
const DELIVERABLE_TYPES = [
  { id: 'pdf', label: 'PDF', icon: '📄' },
  { id: 'zip', label: 'ZIP / Codigo', icon: '📦' },
  { id: 'github', label: 'Enlace GitHub', icon: '🔗' },
  { id: 'video', label: 'Video', icon: '🎥' },
  { id: 'image', label: 'Foto / Imagen', icon: '🖼️' },
  { id: 'slides', label: 'Presentacion', icon: '📊' },
]
const STEPS = [
  { id: 1, icon: '📝', label: 'Basico' },
  { id: 2, icon: '👥', label: 'Grupos' },
  { id: 3, icon: '✅', label: 'Criterios' },
  { id: 4, icon: '⚙️', label: 'Opciones' },
]

const readFileAsDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '')
    reader.onerror = () => reject(new Error(`No se pudo leer el archivo ${file?.name || ''}`.trim()))
    reader.readAsDataURL(file)
  })

function Avatar({ initials, size = 30, color }) {
  return <div style={{ width: size, height: size, borderRadius: '50%', background: color || C.green600, color: C.white, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: size * 0.34, fontFamily: 'inherit' }}>{initials}</div>
}

function FieldLabel({ children, required }) {
  return <label style={{ fontSize: 11, fontWeight: 700, color: C.slate600, textTransform: 'uppercase', letterSpacing: 0.6, display: 'block', marginBottom: 6 }}>{children}{required && <span style={{ color: C.red500, marginLeft: 2 }}>*</span>}</label>
}

function FInput({ label, value, onChange, placeholder, type = 'text', required }) {
  const [foc, setFoc] = useState(false)
  return (
    <div>
      {label && <FieldLabel required={required}>{label}</FieldLabel>}
      <input type={type} value={value} onChange={onChange} placeholder={placeholder} onFocus={() => setFoc(true)} onBlur={() => setFoc(false)} style={{ width: '100%', boxSizing: 'border-box', border: `1.5px solid ${foc ? C.green500 : C.slate200}`, borderRadius: 10, padding: '9px 12px', fontSize: 13, color: C.slate800, background: foc ? C.white : C.slate50, outline: 'none', fontFamily: 'inherit', boxShadow: foc ? `0 0 0 3px ${C.green100}` : 'none', transition: 'all 0.15s' }} />
    </div>
  )
}

function FTextarea({ label, value, onChange, placeholder, rows = 3, required }) {
  const [foc, setFoc] = useState(false)
  return (
    <div>
      {label && <FieldLabel required={required}>{label}</FieldLabel>}
      <textarea value={value} onChange={onChange} placeholder={placeholder} rows={rows} onFocus={() => setFoc(true)} onBlur={() => setFoc(false)} style={{ width: '100%', boxSizing: 'border-box', border: `1.5px solid ${foc ? C.green500 : C.slate200}`, borderRadius: 10, padding: '9px 12px', fontSize: 13, color: C.slate800, background: foc ? C.white : C.slate50, outline: 'none', resize: 'vertical', fontFamily: 'inherit', lineHeight: 1.6, boxShadow: foc ? `0 0 0 3px ${C.green100}` : 'none', transition: 'all 0.15s' }} />
    </div>
  )
}

function Toggle({ label, description, value, onChange }) {
  return (
    <button type="button" onClick={() => onChange(!value)} style={{ display: 'flex', alignItems: 'center', gap: 12, background: 'none', border: 'none', cursor: 'pointer', padding: 0, textAlign: 'left', width: '100%', fontFamily: 'inherit' }}>
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: C.slate800 }}>{label}</div>
        {description && <div style={{ fontSize: 11, color: C.slate400, marginTop: 2 }}>{description}</div>}
      </div>
      <div style={{ width: 42, height: 24, borderRadius: 99, flexShrink: 0, background: value ? C.green500 : C.slate300, position: 'relative', transition: 'background 0.2s' }}>
        <div style={{ width: 18, height: 18, borderRadius: '50%', background: C.white, position: 'absolute', top: 3, left: value ? 21 : 3, transition: 'left 0.2s', boxShadow: '0 1px 4px rgba(0,0,0,0.2)' }} />
      </div>
    </button>
  )
}

function Card({ children, style = {} }) {
  return <div style={{ background: C.white, border: `1.5px solid ${C.slate200}`, borderRadius: 16, padding: '22px 24px', boxShadow: '0 2px 12px rgba(14,165,56,0.06)', ...style }}>{children}</div>
}

function SectionHead({ icon, title, subtitle }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
      <div style={{ width: 38, height: 38, borderRadius: 11, flexShrink: 0, background: `linear-gradient(135deg, ${C.green600}, ${C.green400})`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 17, boxShadow: '0 4px 10px rgba(22,163,74,0.28)' }}>{icon}</div>
      <div>
        <div style={{ fontSize: 14, fontWeight: 800, color: C.slate800, letterSpacing: -0.3 }}>{title}</div>
        {subtitle && <div style={{ fontSize: 11, color: C.slate400, marginTop: 1 }}>{subtitle}</div>}
      </div>
    </div>
  )
}

function Divider() {
  return <div style={{ height: 1, background: C.slate200, margin: '14px 0' }} />
}

function StepBar({ current }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', marginBottom: 28 }}>
      {STEPS.map((s, i) => {
        const done = s.id < current
        const active = s.id === current
        return (
          <div key={s.id} style={{ display: 'flex', alignItems: 'center', flex: i < STEPS.length - 1 ? 1 : 0 }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5 }}>
              <div style={{ width: 36, height: 36, borderRadius: '50%', fontWeight: 800, fontSize: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', background: done ? `linear-gradient(135deg, ${C.green500}, ${C.green400})` : active ? `linear-gradient(135deg, ${C.green700}, ${C.green500})` : C.slate200, color: done || active ? C.white : C.slate400, boxShadow: active ? `0 0 0 5px ${C.green100}` : 'none', transition: 'all 0.25s' }}>{done ? '✓' : s.icon}</div>
              <div style={{ fontSize: 10, fontWeight: active ? 800 : 500, whiteSpace: 'nowrap', color: active ? C.green700 : done ? C.green500 : C.slate400 }}>{s.label}</div>
            </div>
            {i < STEPS.length - 1 && <div style={{ flex: 1, height: 2, margin: '0 6px', marginBottom: 18, background: done ? `linear-gradient(90deg,${C.green400},${C.green300})` : C.slate200, borderRadius: 99, transition: 'background 0.3s' }} />}
          </div>
        )
      })}
    </div>
  )
}

export default function TeacherHMW({ taller, modulo = null, onClose, onCreated }) {
  const { usuario } = useAuth()
  const fileRef = useRef()
  const [step, setStep] = useState(1)
  const [publishing, setPublishing] = useState(false)
  const [publishError, setPublishError] = useState('')
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [phase, setPhase] = useState('')
  const [delivTypes, setDelivTypes] = useState([])
  const [refFiles, setRefFiles] = useState([])
  const [isGroup, setIsGroup] = useState(false)
  const [groups, setGroups] = useState([{ id: 1, name: 'Grupo 1', members: [] }])
  const [groupSeed, setGroupSeed] = useState(1)
  const [roles, setRoles] = useState({})
  const [criteria, setCriteria] = useState('')
  const [allowResubmit, setAllowResubmit] = useState(true)
  const [chatEnabled, setChatEnabled] = useState(true)
  const [notifyOnPublish, setNotifyOnPublish] = useState(true)
  const [githubLink, setGithubLink] = useState('')
  const studentsInAnyGroup = useMemo(() => new Set(groups.flatMap((g) => g.members)), [groups])
  const allAssigned = !isGroup || MOCK_STUDENTS.every((s) => studentsInAnyGroup.has(s.id))
  const toggleDelivType = (id) => setDelivTypes((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
  const addRefFiles = (e) => setRefFiles((p) => [...p, ...Array.from(e.target.files || [])])
  const addGroup = () => { const next = groupSeed + 1; setGroupSeed(next); setGroups((p) => [...p, { id: next, name: `Grupo ${next}`, members: [] }]) }
  const removeGroup = (gid) => setGroups((p) => p.filter((g) => g.id !== gid))
  const renameGroup = (gid, val) => setGroups((p) => p.map((g) => (g.id === gid ? { ...g, name: val } : g)))
  const toggleMember = (gid, sid) => setGroups((p) => p.map((g) => g.id !== gid ? g : { ...g, members: g.members.includes(sid) ? g.members.filter((m) => m !== sid) : [...g.members, sid] }))
  const setRole = (sid, role) => setRoles((p) => ({ ...p, [sid]: role }))
  const canGoNext = () => (step === 1 ? name.trim() && dueDate && delivTypes.length > 0 : step === 3 ? criteria.trim().length > 0 : true)

  const handlePublish = async () => {
    if (publishing) return
    if (!taller?.id) { setPublishError('No hay taller seleccionado para publicar esta tarea.'); return }
    setPublishError('')
    setPublishing(true)
    try {
      const attachments = await Promise.all(refFiles.map(async (file) => ({ name: file.name, mimetype: file.type || 'application/octet-stream', data: await readFileAsDataUrl(file) })))
      const metaSummary = [`Entrega: ${dueDate || 'sin fecha'}`, `Fase: ${phase || 'sin fase'}`, `Modalidad: ${isGroup ? 'grupal' : 'individual'}`, `Entregables: ${delivTypes.join(', ')}`, `Reentregas: ${allowResubmit ? 'si' : 'no'}`, `Chat: ${chatEnabled ? 'si' : 'no'}`, githubLink.trim() ? `Repo: ${githubLink.trim()}` : ''].filter(Boolean).join(' | ')
      const comments = `${criteria.trim() ? `Criterios:\n${criteria.trim()}\n\n` : ''}${metaSummary}`.trim()
      await createAssignment({
        class_id: Number.parseInt(taller.id, 10),
        module_id: modulo?.id || null,
        name: name.trim(),
        descripcion: description.trim() || 'Trabajo publicado desde el asistente del docente.',
        comentarios: comments,
        teacher_name: usuario?.nombre || taller?.docente || 'Docente',
        attachments,
      })
      onCreated?.()
      onClose?.()
    } catch (err) {
      setPublishError(err?.message || 'No se pudo publicar la tarea.')
    } finally {
      setPublishing(false)
    }
  }

  return (
    <div style={{ minHeight: '100vh', background: `linear-gradient(160deg, ${C.green50} 0%, ${C.white} 45%, ${C.yellow50} 100%)`, fontFamily: "'Outfit','Sora',sans-serif", color: C.slate800 }}>
      <div style={{ background: `linear-gradient(135deg, ${C.green900} 0%, ${C.green700} 100%)`, padding: '18px 28px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', boxShadow: '0 4px 24px rgba(5,46,22,0.35)', position: 'sticky', top: 0, zIndex: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{ width: 44, height: 44, borderRadius: 12, flexShrink: 0, background: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22 }}>📝</div>
          <div>
            <div style={{ color: C.white, fontWeight: 800, fontSize: 16, letterSpacing: -0.4 }}>Crear nuevo trabajo</div>
            <div style={{ color: 'rgba(255,255,255,0.68)', fontSize: 12, marginTop: 1 }}>{taller?.nombre || 'Desarrollo de Aplicaciones'} · {taller?.periodo || '2025-2026'}</div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ background: 'rgba(250,204,21,0.18)', border: '1px solid rgba(250,204,21,0.35)', color: C.yellow300, borderRadius: 99, padding: '4px 12px', fontSize: 11, fontWeight: 700 }}>Paso {step} de {STEPS.length}</div>
          {onClose && <button type="button" onClick={onClose} style={{ background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.2)', color: C.white, borderRadius: 8, padding: '7px 14px', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>✕</button>}
        </div>
      </div>

      <div style={{ maxWidth: 820, margin: '0 auto', padding: '32px 24px 80px' }}>
        <StepBar current={step} />
        {step === 1 && <div style={{ color: C.slate500, fontSize: 13, marginBottom: 16 }}>Completa los datos basicos del trabajo.</div>}
        {step === 1 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <Card><SectionHead icon="📌" title="Informacion general" subtitle="Nombre, instrucciones y fecha de entrega" /><div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}><FInput label="Nombre del trabajo" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej: Sprint 1 - Analisis de requerimientos" /><FTextarea label="Descripcion / Instrucciones" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Describe objetivos, pasos y entregables esperados..." rows={4} /><div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}><FInput label="Fecha de entrega" required type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} /><div><FieldLabel>Fase del proyecto</FieldLabel><select value={phase} onChange={(e) => setPhase(e.target.value)} style={{ width: '100%', border: `1.5px solid ${C.slate200}`, borderRadius: 10, padding: '9px 12px', fontSize: 13, color: phase ? C.slate800 : C.slate400, background: C.slate50, outline: 'none', fontFamily: 'inherit', cursor: 'pointer' }}><option value="">Sin fase asignada</option>{PHASES.map((p) => <option key={p} value={p}>{p}</option>)}</select></div></div></div></Card>
            <Card><SectionHead icon="📦" title="Tipos de entregable" subtitle="Selecciona al menos un formato" /><div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>{DELIVERABLE_TYPES.map((dt) => { const on = delivTypes.includes(dt.id); return <button type="button" key={dt.id} onClick={() => toggleDelivType(dt.id)} style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '8px 14px', borderRadius: 10, cursor: 'pointer', border: `1.5px solid ${on ? C.green500 : C.slate200}`, background: on ? C.green50 : C.white, color: on ? C.green700 : C.slate600, fontWeight: 600, fontSize: 12 }}><span style={{ width: 16, height: 16, borderRadius: 4, background: on ? C.green500 : C.slate200, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, color: C.white }}>{on ? '✓' : ''}</span>{dt.icon} {dt.label}</button> })}</div></Card>
            <Card><SectionHead icon="📎" title="Archivos de referencia" subtitle="Plantillas y ejemplos para estudiantes" /><div onClick={() => fileRef.current?.click()} style={{ border: `2px dashed ${C.green300}`, borderRadius: 12, padding: '22px 16px', textAlign: 'center', cursor: 'pointer', background: C.green50 }}><div style={{ fontSize: 28, marginBottom: 6 }}>📁</div><div style={{ fontSize: 13, fontWeight: 700, color: C.green700 }}>Haz clic para adjuntar archivos</div><div style={{ fontSize: 11, color: C.slate400, marginTop: 3 }}>PDF, ZIP, imagenes, videos - max. 50 MB</div><input ref={fileRef} type="file" multiple onChange={addRefFiles} style={{ display: 'none' }} /></div>{refFiles.length > 0 && <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>{refFiles.map((f) => <div key={`${f.name}_${f.lastModified}`} style={{ display: 'flex', alignItems: 'center', gap: 6, background: C.green50, border: `1px solid ${C.green200}`, borderRadius: 8, padding: '5px 10px', fontSize: 11, color: C.green800 }}>📄 {f.name}<button type="button" onClick={() => setRefFiles((p) => p.filter((x) => !(x.name === f.name && x.lastModified === f.lastModified)))} style={{ background: 'none', border: 'none', cursor: 'pointer', color: C.slate400, padding: 0, fontSize: 13 }}>×</button></div>)}</div>}</Card>
            <Card><SectionHead icon="👥" title="Modalidad" subtitle="Trabajo individual o grupal" /><div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>{[{ val: false, icon: '👤', title: 'Individual', desc: 'Cada estudiante entrega por separado' }, { val: true, icon: '👥', title: 'Grupal', desc: 'Se forman grupos con roles internos' }].map((opt) => <button type="button" key={String(opt.val)} onClick={() => setIsGroup(opt.val)} style={{ padding: 16, borderRadius: 12, cursor: 'pointer', textAlign: 'left', border: `2px solid ${isGroup === opt.val ? C.green500 : C.slate200}`, background: isGroup === opt.val ? `linear-gradient(135deg,${C.green50},${C.white})` : C.white }}><div style={{ fontSize: 28, marginBottom: 8 }}>{opt.icon}</div><div style={{ fontSize: 13, fontWeight: 800, color: isGroup === opt.val ? C.green700 : C.slate700 }}>{opt.title}</div><div style={{ fontSize: 11, color: C.slate400, marginTop: 3 }}>{opt.desc}</div></button>)}</div></Card>
          </div>
        )}

        {step === 2 && (<div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>{!isGroup ? <Card style={{ textAlign: 'center', padding: '48px 24px' }}><div style={{ fontSize: 48, marginBottom: 12 }}>👤</div><div style={{ fontWeight: 800, fontSize: 15, color: C.slate700 }}>Modalidad individual</div><div style={{ color: C.slate400, fontSize: 13, marginTop: 6, maxWidth: 320, marginInline: 'auto' }}>No se requiere gestion de grupos ni roles. Puedes continuar.</div></Card> : <><>{!allAssigned && <div style={{ background: C.yellow50, border: `1.5px solid ${C.yellow300}`, borderRadius: 12, padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 10, fontSize: 12, color: C.slate700 }}><span style={{ fontSize: 18 }}>⚠️</span>Hay estudiantes sin grupo. Puedes continuar, pero se recomienda asignarlos.</div>}</><Card><div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 20 }}><SectionHead icon="🏷️" title="Grupos de proyecto" subtitle="Asigna estudiantes y roles internos" /><button type="button" onClick={addGroup} style={{ background: `linear-gradient(135deg,${C.green600},${C.green500})`, color: C.white, border: 'none', borderRadius: 10, padding: '8px 16px', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>+ Nuevo grupo</button></div><div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>{groups.map((g) => <div key={g.id} style={{ border: `1.5px solid ${C.slate200}`, borderRadius: 14, overflow: 'hidden' }}><div style={{ background: `linear-gradient(90deg,${C.green50},${C.yellow50})`, borderBottom: `1px solid ${C.slate200}`, padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 10 }}><input value={g.name} onChange={(e) => renameGroup(g.id, e.target.value)} style={{ flex: 1, border: 'none', background: 'transparent', fontSize: 13, fontWeight: 800, color: C.green800, outline: 'none' }} /><div style={{ background: C.green100, color: C.green700, borderRadius: 99, padding: '3px 10px', fontSize: 11, fontWeight: 700 }}>{g.members.length} miembro{g.members.length !== 1 ? 's' : ''}</div>{groups.length > 1 && <button type="button" onClick={() => removeGroup(g.id)} style={{ background: C.red50, border: '1px solid #fecaca', color: C.red500, borderRadius: 7, padding: '4px 8px', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}>Eliminar</button>}</div><div style={{ padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 7 }}>{MOCK_STUDENTS.map((s) => { const inThis = g.members.includes(s.id); const inOther = !inThis && studentsInAnyGroup.has(s.id); return <div key={s.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', borderRadius: 10, background: inThis ? C.green50 : inOther ? C.slate100 : C.slate50, border: `1px solid ${inThis ? C.green200 : C.slate200}`, opacity: inOther ? 0.5 : 1 }}><input type="checkbox" checked={inThis} disabled={inOther} onChange={() => !inOther && toggleMember(g.id, s.id)} style={{ width: 15, height: 15, accentColor: C.green600 }} /><Avatar initials={s.initials} size={28} color={inThis ? C.green600 : C.slate400} /><span style={{ flex: 1, fontSize: 13, fontWeight: 600, color: inOther ? C.slate400 : C.slate700 }}>{s.name}{inOther && <span style={{ fontSize: 10, color: C.slate400, marginLeft: 6 }}>(ya asignado)</span>}</span>{inThis && <select value={roles[s.id] || ''} onChange={(e) => setRole(s.id, e.target.value)} style={{ border: `1px solid ${C.green300}`, borderRadius: 8, padding: '4px 8px', fontSize: 11, color: C.green800, background: C.white }}><option value="">Asignar rol...</option>{ROLES.map((r) => <option key={r} value={r}>{r}</option>)}</select>}</div> })}</div></div>)}</div></Card></>}</div>)}

        {step === 3 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <Card><SectionHead icon="✅" title="Criterios de evaluacion" subtitle="Como se calificara este trabajo" /><FTextarea label="Describe los criterios" required value={criteria} onChange={(e) => setCriteria(e.target.value)} placeholder={'Ej:\n- Funcionalidad completa (30%)\n- Documentacion tecnica (20%)\n- Calidad de codigo (25%)\n- Presentacion (25%)'} rows={7} /><div style={{ marginTop: 16 }}><Toggle label="Permitir reentregas con historial" description="El estudiante puede volver a entregar guardando versiones anteriores" value={allowResubmit} onChange={setAllowResubmit} /></div></Card>
            <Card style={{ background: `linear-gradient(135deg,${C.green50} 0%,${C.yellow50} 100%)`, border: `1.5px solid ${C.green200}` }}><SectionHead icon="👁️" title="Vista previa" subtitle="Asi veran la tarea los estudiantes" /><div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>{[{ k: 'Nombre', v: name || '-' }, { k: 'Entrega', v: dueDate || '-' }, { k: 'Fase', v: phase || 'Sin fase' }, { k: 'Modalidad', v: isGroup ? 'Grupal' : 'Individual' }, { k: 'Entregables', v: delivTypes.length ? DELIVERABLE_TYPES.filter((d) => delivTypes.includes(d.id)).map((d) => d.label).join(', ') : '-' }, { k: 'Reentregas', v: allowResubmit ? 'Permitidas' : 'No permitidas' }].map(({ k, v }) => <div key={k} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 0', borderBottom: `1px solid ${C.slate200}` }}><span style={{ fontSize: 12, color: C.slate500, fontWeight: 600 }}>{k}</span><span style={{ fontSize: 12, color: C.slate800, fontWeight: 700 }}>{v}</span></div>)}</div></Card>
          </div>
        )}

        {step === 4 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <Card><SectionHead icon="⚙️" title="Opciones adicionales" subtitle="Comunicacion y configuracion final" /><div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}><Toggle label="Habilitar chat por tarea" description="Los estudiantes pueden enviar preguntas en esta tarea" value={chatEnabled} onChange={setChatEnabled} /><Divider /><Toggle label="Notificar estudiantes al publicar" description="Se enviara notificacion al publicar la tarea" value={notifyOnPublish} onChange={setNotifyOnPublish} /><Divider /><FInput label="Enlace al repositorio GitHub (opcional)" value={githubLink} onChange={(e) => setGithubLink(e.target.value)} placeholder="https://github.com/org/repo" /></div></Card>
            <Card style={{ background: `linear-gradient(135deg,${C.green900} 0%,${C.green700} 100%)`, border: 'none' }}><div style={{ color: C.white, fontWeight: 800, fontSize: 15, marginBottom: 16 }}>🚀 Resumen final</div><div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>{[{ k: 'Nombre', v: name || '-' }, { k: 'Entrega', v: dueDate || '-' }, { k: 'Fase', v: phase || 'Sin fase' }, { k: 'Modalidad', v: isGroup ? `Grupal (${groups.length} grupo${groups.length !== 1 ? 's' : ''})` : 'Individual' }, { k: 'Entregables', v: delivTypes.length ? `${delivTypes.length} tipo(s)` : '-' }, { k: 'Reentregas', v: allowResubmit ? 'Si' : 'No' }, { k: 'Chat', v: chatEnabled ? 'Activo' : 'No' }, { k: 'Notificacion', v: notifyOnPublish ? 'Si' : 'No' }].map(({ k, v }) => <div key={k} style={{ background: 'rgba(255,255,255,0.1)', borderRadius: 10, padding: '10px 12px' }}><div style={{ fontSize: 10, color: 'rgba(255,255,255,0.55)', fontWeight: 700, textTransform: 'uppercase' }}>{k}</div><div style={{ fontSize: 13, color: C.white, fontWeight: 700, marginTop: 3 }}>{v}</div></div>)}</div></Card>
          </div>
        )}

        {publishError && <div style={{ marginTop: 18, background: C.red50, border: `1px solid ${C.red500}`, borderRadius: 10, padding: '10px 12px', color: C.red500, fontSize: 12, fontWeight: 600 }}>{publishError}</div>}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 28 }}>
          <button type="button" onClick={() => setStep((s) => Math.max(1, s - 1))} disabled={step === 1 || publishing} style={{ background: C.white, border: `1.5px solid ${C.slate200}`, color: step === 1 ? C.slate300 : C.slate700, borderRadius: 11, padding: '10px 22px', fontSize: 13, fontWeight: 700, cursor: step === 1 ? 'default' : 'pointer' }}>← Anterior</button>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>{STEPS.map((s) => <div key={s.id} style={{ height: 8, borderRadius: 99, width: s.id === step ? 22 : 8, background: s.id === step ? C.green500 : s.id < step ? C.green300 : C.slate200 }} />)}</div>
          {step < STEPS.length ? <button type="button" onClick={() => canGoNext() && setStep((s) => s + 1)} disabled={!canGoNext() || publishing} style={{ background: canGoNext() ? `linear-gradient(135deg,${C.green700},${C.green500})` : C.slate200, color: canGoNext() ? C.white : C.slate400, border: 'none', borderRadius: 11, padding: '10px 24px', fontSize: 13, fontWeight: 700, cursor: canGoNext() ? 'pointer' : 'default' }}>Siguiente →</button> : <button type="button" onClick={handlePublish} disabled={publishing} style={{ background: `linear-gradient(135deg,${C.green800},${C.yellow500})`, color: C.white, border: 'none', borderRadius: 11, padding: '10px 28px', fontSize: 13, fontWeight: 800, cursor: publishing ? 'default' : 'pointer', opacity: publishing ? 0.8 : 1 }}>{publishing ? 'Publicando...' : '🚀 Publicar trabajo'}</button>}
        </div>
      </div>
    </div>
  )
}

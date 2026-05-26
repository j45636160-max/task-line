import { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'

const fadeInUp = {
  hidden: { opacity: 0, y: 30 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, ease: 'easeOut' }
  }
}

const storageKey = 'ipopsa_testimonials'

const defaultTestimonials = [
  {
    id: 'ana-2024',
    name: 'Ana Patricia Gomez',
    cohort: 'Egresada 2024',
    message: 'TaskLine me dio la base tecnica y humana para iniciar mi carrera profesional con confianza.'
  },
  {
    id: 'marvin-2025',
    name: 'Marvin Escobar',
    cohort: 'Estudiante Daasi',
    message: 'La combinacion de talleres practicos y acompanamiento docente me ayudo a mejorar rapido.'
  },
  {
    id: 'sofia-2023',
    name: 'Sofia Ramirez',
    cohort: 'Egresada 2023',
    message: 'Aqui encontre disciplina, comunidad y oportunidades reales para conectar con empresas.'
  }
]

export default function TestimonialSection() {
  const [testimonials, setTestimonials] = useState(defaultTestimonials)
  const [active, setActive] = useState(0)
  const [form, setForm] = useState({ name: '', cohort: '', message: '' })
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    const raw = localStorage.getItem(storageKey)
    if (!raw) return

    try {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.length > 0) {
        setTestimonials(parsed)
      }
    } catch {
      localStorage.removeItem(storageKey)
    }
  }, [])

  useEffect(() => {
    localStorage.setItem(storageKey, JSON.stringify(testimonials))
  }, [testimonials])

  useEffect(() => {
    const timer = setInterval(() => {
      setActive((prev) => (prev + 1) % testimonials.length)
    }, 5500)

    return () => clearInterval(timer)
  }, [testimonials.length])

  const current = testimonials[active]
  const previous = useMemo(
    () => testimonials[(active - 1 + testimonials.length) % testimonials.length],
    [active, testimonials]
  )
  const next = useMemo(
    () => testimonials[(active + 1) % testimonials.length],
    [active, testimonials]
  )

  const onSubmit = (event) => {
    event.preventDefault()

    if (!form.name.trim() || !form.message.trim()) {
      return
    }

    const newList = [
      ...testimonials,
      {
        id: `user-${Date.now()}`,
        name: form.name.trim(),
        cohort: form.cohort.trim() || 'Comunidad TaskLine',
        message: form.message.trim()
      }
    ]

    setTestimonials(newList)
    setActive(newList.length - 1)
    setForm({ name: '', cohort: '', message: '' })
    setSaved(true)

    setTimeout(() => setSaved(false), 2200)
  }

  return (
    <motion.section
      id="testimonios"
      className="px-6 py-14 bg-[#E4F6F3]"
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.2 }}
      variants={fadeInUp}
    >
      <div className="max-w-6xl mx-auto">
        <p className="text-xs uppercase tracking-[0.18em] text-[#C8930A]">Historias reales</p>
        <h2 className="text-3xl md:text-4xl font-semibold text-[#1C2B2A] mt-2">Testimonios</h2>

        <div className="mt-8 grid lg:grid-cols-[1.2fr_0.8fr] gap-6">
          <div className="rounded-3xl border border-[#A8E4D8] bg-[#F0F8F7] p-5 md:p-7 shadow-[0_16px_34px_rgba(26,58,42,0.10)]">
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                aria-label="Testimonio anterior"
                className="w-10 h-10 rounded-full border border-[#A8E4D8] text-[#1C2B2A] hover:bg-[#E4F6F3]"
                onClick={() => setActive((prev) => (prev - 1 + testimonials.length) % testimonials.length)}
              >
                &#10094;
              </button>
              <div className="text-xs uppercase tracking-[0.16em] text-slate-500">Carrusel</div>
              <button
                type="button"
                aria-label="Siguiente testimonio"
                className="w-10 h-10 rounded-full border border-[#A8E4D8] text-[#1C2B2A] hover:bg-[#E4F6F3]"
                onClick={() => setActive((prev) => (prev + 1) % testimonials.length)}
              >
                &#10095;
              </button>
            </div>

            <article className="mt-5 rounded-2xl bg-gradient-to-br from-[#1C2B2A] to-[#143E3A] text-white p-6 md:p-8 min-h-[250px]">
              <p className="text-lg md:text-2xl leading-snug font-medium">"{current.message}"</p>
              <div className="mt-6 flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-[#2BBFA4] text-[#1C2B2A] flex items-center justify-center font-semibold">
                  {current.name.slice(0, 1)}
                </div>
                <div>
                  <p className="font-semibold">{current.name}</p>
                  <p className="text-sm text-[#E4F6F3]">{current.cohort}</p>
                </div>
              </div>
            </article>

            <div className="mt-4 hidden md:grid grid-cols-2 gap-3">
              {[previous, next].map((item) => (
                <article key={item.id} className="rounded-xl border border-[#A8E4D8] bg-[#FAFEFE] p-3">
                  <p className="text-sm text-[#1A9D87] line-clamp-2">"{item.message}"</p>
                  <p className="text-xs text-slate-500 mt-2">{item.name}</p>
                </article>
              ))}
            </div>

            <div className="mt-4 flex items-center justify-center gap-2">
              {testimonials.map((item, index) => (
                <button
                  key={item.id}
                  aria-label={`Ver testimonio ${index + 1}`}
                  type="button"
                  onClick={() => setActive(index)}
                  className={`h-2.5 rounded-full transition-all ${index === active ? 'w-8 bg-[#1A9D87]' : 'w-2.5 bg-[#A8E4D8]'}`}
                />
              ))}
            </div>
          </div>

          <form onSubmit={onSubmit} className="rounded-3xl border border-[#A8E4D8] bg-[#F0F8F7] p-5 md:p-6 shadow-[0_16px_34px_rgba(26,58,42,0.10)]">
            <p className="text-sm font-semibold text-[#1C2B2A]">Agrega tu testimonio</p>
            <p className="text-xs text-slate-500 mt-1">Se guarda automaticamente en este navegador.</p>

            <label className="block mt-4 text-sm text-[#1C2B2A]">
              Nombre
              <input
                value={form.name}
                onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))}
                type="text"
                className="mt-1.5 w-full rounded-xl border border-[#A8E4D8] bg-[#FAFEFE] px-3 py-2.5"
                placeholder="Tu nombre"
              />
            </label>

            <label className="block mt-3 text-sm text-[#1C2B2A]">
              Carrera o rol
              <input
                value={form.cohort}
                onChange={(event) => setForm((prev) => ({ ...prev, cohort: event.target.value }))}
                type="text"
                className="mt-1.5 w-full rounded-xl border border-[#A8E4D8] bg-[#FAFEFE] px-3 py-2.5"
                placeholder="Ej: Estudiante Daasi"
              />
            </label>

            <label className="block mt-3 text-sm text-[#1C2B2A]">
              Testimonio
              <textarea
                value={form.message}
                onChange={(event) => setForm((prev) => ({ ...prev, message: event.target.value }))}
                rows={4}
                className="mt-1.5 w-full rounded-xl border border-[#A8E4D8] bg-[#FAFEFE] px-3 py-2.5 resize-none"
                placeholder="Comparte tu experiencia"
              />
            </label>

            <button
              type="submit"
              className="mt-4 w-full rounded-xl bg-[#1C2B2A] text-white py-2.5 font-semibold hover:bg-[#1C2B2A]"
            >
              Guardar testimonio
            </button>

            {saved && <p className="text-xs text-[#1A9D87] mt-2">Testimonio guardado con exito.</p>}
          </form>
        </div>
      </div>
    </motion.section>
  )
}


import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { CountUp } from 'countup.js'
import { motion, useInView } from 'framer-motion'
import EspecialidadesSection from '../components/EspecialidadesSection'
import TestimonialSection from '../components/TestimonialSection'
import FinalCtaSection from '../components/FinalCtaSection'
import { useAuth } from '../context/AuthContext'

const fadeInUp = {
  hidden: { opacity: 0, y: 30 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, ease: 'easeOut' }
  }
}

function HomeNav() {
  const { usuario } = useAuth()
  const rolLabel = usuario?.rol === 'director'
    ? 'Director'
    : usuario?.rol === 'docente'
      ? 'Docente'
      : 'Estudiante'

  return (
    <nav className="w-full px-6 py-4 bg-[#F0F8F7F0] backdrop-blur-xl border-b border-[#5CCFB8] sticky top-0 z-20">
      <div className="max-w-6xl mx-auto flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[#1A9D87] text-white flex items-center justify-center font-semibold shadow-[0_8px_20px_rgba(26,58,42,0.25)]">IP</div>
          <div>
            <p className="text-sm font-semibold leading-none">
              <span className="text-[#1A9D87]">Task</span><span className="text-[#1C2B2A]">Line</span>
            </p>
            <p className="text-[11px] text-slate-500 mt-1">Plataforma de gestion academica</p>
          </div>
        </div>
        <div className="hidden md:flex items-center gap-2 text-sm bg-[#E4F6F3] border border-[#A8E4D8] rounded-full px-2 py-1">
          <a href="#prestigio" className="px-4 py-2 rounded-full text-[#3D5250] hover:bg-[#A8E4D8] hover:text-[#1C2B2A] transition-colors">Prestigio</a>
          <a href="#oferta" className="px-4 py-2 rounded-full text-[#3D5250] hover:bg-[#A8E4D8] hover:text-[#1C2B2A] transition-colors">Oferta academica</a>
          <a href="#testimonios" className="px-4 py-2 rounded-full text-[#3D5250] hover:bg-[#A8E4D8] hover:text-[#1C2B2A] transition-colors">Testimonios</a>
          <a href="#aplicar" className="px-4 py-2 rounded-full text-[#3D5250] hover:bg-[#A8E4D8] hover:text-[#1C2B2A] transition-colors">Aplicar</a>
        </div>
        {usuario ? (
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full border border-[#A8E4D8] bg-[#FAFEFE]">
              <span className="w-7 h-7 rounded-full bg-[#1C2B2A] text-white text-xs font-semibold flex items-center justify-center">
                {(usuario?.nombre || 'U').trim().charAt(0).toUpperCase()}
              </span>
              <div className="leading-tight">
                <p className="text-[12px] font-semibold text-[#1C2B2A]">{usuario?.nombre || 'Usuario'}</p>
                <p className="text-[10px] text-slate-500">{usuario?.email || ''}</p>
              </div>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#E4F6F3] text-[#1C2B2A] border border-[#A8E4D8]">
                {rolLabel}
              </span>
            </div>
            <Link
              to="/dashboard"
              className="text-sm font-semibold px-4 py-2 rounded-full bg-[#2BBFA4] text-[#1C2B2A] hover:bg-[#1A9D87] hover:text-white transition-all duration-200 hover:-translate-y-0.5"
            >
              Dashboard
            </Link>
          </div>
        ) : (
          <a
            href="/login"
            className="text-sm font-semibold px-4 py-2 rounded-full bg-[#2BBFA4] text-[#1C2B2A] hover:bg-[#1A9D87] hover:text-white transition-all duration-200 hover:-translate-y-0.5"
          >
            Login
          </a>
        )}
      </div>
    </nav>
  )
}

function PrestigeMilestone({ endValue, suffix = '', label, year }) {
  const scopeRef = useRef(null)
  const valueRef = useRef(null)
  const isInView = useInView(scopeRef, { once: true, amount: 0.6 })

  useEffect(() => {
    if (!isInView || !valueRef.current) {
      return
    }

    const counter = new CountUp(valueRef.current, endValue, {
      duration: 1.8,
      separator: ',',
      suffix
    })

    if (!counter.error) {
      counter.start()
    }
  }, [endValue, isInView, suffix])

  return (
    <motion.div
      ref={scopeRef}
      className="relative pl-8"
      initial={{ opacity: 0, x: 20 }}
      whileInView={{ opacity: 1, x: 0 }}
      viewport={{ once: true, amount: 0.6 }}
      transition={{ duration: 0.5, ease: 'easeOut' }}
    >
      <span className="absolute left-0 top-[10px] w-3 h-3 rounded-full bg-[#1A9D87] border-2 border-[#F0F8F7]" />
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs uppercase tracking-[0.16em] text-[#C8930A]">{year}</p>
        <p className="text-2xl md:text-3xl font-semibold text-[#1C2B2A]">
          <span ref={valueRef}>0{suffix}</span>
        </p>
      </div>
      <p className="text-sm md:text-base text-[#1C2B2A] mt-1">{label}</p>
    </motion.div>
  )
}

export default function Homepage() {
  return (
    <div className="min-h-screen bg-[#F0F8F7] text-[#1C2B2A]">
      <HomeNav />

      <section className="px-6 py-14 bg-gradient-to-br from-[#1C2B2A] via-[#1C2B2A] to-[#0F1918] text-white overflow-hidden relative">
        <div className="absolute inset-0 bg-[#00000033]" />
        <div className="absolute -top-16 -right-12 w-56 h-56 rounded-full bg-[#A8E4D833] blur-3xl" />
        <div className="absolute -bottom-16 -left-12 w-56 h-56 rounded-full bg-[#F5DFA022] blur-3xl" />
        <div className="max-w-6xl mx-auto grid md:grid-cols-2 gap-10 items-center relative z-[1]">
          <div>
            <p className="text-sm uppercase tracking-[0.2em] text-[#F5DFA0]">Convocatoria 2026-2027</p>
            <h1 className="text-4xl md:text-5xl font-semibold mt-3 leading-tight">
              Formamos lideres con excelencia academica y valores solidos.
            </h1>
            <p className="text-base md:text-lg text-[#F0F8F7] mt-4">
              Nuestro politecnico se ha consolidado por su alto nivel academico, su disciplina institucional
              y su compromiso con el desarrollo profesional de cada estudiante.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <a href="#oferta" className="px-5 py-2.5 rounded-full bg-[#2BBFA4] text-[#1C2B2A] text-sm font-semibold hover:bg-[#5CCFB8] transition-colors">Ver oferta academica</a>
              <a href="#testimonios" className="px-5 py-2.5 rounded-full bg-[#FAFEFE14] border border-[#A8E4D8]/85 text-sm hover:bg-[#FAFEFE24] transition-colors">Historias reales</a>
            </div>
          </div>
          <div className="bg-[#FAFEFE14] rounded-3xl p-6 border border-[#A8E4D8]/65 backdrop-blur">
            <p className="text-sm text-[#F5DFA0]">Reconocimiento institucional</p>
            <h2 className="text-2xl font-semibold mt-2">Por que elegir nuestro politecnico</h2>
            <div className="mt-5 space-y-3">
              {[
                'Modelo educativo centrado en resultados',
                'Laboratorios y espacios de aprendizaje actualizados',
                'Acompanamiento academico constante'
              ].map((point) => (
                <div key={point} className="bg-white/15 border border-white/25 rounded-xl px-4 py-3 text-sm text-[#F0F8F7]">
                  {point}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <motion.section
        id="prestigio"
        className="px-6 py-14"
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.2 }}
        variants={fadeInUp}
      >
        <div className="max-w-6xl mx-auto grid lg:grid-cols-2 gap-10 items-start">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-[#C8930A]">Prestigio academico</p>
            <h2 className="text-3xl md:text-4xl font-semibold text-[#1C2B2A] mt-2">
              Una trayectoria que inspira confianza en estudiantes y familias.
            </h2>
            <p className="text-[#3D5250] mt-4 leading-relaxed">
              Nuestro politecnico destaca por su exigencia academica, su cultura de excelencia y sus
              resultados consistentes. Cada promocion refleja una formacion integral que combina
              conocimiento tecnico, pensamiento critico y compromiso social.
            </p>
            <p className="text-[#3D5250] mt-3 leading-relaxed">
              Mas que un centro educativo, somos una comunidad que acompana a los estudiantes para
              que construyan un futuro con bases fuertes y oportunidades reales.
            </p>
          </div>
          <div id="logros" className="relative space-y-8 py-1">
            <div className="absolute left-[5px] top-3 bottom-3 border-l border-dashed border-[#5CCFB8]" />
            <PrestigeMilestone year="Hoy" endValue={95} suffix="%" label="Satisfaccion de familias" />
            <PrestigeMilestone year="Desde 2011" endValue={15} suffix="+" label="Anios de trayectoria" />
            <PrestigeMilestone year="Comunidad" endValue={1200} suffix="+" label="Egresados formados" />
            <PrestigeMilestone year="Alianzas" endValue={40} suffix="+" label="Convenios institucionales" />
          </div>
        </div>
      </motion.section>

      <EspecialidadesSection />
      <section className="px-6 py-14 bg-[#EAF8F5] border-y border-[#C8EBE4]">
        <div className="max-w-6xl mx-auto rounded-3xl border border-[#9CDCCE] bg-white p-8 md:p-10 flex flex-col md:flex-row md:items-center md:justify-between gap-5">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-[#C8930A]">Convocatoria docente</p>
            <h3 className="mt-2 text-2xl md:text-3xl font-semibold text-[#1C2B2A]">
              Deseas empezar una carrera en nuestra institucion?
            </h3>
            <p className="mt-2 text-sm text-[#3D5250] max-w-2xl">
              Completa el formulario de aspirante a maestro con tu experiencia, certificaciones y areas de enseñanza.
            </p>
          </div>
          <Link
            to="/teacher-application"
            className="inline-flex items-center justify-center rounded-full bg-[#1A9D87] px-6 py-3 text-sm font-semibold text-white hover:bg-[#147A6B] transition-colors"
          >
            Postularme como maestro
          </Link>
        </div>
      </section>
      <TestimonialSection />
      <FinalCtaSection />

      <footer className="px-6 py-12 bg-[#1C2B2A] text-[#E4F6F3]">
        <div className="max-w-6xl mx-auto grid md:grid-cols-3 gap-8">
          <div>
            <p className="text-sm uppercase tracking-[0.2em] text-[#F5DFA0]">TaskLine</p>
            <p className="text-sm mt-3 text-[#A8E4D8]">
              Formamos profesionales tecnicos con excelencia academica, disciplina y compromiso social.
            </p>
          </div>
          <div>
            <p className="font-semibold">Contacto</p>
            <p className="text-sm mt-2 text-[#A8E4D8]">Av. Innovacion 120, Santa Ana</p>
            <p className="text-sm text-[#A8E4D8]">admisiones@ipopsa.edu</p>
            <p className="text-sm text-[#A8E4D8]">+503 2222-3344</p>
          </div>
          <div>
            <p className="font-semibold">Enlaces rapidos</p>
            <div className="mt-2 space-y-1 text-sm text-[#A8E4D8]">
              <a className="block hover:text-[#5CCFB8] transition-colors" href="#prestigio">Prestigio academico</a>
              <a className="block hover:text-[#5CCFB8] transition-colors" href="#oferta">Oferta academica</a>
              <a className="block hover:text-[#5CCFB8] transition-colors" href="#testimonios">Testimonios</a>
            </div>
          </div>
        </div>
        <div className="max-w-6xl mx-auto border-t border-[#3D5250] mt-8 pt-5 text-xs text-[#8FADA9]">
          (c) 2026 TaskLine. Todos los derechos reservados.
        </div>
      </footer>
    </div>
  )
}




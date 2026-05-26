import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import programacionImg from '../assets/especialidad-programacion.jpg'
import electricidadImg from '../assets/especialidad-electricidad.jpg'
import contabilidadImg from '../assets/especialidad-contabilidad.jpg'
import redesImg from '../assets/especialidad-redes.jpg'
import musicaImg from '../assets/especialidad-musica.jpg'
import visualesImg from '../assets/especialidad-visuales.jpg'
import refrigeracionImg from '../assets/especialidad-refrigeracion.jpg'
import graficaImg from '../assets/especialidad-grafica.jpg'
import electronicaImg from '../assets/especialidad-electronica.jpg'

const fadeInUp = {
  hidden: { opacity: 0, y: 30 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, ease: 'easeOut' }
  }
}

const programs = [
  {
    name: 'Programacion',
    description: 'Formacion tecnica para crear, gestionar y optimizar soluciones digitales.',
    focus: 'Enfoque: Software, analisis de datos y gestion de proyectos',
    badge: 'Inscripcion abierta',
    image: programacionImg,
  },
  {
    name: 'Contabilidad',
    description: 'Gestion financiera y control contable con enfoque profesional aplicado.',
    focus: 'Enfoque: Finanzas corporativas, auditoria y analitica contable',
    badge: 'Alta demanda',
    image: contabilidadImg,
  },
  {
    name: 'Visuales',
    description: 'Desarrollo de habilidades artisticas y tecnicas en artes visuales y diseno.',
    focus: 'Enfoque: Diseno grafico, ilustracion y produccion visual',
    badge: 'Disponible',
    image: visualesImg,
  },
  {
    name: 'Electricidad',
    description: 'Formacion en instalaciones electricas, sistemas de potencia y mantenimiento.',
    focus: 'Enfoque: Instalaciones residenciales, industriales y automatizacion',
    badge: 'Disponible',
    image: electricidadImg,
  },
  {
    name: 'Musica',
    description: 'Educacion musical integral con enfoque en teoria, practica e interpretacion.',
    focus: 'Enfoque: Teoria musical, instrumentos y produccion',
    badge: 'Disponible',
    image: musicaImg,
  },
  {
    name: 'Redes',
    description: 'Configuracion, administracion y seguridad de redes informaticas.',
    focus: 'Enfoque: Infraestructura, ciberseguridad y soporte tecnico',
    badge: 'Alta demanda',
    image: redesImg,
  },
  {
    name: 'Refrigeracion',
    description: 'Tecnicas de instalacion y mantenimiento de sistemas de refrigeracion y climatizacion.',
    focus: 'Enfoque: Aires acondicionados, camaras frias y sistemas HVAC',
    badge: 'Disponible',
    image: refrigeracionImg,
  },
  {
    name: 'Grafica',
    description: 'Produccion de materiales impresos y digitales con herramientas de diseno profesional.',
    focus: 'Enfoque: Diseno editorial, publicidad y produccion grafica',
    badge: 'Disponible',
    image: graficaImg,
  },
  {
    name: 'Electronica',
    description: 'Analisis, diseno y mantenimiento de circuitos y sistemas electronicos.',
    focus: 'Enfoque: Circuitos, microcontroladores y automatizacion',
    badge: 'Disponible',
    image: electronicaImg,
  }
]

export default function EspecialidadesSection() {
  const [active, setActive] = useState(0)

  useEffect(() => {
    const timer = setInterval(() => {
      setActive((prev) => (prev + 1) % programs.length)
    }, 5000)

    return () => clearInterval(timer)
  }, [])

  const current = programs[active]

  return (
    <motion.section
      id="oferta"
      className="px-6 py-14"
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.2 }}
      variants={fadeInUp}
    >
      <div className="max-w-6xl mx-auto">
        <p className="text-xs uppercase tracking-[0.18em] text-[#C8930A]">Oferta academica</p>
        <h2 className="text-3xl md:text-4xl font-semibold text-[#1C2B2A] mt-2">Especialidades</h2>

        <article className="mt-8 rounded-[28px] border border-[#A8E4D8] bg-gradient-to-br from-[#E4F6F3] via-[#F0F8F7] to-[#E4F6F3] p-6 md:p-8 shadow-[0_16px_40px_rgba(26,58,42,0.10)] relative overflow-hidden">
          <div className="absolute -top-14 -right-16 w-52 h-52 rounded-full bg-[#C8930A22] blur-3xl" />

          <div className="grid lg:grid-cols-[1.2fr_0.8fr] gap-6 items-stretch relative z-[1]">
            <div className="rounded-3xl bg-gradient-to-br from-[#245A55] via-[#1F4E49] to-[#1C2B2A] text-white p-6 md:p-7 relative">
              <span className="inline-flex px-3 py-1 rounded-full text-xs uppercase tracking-[0.14em] bg-[#C8930A] text-[#1C2B2A] font-semibold">
                {current.badge}
              </span>
              <h3 className="text-2xl md:text-3xl font-semibold mt-4 leading-tight max-w-xl">{current.name}</h3>
              <p className="text-[#E4F6F3] mt-3 max-w-2xl">{current.description}</p>
              <p className="text-sm text-[#F5DFA0] mt-3">{current.focus}</p>

              <div className="mt-6 rounded-2xl border border-white/20 bg-white/10 p-4 max-w-2xl">
                <p className="text-xs uppercase tracking-[0.16em] text-[#F5DFA0]">Card de muestra</p>
                {current.image ? (
                  <img
                    src={current.image}
                    alt={`Especialidad ${current.name}`}
                    className="mt-3 rounded-xl border border-white/20 h-52 md:h-64 w-full object-cover"
                  />
                ) : (
                  <div className="mt-3 rounded-xl bg-white/20 border border-white/20 h-52 md:h-64 flex items-center justify-center text-sm text-white/90">
                    Espacio para foto de la especialidad
                  </div>
                )}
              </div>

              <div className="absolute -right-3 -top-3 w-24 h-24 rounded-full bg-[#F0F8F7] border-4 border-[#1C2B2A] shadow-lg flex items-center justify-center text-center px-3">
                <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#1C2B2A]">Foto encargado</span>
              </div>
            </div>

            <div className="bg-[#F0F8F7] rounded-3xl border border-[#A8E4D8] p-4 md:p-5">
              
              <div className="mt-4 space-y-2 max-h-[380px] overflow-y-auto pr-1">
                {programs.map((program, index) => (
                  <button
                    key={program.name}
                    type="button"
                    onClick={() => setActive(index)}
                    className={`w-full text-left rounded-2xl border px-4 py-3 transition-all ${
                      index === active
                        ? 'border-[#1A9D87] bg-[#F0F8F7] shadow-[0_10px_20px_rgba(45,125,79,0.18)]'
                        : 'border-[#A8E4D8] hover:border-[#5CCFB8] bg-[#FAFEFE]'
                    }`}
                  >
                    <p className="text-sm font-semibold text-[#1C2B2A] leading-snug">{program.name}</p>
                    <p className="text-xs text-[#3D5250] mt-1">{program.badge}</p>
                  </button>
                ))}
              </div>
              <div className="mt-4 flex items-center gap-1.5 justify-center flex-wrap">
                {programs.map((program, index) => (
                  <button
                    key={`${program.name}-dot`}
                    type="button"
                    aria-label={`Ir a ${program.name}`}
                    onClick={() => setActive(index)}
                    className={`h-2 rounded-full transition-all ${index === active ? 'w-6 bg-[#1A9D87]' : 'w-2 bg-[#A8E4D8]'}`}
                  />
                ))}
              </div>
            </div>
          </div>
        </article>
      </div>
    </motion.section>
  )
}


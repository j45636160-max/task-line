import { motion } from 'framer-motion'

const fadeInUp = {
  hidden: { opacity: 0, y: 30 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, ease: 'easeOut' }
  }
}

const featured = {
  category: 'Evento principal',
  title: 'Expo innovacion 2026: proyectos tecnicos con impacto social',
  date: '20 abril 2026',
  summary: 'Estudiantes presentan soluciones reales en software, finanzas y gestion empresarial con mentoria de expertos.'
}

const highlights = [
  {
    category: 'Institucional',
    title: 'Nuevo convenio de pasantias con empresas aliadas',
    date: '16 abril 2026'
  },
  {
    category: 'Academico',
    title: 'Bootcamp de refuerzo para nuevos postulantes',
    date: '12 abril 2026'
  }
]

const timeline = [
  '05 abril: Taller de habilidades blandas para primer ingreso',
  '10 abril: Feria de oportunidades de becas internas',
  '15 abril: Jornada de orientacion para familias',
  '20 abril: Expo innovacion 2026'
]

export default function NewsEventsSection() {
  return (
    <motion.section
      className="px-6 py-14"
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.2 }}
      variants={fadeInUp}
    >
      <div className="max-w-6xl mx-auto">
        <p className="text-xs uppercase tracking-[0.18em] text-[#C8930A]">Actualidad TaskLine</p>
        <h2 className="text-3xl md:text-4xl font-semibold text-[#1C2B2A] mt-2">Noticias y eventos</h2>

        <div className="mt-8 grid lg:grid-cols-[1.2fr_0.8fr] gap-5">
          <article className="rounded-3xl bg-gradient-to-br from-[#1C2B2A] to-[#1C2B2A] text-white p-7 shadow-[0_20px_40px_rgba(26,58,42,0.25)]">
            <span className="inline-flex px-2.5 py-1 text-xs font-semibold uppercase tracking-[0.08em] bg-[#F5DFA0] text-[#C8930A] rounded-full">
              {featured.category}
            </span>
            <h3 className="text-2xl md:text-3xl font-semibold mt-4 leading-tight">{featured.title}</h3>
            <p className="text-[#E4F6F3] mt-3">{featured.summary}</p>
            <p className="text-sm text-[#F5DFA0] mt-5">{featured.date}</p>
          </article>

          <div className="space-y-5">
            {highlights.map((item) => (
              <article
                key={item.title}
                className="bg-white rounded-2xl p-5 border border-[#E4F6F3] shadow-[0_12px_24px_rgba(15,23,42,0.07)]"
              >
                <span className="inline-flex px-2.5 py-1 text-xs font-semibold uppercase tracking-[0.08em] bg-[#F5DFA0] text-[#C8930A] rounded-full">
                  {item.category}
                </span>
                <h3 className="text-lg font-semibold text-[#1C2B2A] mt-3">{item.title}</h3>
                <p className="text-sm text-[#3D5250] mt-2">{item.date}</p>
              </article>
            ))}
          </div>
        </div>

        <div className="mt-6 rounded-2xl border border-[#E4F6F3] bg-white p-5">
          <p className="text-sm font-semibold text-[#1C2B2A]">Agenda rapida</p>
          <div className="mt-4 grid md:grid-cols-2 gap-3">
            {timeline.map((item) => (
              <div key={item} className="rounded-xl bg-[#F0F8F7] border border-[#E4F6F3] px-4 py-3 text-sm text-[#1A9D87]">
                {item}
              </div>
            ))}
          </div>
        </div>
      </div>
    </motion.section>
  )
}


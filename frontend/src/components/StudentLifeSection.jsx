import { motion } from 'framer-motion'

const fadeInUp = {
  hidden: { opacity: 0, y: 30 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, ease: 'easeOut' }
  }
}

const galleryItems = [
  {
    title: 'Actividades culturales',
    description: 'Festivales artistico-culturales que fortalecen creatividad y pertenencia.',
    color: 'from-[#1A9D87] to-[#1A9D87]'
  },
  {
    title: 'Laboratorio en accion',
    description: 'Sesiones practicas semanales con proyectos reales y tutorias tecnicas.',
    color: 'from-[#3D5250] to-[#1A9D87]'
  },
  {
    title: 'Encuentros deportivos',
    description: 'Torneos internos para impulsar disciplina, salud y trabajo en equipo.',
    color: 'from-[#3D5250] to-[#C8930A]'
  }
]

export default function StudentLifeSection() {
  return (
    <motion.section
      className="px-6 py-14"
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.2 }}
      variants={fadeInUp}
    >
      <div className="max-w-6xl mx-auto">
        <p className="text-xs uppercase tracking-[0.18em] text-[#C8930A]">Comunidad</p>
        <h2 className="text-3xl md:text-4xl font-semibold text-[#1C2B2A] mt-2">Vida estudiantil</h2>

        <div className="grid md:grid-cols-3 gap-5 mt-8">
          {galleryItems.map((item) => (
            <article
              key={item.title}
              className={`rounded-3xl overflow-hidden min-h-[240px] bg-gradient-to-br ${item.color} p-6 text-white shadow-[0_20px_40px_rgba(15,23,42,0.15)]`}
            >
              <div className="w-10 h-10 rounded-full bg-white/25 flex items-center justify-center text-lg">+</div>
              <h3 className="text-xl font-semibold mt-6">{item.title}</h3>
              <p className="text-sm text-white/90 mt-2 leading-relaxed">{item.description}</p>
            </article>
          ))}
        </div>

        <div className="mt-7 flex justify-center">
          <button
            type="button"
            className="px-7 py-3 rounded-full bg-[#1C2B2A] text-white font-semibold text-sm hover:bg-[#1C2B2A] shadow-[0_10px_24px_rgba(26,58,42,0.3)]"
          >
            Ver mas sobre vida estudiantil
          </button>
        </div>
      </div>
    </motion.section>
  )
}


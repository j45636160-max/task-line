import { motion } from 'framer-motion'

const fadeInUp = {
  hidden: { opacity: 0, y: 30 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, ease: 'easeOut' }
  }
}

export default function FinalCtaSection() {
  return (
    <motion.section
      id="aplicar"
      className="px-6 pb-16"
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.2 }}
      variants={fadeInUp}
    >
      <div
        className="max-w-6xl mx-auto rounded-3xl bg-gradient-to-br from-[#1C2B2A] via-[#143E3A] to-[#1C2B2A] text-white p-10 md:p-12 border border-[#5CCFB8]/50"
        style={{ boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}
      >
        <p className="text-[#F5DFA0] uppercase tracking-[0.24em] text-xs font-semibold">Admision 2026-2027</p>
        <h3 className="text-3xl md:text-5xl font-semibold mt-3 leading-tight">
          Inicia hoy tu camino academico en TaskLine.
        </h3>
        <p className="text-[#F0F8F7] mt-4 max-w-2xl">
          Da el siguiente paso para formar parte de una institucion reconocida por su excelencia.
          Completa tu solicitud y comienza tu proceso de admision.
        </p>
        <a
          href="/admission-form"
          className="inline-flex mt-7 px-6 py-3 rounded-xl bg-[#F5DFA0] text-[#1C2B2A] font-semibold text-sm hover:bg-[#C8930A] transition-colors duration-200"
        >
          Ir al formulario de aplicacion
        </a>
      </div>
    </motion.section>
  )
}


import { motion } from 'framer-motion'

const fadeInUp = {
  hidden: { opacity: 0, y: 30 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, ease: 'easeOut' }
  }
}

const stepsStagger = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.15
    }
  }
}

const stepItem = {
  hidden: { opacity: 0, y: 30 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, ease: 'easeOut' }
  }
}

const steps = [
  'Completa tu solicitud',
  'Entrevista academica',
  'Confirmacion e ingreso'
]

export default function AdmissionProcessSection() {
  return (
    <motion.section
      className="px-6 py-14"
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.2 }}
      variants={fadeInUp}
    >
      <div className="max-w-6xl mx-auto">
        <p className="text-xs uppercase tracking-[0.18em] text-[#C8930A]">Ingreso TaskLine</p>
        <h2 className="text-3xl md:text-4xl font-semibold text-[#1C2B2A] mt-2">Proceso de admision</h2>

        <div className="relative mt-10">
          <div className="hidden md:block absolute top-5 left-[12%] right-[12%] border-t border-dashed border-[#C8930A]" />

          <motion.div className="grid md:grid-cols-3 gap-8" variants={stepsStagger}>
            {steps.map((step, index) => (
              <motion.div key={step} variants={stepItem} className="text-center relative z-[1]">
                <div className="w-10 h-10 mx-auto rounded-full bg-[#1A9D87] text-white font-semibold flex items-center justify-center">
                  {index + 1}
                </div>
                <p className="mt-4 text-base font-medium text-[#1C2B2A]">{step}</p>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </div>
    </motion.section>
  )
}


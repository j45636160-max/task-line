import { RF_SECTIONS } from './shared/constants'
import { btn, card } from './shared/styles'

export default function WorkspaceSidebar({ activeSection, setActiveSection }) {
  return (
    <div style={{ ...card(), position: 'sticky', top: 20 }}>
      <h3 style={{ margin: 0, color: '#1E293B' }}>Espacios RF</h3>
      <p style={{ margin: '6px 0 10px', color: '#64748B', fontSize: 13 }}>Cada bloque se gestiona por separado.</p>
      <div style={{ display: 'grid', gap: 6 }}>
        {RF_SECTIONS.map((section) => (
          <button
            key={section.id}
            onClick={() => setActiveSection(section.id)}
            style={btn(activeSection === section.id)}
          >
            {section.label}
          </button>
        ))}
      </div>
    </div>
  )
}

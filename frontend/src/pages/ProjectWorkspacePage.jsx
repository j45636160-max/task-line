import { useMemo } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import ProjectPhasesView from './ProjectPhasesView'
import { useAuth } from '../context/AuthContext'
import { RF_SECTIONS } from './projectWorkspace/shared/constants'

export default function ProjectWorkspacePage() {
  const { usuario } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const { id, section } = useParams()

  const safeSection = useMemo(() => {
    const found = RF_SECTIONS.find((item) => item.id === section)
    return found?.id || 'fases_kanban'
  }, [section])

  const stateProject = location.state?.project || null
  const fallbackProject = {
    id: Number.parseInt(id, 10) || id,
    assignmentId: Number.parseInt(id, 10) || id,
    title: stateProject?.title || 'Proyecto',
    description: stateProject?.description || 'Vista de workspace del proyecto.',
  }

  const project = stateProject ? { ...fallbackProject, ...stateProject } : fallbackProject

  return (
    <ProjectPhasesView
      project={project}
      usuario={usuario}
      initialSection={safeSection}
      onSectionChange={(nextSection) => {
        if (!nextSection || nextSection === safeSection) return
        navigate(`/proyectos/workspace/${id}/${nextSection}`, { replace: true, state: { project } })
      }}
      onBack={() => navigate(-1)}
    />
  )
}

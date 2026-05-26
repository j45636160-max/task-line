import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import Login from './pages/Login'
import Register from './pages/Register'
import StudentView from './pages/StudentView'
import TeacherView from './pages/TeacherView'
import Homepage from './pages/Homepage'
import AdmissionForm from './pages/AdmissionForm'
import Ubicacion from './pages/Ubicacion'
import CatalogoProyectos from './pages/proyectos/CatalogoProyectos'
import CrearProyecto from './pages/proyectos/CrearProyecto'
import DetalleProyecto from './pages/proyectos/DetalleProyecto'
import PlanificacionFases from './pages/fases/PlanificacionFases'
import TeacherApplicationForm from './pages/TeacherApplicationForm'
import ProjectWorkspacePage from './pages/ProjectWorkspacePage'
import Planeacion from './pages/Planeacion'
import Tareas from './pages/Tareas'
import Cronograma from './pages/Cronograma'
import Incidencias from './pages/Incidencias'
import Versiones from './pages/Versiones'
import Evidencias from './pages/Evidencias'
import Bitacora from './pages/Bitacora'
import Rubricas from './pages/Rubricas'
import Calificaciones from './pages/Calificaciones'
import Retroalimentacion from './pages/Retroalimentacion'
import Asistencia from './pages/Asistencia'
import Mensajes from './pages/Mensajes'
import Repositorio from './pages/Repositorio'
import Indicadores from './pages/Indicadores'
import Galeria from './pages/Galeria'
import Exportar from './pages/Exportar'
import Historial from './pages/Historial'

function RutaProtegida({ children }) {
  const { usuario, cargando } = useAuth()

  if (cargando) return (
    <div className="flex items-center justify-center min-h-screen bg-[#1C2B2A]">
      <p className="text-[#E4F6F3]">Cargando...</p>
    </div>
  )

  return usuario ? children : <Navigate to="/login" />
}

function RutaDocente({ children }) {
  const { usuario, cargando } = useAuth()
  if (cargando) return (
    <div className="flex items-center justify-center min-h-screen bg-[#1C2B2A]">
      <p className="text-[#E4F6F3]">Cargando...</p>
    </div>
  )
  const esDocente = usuario?.rol === 'docente' || usuario?.rol === 'director'
  return esDocente ? children : <Navigate to="/dashboard" />
}

function Dashboard() {
  const { usuario } = useAuth()
  const esDocente = usuario?.rol === 'docente' || usuario?.rol === 'director'
  return esDocente ? <TeacherView /> : <StudentView />
}

function RutaDirector({ children }) {
  const { usuario, cargando } = useAuth()
  if (cargando) return (
    <div className="flex items-center justify-center min-h-screen bg-[#1C2B2A]">
      <p className="text-[#E4F6F3]">Cargando...</p>
    </div>
  )
  const esDirector = usuario?.rol === 'director'
  return esDirector ? children : <Navigate to="/dashboard" />
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/ubicacion" element={<Ubicacion />} />
          <Route path="/dashboard" element={
            <RutaProtegida>
              <Dashboard />
            </RutaProtegida>
          } />
          <Route path="/teacher" element={
            <RutaDocente>
              <TeacherView />
            </RutaDocente>
          } />
          <Route path="/proyectos" element={
            <RutaProtegida>
              <CatalogoProyectos />
            </RutaProtegida>
          } />
          <Route path="/proyectos/nuevo" element={
            <RutaProtegida>
              <CrearProyecto />
            </RutaProtegida>
          } />
          <Route path="/proyectos/:id" element={
            <RutaProtegida>
              <DetalleProyecto />
            </RutaProtegida>
          } />
          <Route path="/proyectos/workspace/:id/:section" element={
            <RutaProtegida>
              <ProjectWorkspacePage />
            </RutaProtegida>
          } />
          <Route path="/fases" element={
            <RutaProtegida>
              <PlanificacionFases />
            </RutaProtegida>
          } />
          <Route path="/home" element={<Homepage />} />
          <Route path="/homepage" element={<Homepage />} />
          <Route path="/admission-form" element={<AdmissionForm />} />
          <Route path="/teacher-application" element={<TeacherApplicationForm />} />
          <Route path="/planeacion" element={<RutaProtegida><Planeacion /></RutaProtegida>} />
          <Route path="/tareas" element={<RutaProtegida><Tareas /></RutaProtegida>} />
          <Route path="/cronograma" element={<RutaProtegida><Cronograma /></RutaProtegida>} />
          <Route path="/incidencias" element={<RutaProtegida><Incidencias /></RutaProtegida>} />
          <Route path="/versiones" element={<RutaProtegida><Versiones /></RutaProtegida>} />
          <Route path="/evidencias" element={<RutaProtegida><Evidencias /></RutaProtegida>} />
          <Route path="/bitacora" element={<RutaProtegida><Bitacora /></RutaProtegida>} />
          <Route path="/rubricas" element={<RutaProtegida><Rubricas /></RutaProtegida>} />
          <Route path="/calificaciones" element={<RutaProtegida><Calificaciones /></RutaProtegida>} />
          <Route path="/retroalimentacion" element={<RutaProtegida><Retroalimentacion /></RutaProtegida>} />
          <Route path="/asistencia" element={<RutaProtegida><Asistencia /></RutaProtegida>} />
          <Route path="/mensajes" element={<RutaProtegida><Mensajes /></RutaProtegida>} />
          <Route path="/repositorio" element={<RutaProtegida><Repositorio /></RutaProtegida>} />
          <Route path="/indicadores" element={<RutaProtegida><Indicadores /></RutaProtegida>} />
          <Route path="/galeria" element={<RutaProtegida><Galeria /></RutaProtegida>} />
          <Route path="/exportar" element={<RutaDirector><Exportar /></RutaDirector>} />
          <Route path="/historial" element={<RutaDirector><Historial /></RutaDirector>} />
          <Route path="/" element={<Homepage />} />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}

export default App


import { Navigate, useLocation } from 'react-router-dom'

export default function Versiones() {
  const location = useLocation()
  return <Navigate to="/retroalimentacion" replace state={{ ...(location.state || {}), initialTab: 'versiones' }} />
}

/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState } from 'react'
import { getUserAvatarUrl, odooLogin, odooRegister } from '../api/odoo'

const authFallback = {
  usuario: null,
  login: async () => null,
  register: async () => null,
  logout: () => {},
  cargando: false,
  refreshAvatar: () => {},
}

const AuthContext = createContext(authFallback)

export function AuthProvider({ children }) {
  const hydrateUser = (rawUser) => {
    if (!rawUser) return null
    const version = rawUser.avatarVersion || Date.now()
    return {
      ...rawUser,
      avatarVersion: version,
      fotoUrl: rawUser.fotoUrl || getUserAvatarUrl(rawUser.id, version),
    }
  }

  const [usuario, setUsuario] = useState(() => {
    try {
      const usuarioGuardado = localStorage.getItem('usuario')
      return usuarioGuardado ? hydrateUser(JSON.parse(usuarioGuardado)) : null
    } catch {
      localStorage.removeItem('usuario')
      return null
    }
  })
  const [cargando] = useState(false)

  const guardarUsuario = (user) => {
    const hydrated = hydrateUser(user)
    localStorage.setItem('usuario', JSON.stringify(hydrated))
    setUsuario(hydrated)
    return hydrated
  }

  const login = async (credentials) => {
    const result = await odooLogin(credentials)
    const usuarioNuevo = {
      id: result.id,
      nombre: result.nombre,
      email: result.email,
      rol: result.rol || 'estudiante',
      codigoUnico: result.codigo_unico || null,
      fechaNacimiento: result.fecha_nacimiento || null,
      telefono: result.telefono || '',
      avatarVersion: Date.now(),
      fotoUrl: result.avatar_url || getUserAvatarUrl(result.id, Date.now()),
    }
    return guardarUsuario(usuarioNuevo)
  }

  const register = async (datos) => {
    const result = await odooRegister(datos)
    const usuarioNuevo = {
      id: result,
      nombre: datos.nombreCompleto,
      email: datos.email,
      rol: datos.rol,
      codigoUnico: datos.codigoAsignado || datos.codigoUnico || null,
      fechaNacimiento: datos.fechaNacimiento || null,
      avatarVersion: Date.now(),
      fotoUrl: getUserAvatarUrl(result, Date.now()),
    }
    return guardarUsuario(usuarioNuevo)
  }

  const refreshAvatar = () => {
    if (!usuario?.id) return
    const version = Date.now()
    guardarUsuario({
      ...usuario,
      avatarVersion: version,
      fotoUrl: getUserAvatarUrl(usuario.id, version),
    })
  }

  const logout = () => {
    localStorage.removeItem('usuario')
    setUsuario(null)
  }

  const esDirector = usuario?.rol === 'director'
  const esDocente = usuario?.rol === 'docente' || esDirector
  const esEstudiante = usuario?.rol === 'estudiante'

  return (
    <AuthContext.Provider value={{ usuario, login, register, logout, cargando, refreshAvatar, esDirector, esDocente, esEstudiante }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext) || authFallback
}

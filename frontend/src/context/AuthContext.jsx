import { useEffect, useState } from 'react'
import { api } from '../lib/api.js'
import {
  clearSession,
  getDashboardPath,
  getTokenExpiryMs,
  loadSession,
  saveSession,
} from '../lib/authStorage.js'
import { AuthContext } from './AuthContext.js'

export function AuthProvider({ children }) {
  const initialSession = loadSession()
  const [user, setUser] = useState(initialSession?.user ?? null)
  const [token, setToken] = useState(initialSession?.token ?? '')

  const persistSession = (session, rememberMe = true) => {
    saveSession(session, rememberMe)
    setUser(session.user)
    setToken(session.token)
  }

  useEffect(() => {
    const handleExpired = () => {
      clearSession()
      setUser(null)
      setToken('')
    }

    window.addEventListener('auth:session-expired', handleExpired)

    if (!token) {
      return () => window.removeEventListener('auth:session-expired', handleExpired)
    }

    const expiryMs = getTokenExpiryMs(token)
    if (!expiryMs) {
      return () => window.removeEventListener('auth:session-expired', handleExpired)
    }

    const msUntilExpiry = expiryMs - Date.now()
    if (msUntilExpiry <= 0) {
      handleExpired()
      return () => window.removeEventListener('auth:session-expired', handleExpired)
    }

    // Clamp to max 32-bit signed int (~24.8 days) so setTimeout never overflows
    const timeoutId = setTimeout(handleExpired, Math.min(msUntilExpiry, 2147483647))

    return () => {
      clearTimeout(timeoutId)
      window.removeEventListener('auth:session-expired', handleExpired)
    }
  }, [token])

  const login = async ({ email, password, rememberMe }) => {
    const response = await api.post('/auth/login', { email, password })
    if (response.data.require2FA) {
      return response.data
    }
    persistSession(response.data, rememberMe)
    return response.data
  }

  const verify2FALogin = async ({ challenge, code, rememberMe }) => {
    const response = await api.post('/auth/verify-2fa', { challenge, code })
    persistSession(response.data, rememberMe)
    return response.data
  }

  const register = async (payload, rememberMe = true) => {
    const response = await api.post('/auth/register', payload)
    return response.data
  }

  const verifyRegistration = async ({ registrationId, otp }, rememberMe = true) => {
    const response = await api.post('/auth/register/verify', { registrationId, otp })
    persistSession(response.data, rememberMe)
    return response.data
  }

  const logout = async () => {
    try {
      await api.post('/auth/logout')
    } finally {
      clearSession()
      setUser(null)
      setToken('')
    }
  }

  const refreshProfile = async () => {
    const response = await api.get('/profile')
    setUser((currentUser) => ({ ...currentUser, ...response.data.user }))
    return response.data
  }

  const updateProfile = async (payload) => {
    const response = await api.put('/profile', payload)
    setUser((currentUser) => ({ ...currentUser, ...response.data.user }))
    return response.data
  }

  const changePassword = async (payload) => {
    const response = await api.put('/profile/change-password', payload)
    return response.data
  }

  const value = {
    user,
    token,
    loading: false,
    isAuthenticated: Boolean(user && token),
    login,
    register,
    verifyRegistration,
    logout,
    refreshProfile,
    updateProfile,
    changePassword,
    verify2FALogin,
    getDashboardPath,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

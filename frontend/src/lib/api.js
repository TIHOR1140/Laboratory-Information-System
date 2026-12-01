import axios from 'axios'
import { clearSession } from './authStorage.js'

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('lis_auth_token') || sessionStorage.getItem('lis_auth_token')

  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }

  return config
})

const AUTH_ENDPOINTS = [
  '/auth/login',
  '/auth/verify-2fa',
  '/auth/register',
  '/auth/register/verify',
  '/auth/forgot-password',
  '/auth/reset-password',
]

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status
    const url = error?.config?.url || ''
    const isAuthRequest = AUTH_ENDPOINTS.some((path) => url.includes(path))
    const hasToken = Boolean(
      localStorage.getItem('lis_auth_token') || sessionStorage.getItem('lis_auth_token')
    )

    if (status === 401 && hasToken && !isAuthRequest) {
      clearSession()
      window.dispatchEvent(new Event('auth:session-expired'))
    }

    return Promise.reject(error)
  }
)
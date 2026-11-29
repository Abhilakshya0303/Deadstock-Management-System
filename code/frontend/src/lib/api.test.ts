import { describe, expect, it } from 'vitest'
import { ApiError, apiUrl, resolveApiBaseUrl } from './api'

describe('API URL configuration', () => {
  it('uses localhost only for development and trims configured URLs', () => {
    expect(resolveApiBaseUrl(undefined, true)).toBe('http://localhost:4000')
    expect(resolveApiBaseUrl(' https://api.example.test/ ', false)).toBe('https://api.example.test')
  })

  it('does not fall back to localhost in production when the API URL is missing', () => {
    expect(resolveApiBaseUrl(undefined, false)).toBe('')
    expect(() => apiUrl('/api/health', '')).toThrowError(ApiError)
    expect(() => apiUrl('/api/health', '')).toThrow('API URL is not configured')
  })
})

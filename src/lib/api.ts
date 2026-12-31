const configuredApiOrigin = import.meta.env.VITE_API_URL?.trim()

if (import.meta.env.PROD && !configuredApiOrigin) {
  throw new Error('VITE_API_URL must be set to the HTTPS backend origin for production builds.')
}

export const API_ORIGIN = (configuredApiOrigin || 'http://localhost:5000').replace(/\/+$/, '')

let parsedApiOrigin: URL
try {
  parsedApiOrigin = new URL(API_ORIGIN)
} catch {
  throw new Error('VITE_API_URL must be a valid backend origin, such as https://api.example.com.')
}

if (
  (parsedApiOrigin.protocol !== 'https:' && parsedApiOrigin.protocol !== 'http:') ||
  parsedApiOrigin.pathname !== '/' ||
  parsedApiOrigin.search ||
  parsedApiOrigin.hash ||
  parsedApiOrigin.username ||
  parsedApiOrigin.password ||
  (import.meta.env.PROD && parsedApiOrigin.protocol !== 'https:')
) {
  throw new Error('VITE_API_URL must be an origin only, and production origins must use HTTPS.')
}

export const API_BASE_URL = `${API_ORIGIN}/api/v1`

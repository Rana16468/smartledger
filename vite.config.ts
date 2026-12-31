import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ command, mode }) => {
  if (command === 'build') {
    const apiOrigin = loadEnv(mode, process.cwd(), 'VITE_').VITE_API_URL?.trim()
    let apiUrl: URL | undefined

    try {
      if (apiOrigin) apiUrl = new URL(apiOrigin)
    } catch {
      throw new Error('VITE_API_URL must be a valid HTTPS backend origin, such as https://api.example.com.')
    }

    if (
      !apiUrl ||
      apiUrl.protocol !== 'https:' ||
      apiUrl.pathname !== '/' ||
      apiUrl.search ||
      apiUrl.hash ||
      apiUrl.username ||
      apiUrl.password
    ) {
      throw new Error('Production builds require VITE_API_URL to be an HTTPS origin only.')
    }
  }

  return { plugins: [react()] }
})

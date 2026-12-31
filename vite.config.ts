import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const API_ORIGIN = 'https://fcm-backend-abh8.onrender.com' // তোর Railway/backend origin হলে ওইটা বসা

export default defineConfig({
  plugins: [react()],
  define: {
    'import.meta.env.VITE_API_URL': JSON.stringify(API_ORIGIN),
  },
})
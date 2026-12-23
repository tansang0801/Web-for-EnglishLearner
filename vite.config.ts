/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  test: { env: { TZ: 'Asia/Saigon' }, passWithNoTests: true },
})

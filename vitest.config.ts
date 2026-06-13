import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import path from 'node:path'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./tests/setup.ts'],
    include: ['tests/**/*.test.{ts,tsx}'],
    css: true,
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './'),
      // `server-only` throws at import time outside an RSC bundle. Alias it to
      // a no-op stub so unit tests can import lib/*.server.ts helpers.
      'server-only': path.resolve(__dirname, './tests/stubs/server-only.ts'),
    },
  },
})

import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve:
    process.env.PLAYWRIGHT === 'true'
      ? {
          alias: {
            '@clerk/react': new URL('./e2e/clerk-mock.tsx', import.meta.url)
              .pathname,
          },
        }
      : undefined,
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    globals: true,
    include: ['src/**/*.test.{ts,tsx}'],
  },
})

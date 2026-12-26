import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

export default defineConfig(({ mode }) => {
  const local = mode === 'offline'
  return {
    base: './',
    plugins: [react(), ...(local ? [viteSingleFile()] : [])],
    build: { outDir: local ? 'offline' : 'dist', target: 'es2022' },
  }
})

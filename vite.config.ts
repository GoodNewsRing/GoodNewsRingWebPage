/// <reference types="vitest" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 58307,
    host: true
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    // 告警表单页（AlertCreate / AlertEdit）是重页面，单条用例在慢机器上
    // 已接近 5s 的默认上限；放宽到 15s，避免把「机器慢」误判成用例失败。
    testTimeout: 15000,
  }
})

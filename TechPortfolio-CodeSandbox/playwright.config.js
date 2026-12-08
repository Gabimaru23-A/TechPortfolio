import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:4175';
export const urlPagesPruebas = 'http://127.0.0.1:4176/TechPortfolio/';
export const urlChatPruebas = 'http://127.0.0.1:4177';
const env = {
  VITE_SUPABASE_URL: 'https://supabase.example.test',
  VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_e2e',
  VITE_LINKEDIN_URL: '',
  VITE_CHAT_ENABLED: ''
};
const salidaPages = 'node_modules/.cache/techportfolio-pages';
const salidaChat = 'node_modules/.cache/techportfolio-chat';

export default defineConfig({
  testDir: './tests/e2e',
  outputDir: 'test-results',
  workers: 1,
  reporter: process.env.CI
    ? [['list'], ['html', { outputFolder: 'playwright-report', open: 'never' }]]
    : 'list',
  use: {
    baseURL,
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
    serviceWorkers: 'block',
    trace: 'retain-on-failure'
  },
  webServer: [
    {
      command: 'node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 4175 --strictPort',
      url: baseURL,
      env
    },
    {
      command: 'node node_modules/vite/bin/vite.js build --mode github-pages --outDir ' + salidaPages +
        ' && node node_modules/vite/bin/vite.js preview --mode github-pages --outDir ' + salidaPages +
        ' --host 127.0.0.1 --port 4176 --strictPort',
      url: urlPagesPruebas,
      env
    },
    {
      command: 'node node_modules/vite/bin/vite.js build --outDir ' + salidaChat +
        ' && node node_modules/vite/bin/vite.js preview --outDir ' + salidaChat +
        ' --host 127.0.0.1 --port 4177 --strictPort',
      url: urlChatPruebas,
      env: { ...env, VITE_CHAT_ENABLED: 'true' }
    }
  ]
});

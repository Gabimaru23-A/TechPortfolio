import { urlPagesPruebas } from '../../playwright.config.js';
import { expect, test } from './fixtures.js';

test.use({ viewport: { width: 320, height: 720 }, hasTouch: true, isMobile: true });

test('la compilación de Pages carga desde el subdirectorio y no incluye el chat ni configuración privada', async ({ context, page, request }) => {
  const origen = new URL(urlPagesPruebas).origin;
  await context.route(origen + '/**', route => route.continue());
  const consultasChat = [];
  page.on('request', peticion => {
    if (peticion.url().includes('chat-ti')) consultasChat.push(peticion.url());
  });
  await page.goto(urlPagesPruebas + '#/contacto');
  await expect(page.getByRole('form', { name: 'Describe tu proyecto' })).toBeVisible();
  await expect(page.getByText('TechPortfolio AI')).toHaveCount(0);

  const scripts = await page.locator('script[src]').evaluateAll(nodos => nodos.map(nodo => nodo.src));
  expect(scripts).not.toHaveLength(0);
  for (const url of scripts) {
    expect(url).toContain('/TechPortfolio/assets/');
    const recurso = await request.get(url);
    expect(recurso.ok()).toBe(true);
    expect(await recurso.text()).not.toMatch(/OPENAI_API_KEY|CHAT_TURNSTILE_SECRET_KEY|SUPABASE_SERVICE_ROLE_KEY|TechPortfolio AI|chat-ti|api\.openai\.com/);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  expect(consultasChat).toEqual([]);
});

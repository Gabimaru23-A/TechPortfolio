import { urlPagesPruebas } from '../../playwright.config.js';
import { expect, test } from './fixtures.js';

const endpoint = 'https://supabase.example.test/functions/v1/chat-ti';
const claveStorage = 'techportfolio.chat.v1';
const chat = page => page.getByRole('region', { name: 'TechPortfolio AI', exact: true });
const log = page => chat(page).getByRole('log');
const entrada = page => chat(page).getByLabel('Tu consulta');
const enviar = page => chat(page).getByRole('button', { name: 'Enviar', exact: true });

async function simularChat(context, origen, { disponible = true, responder } = {}) {
  const consultas = [];
  const sesiones = [];
  const headers = {
    'access-control-allow-origin': origen,
    'access-control-allow-methods': 'GET, POST, OPTIONS',
    'access-control-allow-headers': 'apikey, content-type, x-chat-session',
    'access-control-expose-headers': 'Retry-After'
  };
  await context.route('https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit', route => route.fulfill({
    contentType: 'application/javascript',
    body: `
      window.turnstile = {
        render(contenedor, opciones) {
          contenedor.dataset.tamano = opciones.size;
          const boton = document.createElement('button');
          boton.textContent = 'Completar verificación';
          boton.onclick = () => opciones.callback('desafio-e2e');
          contenedor.append(boton);
          return 'widget-de-pruebas';
        },
        remove() {}
      };
    `
  }));
  await context.route(endpoint, async route => {
    const peticion = route.request();
    if (peticion.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    expect(peticion.headers().apikey).toBe('sb_publishable_e2e');
    expect(peticion.headers().authorization).toBeUndefined();
    if (peticion.method() === 'GET') {
      return route.fulfill({ json: disponible ? { disponible, siteKey: 'widget-e2e', proveedor: 'OpenAI' } : { disponible }, headers });
    }
    const datos = peticion.postDataJSON();
    if (datos.accion === 'sesion') {
      expect(datos).toEqual({ accion: 'sesion', desafio: 'desafio-e2e' });
      sesiones.push(datos);
      return route.fulfill({ json: { sesion: 'sesion-e2e', expira: Date.now() + 1800000 }, headers });
    }
    expect(datos.accion).toBe('responder');
    expect(peticion.headers()['x-chat-session']).toBe('sesion-e2e');
    consultas.push(datos);
    const resultado = await responder?.(consultas.length) ?? { json: { contenido: 'Respuesta simulada para la prueba.' } };
    return route.fulfill({ ...resultado, headers: { ...headers, ...resultado.headers } });
  });
  return { consultas, sesiones };
}

async function activar(page) {
  await chat(page).getByRole('button', { name: 'Activar chat' }).click();
  await chat(page).getByRole('button', { name: 'Completar verificación' }).click();
  await expect(entrada(page)).toBeEnabled();
}

test('renderiza el asistente y activa el envío explícitamente, con teclado, límite y control de duplicados', async ({ context, page, baseURL }) => {
  let liberar;
  const demora = new Promise(resolve => { liberar = resolve; });
  const { consultas, sesiones } = await simularChat(context, baseURL, {
    responder: async () => {
      await demora;
      return { json: { contenido: 'Respuesta devuelta por la prueba.' } };
    }
  });
  await page.goto('/#/contacto');
  await expect(chat(page).getByRole('heading')).toHaveText('TechPortfolio AI');
  await expect(log(page)).toContainText('Hola.');
  await expect(entrada(page)).toBeDisabled();
  await expect(chat(page).getByRole('button', { name: 'Activar chat' })).toBeEnabled();
  expect(consultas).toHaveLength(0);
  expect(sesiones).toHaveLength(0);
  await activar(page);
  await entrada(page).fill('   ');
  await entrada(page).press('Enter');
  await expect(enviar(page)).toBeDisabled();
  expect(consultas).toHaveLength(0);

  await entrada(page).fill('');
  await entrada(page).pressSequentially('x'.repeat(1005));
  await expect(entrada(page)).toHaveValue('x'.repeat(1000));
  await entrada(page).fill('Quiero un sistema de inventarios.');
  await entrada(page).press('End');
  await entrada(page).press('Shift+Enter');
  await entrada(page).pressSequentially('Para equipos.');
  await expect(entrada(page)).toHaveValue('Quiero un sistema de inventarios.\nPara equipos.');
  expect(consultas).toHaveLength(0);
  try {
    await entrada(page).press('Enter');
    await expect(log(page)).toContainText('está preparando la respuesta');
    await entrada(page).fill('Consulta adicional');
    await entrada(page).press('Enter');
    await expect(enviar(page)).toBeDisabled();
    expect(consultas).toHaveLength(1);
    expect(consultas[0].mensajes).toEqual([{ rol: 'usuario', contenido: 'Quiero un sistema de inventarios.\nPara equipos.' }]);
  } finally {
    liberar();
  }
  await expect(log(page)).toContainText('Respuesta devuelta por la prueba.');
  await expect(log(page).locator('time[datetime]')).toHaveCount(2);
});

test('envía sugerencias como consultas, conserva el contexto y administra el historial local', async ({ context, page, baseURL }) => {
  const { consultas } = await simularChat(context, baseURL, {
    responder: numero => ({ json: { contenido: 'Respuesta simulada ' + numero } })
  });
  await page.goto('/#/contacto');
  await activar(page);
  const primera = 'Necesito un sistema de inventarios.';
  await chat(page).getByRole('button', { name: primera }).click();
  await expect(log(page)).toContainText('Respuesta simulada 1');
  await entrada(page).fill('Quiero utilizar React.');
  await enviar(page).click();
  await expect(log(page)).toContainText('Respuesta simulada 2');
  await entrada(page).fill('¿Qué base de datos sería compatible con ese proyecto?');
  await enviar(page).click();
  await expect(log(page)).toContainText('Respuesta simulada 3');
  expect(consultas[2].mensajes.map(({ contenido }) => contenido)).toEqual([
    primera, 'Respuesta simulada 1', 'Quiero utilizar React.', 'Respuesta simulada 2', '¿Qué base de datos sería compatible con ese proyecto?'
  ]);
  expect(new Set(consultas.map(({ peticionId }) => peticionId)).size).toBe(3);

  const guardado = await page.evaluate(clave => JSON.parse(localStorage.getItem(clave)), claveStorage);
  expect(guardado.conversaciones[0].mensajes).toHaveLength(6);
  expect(new Set(guardado.conversaciones[0].mensajes.map(({ id }) => id)).size).toBe(6);
  expect(JSON.stringify(guardado)).not.toContain('sesion-e2e');
  await page.getByRole('navigation', { name: 'Navegación principal' }).getByRole('link', { name: 'Proyectos', exact: true }).click();
  await page.getByRole('navigation', { name: 'Navegación principal' }).getByRole('link', { name: 'Contacto', exact: true }).click();
  await expect(log(page)).toContainText('Respuesta simulada 3');
  await page.reload();
  await expect(log(page)).toContainText('Respuesta simulada 3');
  expect(consultas).toHaveLength(3);

  await chat(page).getByRole('button', { name: 'Nueva conversación' }).click();
  await expect(log(page)).toContainText('Hola.');
  await activar(page);
  await chat(page).getByRole('button', { name: '¿Qué tecnologías utilizan?' }).click();
  await expect(log(page)).toContainText('Respuesta simulada 4');
  expect(consultas[3].mensajes).toEqual([{ rol: 'usuario', contenido: '¿Qué tecnologías utilizan?' }]);
  await chat(page).getByLabel('Conversaciones guardadas').selectOption(guardado.activa);
  await expect(log(page)).toContainText('Respuesta simulada 3');
  await expect(log(page)).not.toContainText('Respuesta simulada 4');
  page.once('dialog', dialog => dialog.accept());
  await chat(page).getByRole('button', { name: 'Eliminar historial local' }).click();
  await expect(log(page)).toContainText('Hola.');
  await expect.poll(() => page.evaluate(clave => localStorage.getItem(clave), claveStorage)).toBeNull();
  await page.reload();
  await expect(log(page)).not.toContainText('Respuesta simulada 3');
});

test('respeta Retry-After, reintenta por acción del visitante y trata el HTML del proveedor como texto', async ({ context, page, baseURL }) => {
  const { consultas } = await simularChat(context, baseURL, {
    responder: numero => numero === 1
      ? { status: 429, headers: { 'Retry-After': '2' }, json: { codigo: 'limite_chat' } }
      : { json: { contenido: '<em>Respuesta simulada</em>' } }
  });
  await page.goto('/#/contacto');
  await activar(page);
  await entrada(page).fill('Mi contraseña es dato-de-prueba');
  await enviar(page).click();
  await expect(chat(page).getByRole('alert')).toContainText('Quita los datos personales');
  expect(consultas).toHaveLength(0);
  expect(await page.evaluate(clave => localStorage.getItem(clave), claveStorage)).toBeNull();

  await entrada(page).fill('Estoy explorando un catálogo.');
  await enviar(page).click();
  await expect(chat(page).getByRole('alert')).toContainText('límite del chat');
  const reintento = chat(page).getByRole('button', { name: 'Reintentar', exact: true });
  await expect(reintento).toBeDisabled();
  await reintento.click();
  await expect(log(page).getByText('<em>Respuesta simulada</em>', { exact: true })).toBeVisible();
  await expect(log(page).locator('em')).toHaveCount(0);
  expect(consultas.map(({ mensajes }) => mensajes)).toEqual([
    [{ rol: 'usuario', contenido: 'Estoy explorando un catálogo.' }],
    [{ rol: 'usuario', contenido: 'Estoy explorando un catálogo.' }]
  ]);
});

test('el chat sin configuración queda desactivado y permite ir al formulario y usarlo', async ({ context, page, baseURL }) => {
  const { consultas, sesiones } = await simularChat(context, baseURL, { disponible: false });
  await page.goto('/#/contacto');
  await expect(chat(page)).toContainText('El chat está pendiente de activación.');
  await expect(enviar(page)).toBeDisabled();
  await chat(page).getByRole('button', { name: 'Solicitar proyecto' }).click();
  await expect(page.getByRole('heading', { name: 'Describe tu proyecto' })).toBeFocused();
  await expect(page.getByRole('heading', { name: 'Describe tu proyecto' })).toBeInViewport();
  await page.getByRole('button', { name: 'Enviar solicitud' }).click();
  await expect(page.getByText('Escribe tu nombre.')).toBeVisible();
  await expect(page.getByRole('form', { name: 'Consulta el estado de tu solicitud' })).toBeVisible();
  expect(consultas).toHaveLength(0);
  expect(sesiones).toHaveLength(0);
});

test.describe('build de GitHub Pages en un móvil', () => {
  test.use({ viewport: { width: 320, height: 720 }, hasTouch: true, isMobile: true });

  test('carga la ruta hash, responde desde el subdirectorio y excluye configuración privada del paquete', async ({ context, page, request }) => {
    const origen = new URL(urlPagesPruebas).origin;
    await context.route(origen + '/**', route => route.continue());
    const { consultas } = await simularChat(context, origen);
    await page.goto(urlPagesPruebas + '#/contacto');
    const scripts = await page.locator('script[src]').evaluateAll(nodos => nodos.map(nodo => nodo.src));
    expect(scripts).not.toHaveLength(0);
    for (const url of scripts) {
      expect(url).toContain('/TechPortfolio/assets/');
      const recurso = await request.get(url);
      expect(recurso.ok()).toBe(true);
      expect(await recurso.text()).not.toMatch(/OPENAI_API_KEY|CHAT_TURNSTILE_SECRET_KEY|SUPABASE_SERVICE_ROLE_KEY|Eres TechPortfolio AI|api\.openai\.com/);
    }

    const medirAncho = () => page.evaluate(() => ({
      ancho: document.documentElement.clientWidth, desplazamiento: document.documentElement.scrollWidth
    }));
    expect(await medirAncho()).toEqual({ ancho: 320, desplazamiento: 320 });
    await chat(page).getByRole('button', { name: 'Activar chat' }).tap();
    await expect(page.locator('[data-tamano="compact"]')).toBeVisible();
    await chat(page).getByRole('button', { name: 'Completar verificación' }).tap();
    await chat(page).getByRole('button', { name: '¿Qué servicios ofrece TechPortfolio?' }).tap();
    await expect(log(page)).toContainText('Respuesta simulada para la prueba.');
    expect(await medirAncho()).toEqual({ ancho: 320, desplazamiento: 320 });
    expect(consultas).toHaveLength(1);
  });
});

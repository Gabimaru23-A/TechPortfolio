import { expect, test } from './fixtures.js';

const vistas = ['/', '/proyectos', '/tecnologias', '/contacto', '/propuesta'];

async function comprobarAncho(page) {
  const medidas = await page.evaluate(() => ({
    ventana: document.documentElement.clientWidth,
    contenido: document.documentElement.scrollWidth
  }));
  expect(medidas.contenido).toBeLessThanOrEqual(medidas.ventana);
}

for (const ancho of [375, 768, 1024, 1440]) {
  test(`las cinco vistas y sus controles caben a ${ancho} px`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: 900 });
    for (const vista of vistas) {
      await page.goto('/#' + vista);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await comprobarAncho(page);
    }

    await page.getByRole('button', { name: 'Siguiente', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Organización de información' })).toBeVisible();
    await comprobarAncho(page);

    await page.goto('/#/proyectos');
    await page.getByRole('button', { name: 'Ver detalle de Mesa de ayuda' }).click();
    const panel = page.getByRole('dialog');
    await expect(panel).toBeInViewport({ ratio: 1 });
    await comprobarAncho(page);
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();

    if (ancho <= 800) {
      await page.getByRole('button', { name: 'Abrir menú' }).click();
      const navbar = page.getByRole('navigation', { name: 'Navegación principal' });
      await expect(navbar).toBeVisible();
      await comprobarAncho(page);
      await navbar.getByRole('link', { name: 'Contacto', exact: true }).click();
      await expect(navbar).toBeHidden();
      await expect(page.getByRole('heading', { name: 'Contacto con TechPortfolio' })).toBeVisible();
    }
  });
}

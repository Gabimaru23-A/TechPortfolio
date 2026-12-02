import { soluciones } from '../../src/data/portafolio.js';
import { expect, test } from './fixtures.js';

const carrusel = page => page.getByRole('group', { name: 'Soluciones tecnológicas' });
const posiciones = page => carrusel(page).getByRole('group', { name: 'Posición del carrusel' }).getByRole('button');

async function comprobarDiapositiva(page, indice) {
  const { titulo, texto } = soluciones[indice];
  const panel = carrusel(page).getByRole('article', { name: `${indice + 1} de 4` });
  await expect(panel.getByRole('heading', { name: titulo })).toBeVisible();
  await expect(panel.getByText(texto)).toBeVisible();
  await expect(panel.locator('svg')).toBeVisible();
  await expect(posiciones(page).nth(indice)).toHaveAttribute('aria-current', 'true');
  await expect(carrusel(page).locator('[aria-current="true"]')).toHaveCount(1);
}

test('muestra los cuatro servicios y conserva la sección de enfoque, el CTA y el pie de página', async ({ page }) => {
  await page.goto('/#/propuesta');
  const anterior = carrusel(page).getByRole('button', { name: 'Anterior', exact: true });
  const siguiente = carrusel(page).getByRole('button', { name: 'Siguiente', exact: true });
  await expect(posiciones(page)).toHaveCount(4);
  await comprobarDiapositiva(page, 0);
  for (const indice of [1, 2, 3, 0]) {
    await siguiente.click();
    await comprobarDiapositiva(page, indice);
  }
  await anterior.click();
  await comprobarDiapositiva(page, 3);
  await posiciones(page).nth(1).click();
  await comprobarDiapositiva(page, 1);

  const enfoque = page.getByRole('region', { name: 'Enfoque profesional' });
  await expect(enfoque.getByRole('listitem')).toHaveCount(5);
  await expect(page.getByRole('contentinfo')).toBeVisible();
  await page.getByRole('main').getByRole('link', { name: 'Contactar', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Contacto con TechPortfolio', level: 1 })).toBeVisible();
});

test('responde a flechas, Inicio, Fin y controles nativos sin desplazar el foco', async ({ page }) => {
  await page.goto('/#/propuesta');
  await carrusel(page).focus();
  await page.keyboard.press('ArrowRight');
  await comprobarDiapositiva(page, 1);
  await page.keyboard.press('ArrowLeft');
  await comprobarDiapositiva(page, 0);
  await page.keyboard.press('End');
  await comprobarDiapositiva(page, 3);
  await page.keyboard.press('Home');
  await comprobarDiapositiva(page, 0);
  await expect(carrusel(page)).toBeFocused();
  await page.keyboard.press('Tab');
  const anterior = carrusel(page).getByRole('button', { name: 'Anterior', exact: true });
  await expect(anterior).toBeFocused();
  await page.keyboard.press('Enter');
  await comprobarDiapositiva(page, 3);
  await expect(anterior).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(posiciones(page).nth(1)).toBeFocused();
  await page.keyboard.press('Space');
  await comprobarDiapositiva(page, 1);
});

test.describe('carrusel móvil', () => {
  test.use({ viewport: { width: 320, height: 720 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });

  test('los controles responden al tacto y caben a 320 px con el movimiento reducido', async ({ page }) => {
    await page.goto('/#/propuesta');
    const ancho = () => page.evaluate(() => document.documentElement.scrollWidth);
    await comprobarDiapositiva(page, 0);
    expect(await ancho()).toBe(320);
    await carrusel(page).getByRole('button', { name: 'Siguiente', exact: true }).tap();
    await comprobarDiapositiva(page, 1);
    await posiciones(page).nth(3).tap();
    await comprobarDiapositiva(page, 3);
    await expect(carrusel(page).getByRole('article')).toHaveCSS('animation-name', 'none');
    expect(await ancho()).toBe(320);
  });
});

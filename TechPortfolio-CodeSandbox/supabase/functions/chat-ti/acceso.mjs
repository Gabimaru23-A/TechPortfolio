import { uuidV4 } from '../_shared/validar-contacto.mjs';

const codificar = new TextEncoder();
const DURACION_SESION = 30 * 60;
const endpoint = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

function firmaUrl(bytes) {
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

async function identificadorSesion(token) {
  // Dos validaciones del mismo desafío comparten la misma cuota, incluso si se solapan.
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', codificar.encode(token))).slice(0, 16);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
}

export function crearAccesoChat(secreto, fetchExterno = fetch) {
  const clave = crypto.subtle.importKey('raw', codificar.encode(secreto), { name: 'HMAC', hash: 'SHA-256' },
    false, ['sign', 'verify']);
  const datosFirma = (origen, datos) => codificar.encode('TechPortfolio chat-ti v1\n' + origen + '\n' + datos);

  async function verificarDesafio(token, origen, signal) {
    const respuesta = await fetchExterno(endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ secret: secreto, response: token }),
      signal: AbortSignal.any([signal, AbortSignal.timeout(5000)]),
      redirect: 'error'
    });
    if (!respuesta.ok) throw new Error('No se pudo comprobar el desafío.');
    const resultado = await respuesta.json();
    if (resultado?.['error-codes']?.some(codigo => ['invalid-input-secret', 'missing-input-secret', 'internal-error'].includes(codigo))) {
      throw new Error('Falló la verificación del desafío.');
    }
    if (resultado?.success !== true || resultado.hostname !== new URL(origen).hostname ||
        resultado.action !== 'chat-ti') return null;

    const desafio = Math.floor(Date.parse(resultado.challenge_ts) / 1000);
    const ahora = Math.floor(Date.now() / 1000);
    if (!Number.isSafeInteger(desafio) || desafio > ahora + 60 || desafio < ahora - 360) return null;

    const id = await identificadorSesion(token);
    const expira = desafio + DURACION_SESION;
    const datos = id + '.' + expira;
    const firma = await crypto.subtle.sign('HMAC', await clave, datosFirma(origen, datos));
    return { sesion: datos + '.' + firmaUrl(new Uint8Array(firma)), expira: expira * 1000 };
  }

  async function verificarSesion(token, origen) {
    const partes = token?.match(/^([a-f\d-]{36})\.(\d{10})\.([a-z\d_-]{43})$/i);
    if (!partes) return null;
    const [, id, expira, firma] = partes;
    if (!uuidV4.test(id) || Number(expira) * 1000 <= Date.now()) return null;
    const bytes = Uint8Array.from(atob(firma.replaceAll('-', '+').replaceAll('_', '/')), letra => letra.charCodeAt(0));
    const valida = await crypto.subtle.verify('HMAC', await clave, bytes, datosFirma(origen, id + '.' + expira));
    return valida ? id : null;
  }

  return { verificarDesafio, verificarSesion };
}

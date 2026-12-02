import {
  MAXIMO_CARACTERES_CONTEXTO, MAXIMO_CONTEXTO, validarMensajeChat
} from '../_shared/chat.mjs';
import { uuidV4 } from '../_shared/validar-contacto.mjs';
import { ErrorProveedor } from './proveedor.mjs';

const MAXIMO_BYTES = 16 * 1024;
export const origenesChat = new Set([
  'https://gabimaru23-a.github.io', 'http://localhost:5173', 'http://127.0.0.1:5173'
]);

async function leerJson(peticion) {
  if (!peticion.body || peticion.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    return { estado: 415, codigo: 'solicitud_invalida' };
  }
  if (Number(peticion.headers.get('content-length')) > MAXIMO_BYTES) {
    return { estado: 413, codigo: 'solicitud_grande' };
  }
  const lector = peticion.body.getReader();
  const decodificador = new TextDecoder('utf-8', { fatal: true });
  const plazo = AbortSignal.any([peticion.signal, AbortSignal.timeout(5000)]);
  const cancelar = () => { lector.cancel().catch(() => {}); };
  plazo.addEventListener('abort', cancelar, { once: true });
  let texto = '';
  let bytes = 0;
  try {
    while (!plazo.aborted) {
      const { value, done } = await lector.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAXIMO_BYTES) {
        cancelar();
        return { estado: 413, codigo: 'solicitud_grande' };
      }
      texto += decodificador.decode(value, { stream: true });
    }
    if (plazo.aborted) return { estado: 408, codigo: 'tiempo_agotado' };
    const datos = JSON.parse(texto + decodificador.decode());
    if (datos && typeof datos === 'object' && !Array.isArray(datos)) return { datos };
  } catch {
    cancelar();
  } finally {
    plazo.removeEventListener('abort', cancelar);
    lector.releaseLock();
  }
  return { estado: 400, codigo: 'solicitud_invalida' };
}

function validarContexto(mensajes) {
  if (!Array.isArray(mensajes) || mensajes.length > MAXIMO_CONTEXTO ||
      mensajes[0]?.rol !== 'usuario' || mensajes.at(-1)?.rol !== 'usuario') return 'mensaje_invalido';

  let caracteres = 0;
  for (const mensaje of mensajes) {
    const error = validarMensajeChat(mensaje?.rol, mensaje?.contenido);
    if (error) return error;
    caracteres += mensaje.contenido.length;
  }
  return caracteres > MAXIMO_CARACTERES_CONTEXTO ? 'solicitud_grande' : null;
}

export async function manejarChat(peticion, { clavesPublicas, configuracion, acceso, reservar, responder }) {
  const origen = peticion.headers.get('origin');
  const headers = new Headers({ vary: 'Origin', 'cache-control': 'no-store' });
  const json = (datos, estado = 200) => Response.json(datos, { status: estado, headers });
  function error(codigo, estado, reintentarEn) {
    if (reintentarEn) headers.set('retry-after', String(reintentarEn));
    return json({ codigo }, estado);
  }

  if (!origenesChat.has(origen)) return error('origen_denegado', 403);
  headers.set('access-control-allow-origin', origen);
  headers.set('access-control-expose-headers', 'Retry-After');
  if (peticion.method === 'OPTIONS') {
    headers.set('access-control-allow-methods', 'GET, POST, OPTIONS');
    headers.set('access-control-allow-headers', 'apikey, content-type, x-chat-session');
    return new Response(null, { status: 204, headers });
  }
  if (!['GET', 'POST'].includes(peticion.method)) {
    headers.set('allow', 'GET, POST, OPTIONS');
    return error('metodo_denegado', 405);
  }
  if (!clavesPublicas.has(peticion.headers.get('apikey'))) return error('acceso_denegado', 401);

  if (peticion.method === 'GET') return json(configuracion ?? { disponible: false });
  if (!configuracion) return error('no_configurado', 503);

  const cuerpo = await leerJson(peticion);
  if (cuerpo.codigo) return error(cuerpo.codigo, cuerpo.estado);
  const { accion, desafio, peticionId, mensajes } = cuerpo.datos;
  if (accion === 'sesion') {
    if (typeof desafio !== 'string' || !desafio.length || desafio.length > 2048 || /\s/.test(desafio)) {
      return error('solicitud_invalida', 400);
    }
    try {
      const sesion = await acceso.verificarDesafio(desafio, origen, peticion.signal);
      return sesion ? json(sesion) : error('verificacion_rechazada', 403);
    } catch {
      return error('verificacion_no_disponible', 502);
    }
  }
  if (accion !== 'responder' || typeof peticionId !== 'string' || !uuidV4.test(peticionId)) {
    return error('solicitud_invalida', 400);
  }

  try {
    const sesion = await acceso.verificarSesion(peticion.headers.get('x-chat-session'), origen);
    if (!sesion) return error('sesion_vencida', 401);
    const invalidacion = validarContexto(mensajes);
    if (invalidacion) return error(invalidacion, invalidacion === 'solicitud_grande' ? 413 : 422);

    const cupo = await reservar(sesion, peticionId, peticion.signal);
    if (cupo?.estado === 'duplicada') return error('peticion_duplicada', 409, 5);
    if (cupo?.estado === 'limitada') return error('limite_chat', 429, cupo.reintentarEn);
    if (cupo?.estado === 'sesion_agotada') return error('sesion_agotada', 429);
    if (cupo?.estado !== 'permitida') return error('servicio_no_disponible', 503);

    const contexto = mensajes.map(({ rol, contenido }) => ({ rol, contenido: contenido.trim() }));
    const contenido = await responder(contexto, peticion.signal);
    return json({ contenido });
  } catch (fallo) {
    if (fallo instanceof ErrorProveedor) return error(fallo.codigo, fallo.estado, fallo.reintentarEn);
    return error('servicio_no_disponible', 503);
  }
}

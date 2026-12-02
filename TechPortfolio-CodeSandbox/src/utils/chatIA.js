import { validarMensajeChat } from '../../supabase/functions/_shared/chat.mjs';
import { configurarSupabase } from './supabase-config.js';

const { configuracion } = configurarSupabase(import.meta.env ?? {});
const noDisponible = 'El asistente no está disponible temporalmente. Puedes usar el formulario de contacto.';
const turnstileUrl = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
let sesion;
let cargaTurnstile;

const errores = {
  no_configurado: ['El chat está pendiente de activación. Puedes usar el formulario de contacto.'],
  proveedor_no_disponible: [noDisponible],
  servicio_no_disponible: [noDisponible, true],
  proveedor_error: ['El asistente no pudo responder. Puedes reintentar en unos momentos.', true],
  tiempo_agotado: ['La consulta tardó demasiado. Puedes reintentar.', true],
  respuesta_invalida: ['El asistente devolvió una respuesta incompleta. Puedes reintentar.', true],
  proveedor_ocupado: ['El proveedor está ocupado. Espera antes de reintentar.', true],
  limite_chat: ['Se alcanzó el límite del chat. Espera antes de volver a enviar una consulta.', true],
  peticion_duplicada: ['El asistente ya recibió ese intento. Espera un momento antes de reintentar.', true],
  sesion_vencida: ['Tu sesión terminó. Activa el chat para continuar.', true],
  sesion_agotada: ['Alcanzaste el límite de esta sesión. Activa el chat para continuar.', true],
  solicitud_grande: ['La consulta es demasiado extensa. Prueba con un mensaje más breve.'],
  mensaje_invalido: ['Escribe un mensaje válido de hasta 1.000 caracteres.'],
  datos_privados: ['Quita los datos personales, contraseñas o claves antes de enviar la consulta.'],
  consulta_rechazada: ['No podemos procesar esa consulta. Formula una pregunta sobre soluciones tecnológicas.'],
  respuesta_rechazada: ['No podemos mostrar esa respuesta. Prueba con una consulta distinta.'],
  verificacion_no_disponible: ['No se pudo cargar la verificación. Puedes volver a intentarlo.'],
  verificacion_rechazada: ['No se pudo completar la verificación. Vuelve a intentarlo.'],
  conexion: ['No se pudo conectar con el asistente. Comprueba tu conexión y reintenta.', true]
};

export class FalloChat extends Error {
  constructor(codigo, reintentarEn = 0) {
    const [mensaje, reintentable = false] = errores[codigo] ?? errores.servicio_no_disponible;
    super(mensaje);
    this.codigo = codigo;
    this.reintentable = reintentable;
    this.reintentarEn = reintentarEn;
  }
}

async function llamarChat(datos, token, signal) {
  if (!configuracion) throw new FalloChat('no_configurado');
  const plazo = AbortSignal.any([signal, AbortSignal.timeout(datos?.accion === 'responder' ? 35000 : 10000)]);
  const headers = { apikey: configuracion.clave };
  if (datos) headers['content-type'] = 'application/json';
  if (token) headers['x-chat-session'] = token;

  try {
    const respuesta = await fetch(configuracion.url + '/functions/v1/chat-ti', {
      method: datos ? 'POST' : 'GET',
      headers,
      body: datos ? JSON.stringify(datos) : undefined,
      signal: plazo,
      cache: 'no-store',
      redirect: 'error'
    });
    const json = await respuesta.json().catch(() => null);
    if (!respuesta.ok || !json) {
      const codigo = typeof json?.codigo === 'string' && Object.hasOwn(errores, json.codigo)
        ? json.codigo : 'servicio_no_disponible';
      const espera = Number(respuesta.headers.get('Retry-After')) || 0;
      throw new FalloChat(codigo, Math.max(0, Math.min(86400, espera)));
    }
    return json;
  } catch (error) {
    if (error instanceof FalloChat) throw error;
    throw new FalloChat(plazo.aborted ? 'tiempo_agotado' : 'conexion');
  }
}

export async function estadoChat(signal) {
  if (!configuracion) return { disponible: false };
  const estado = await llamarChat(null, null, signal);
  return estado.disponible === true && typeof estado.siteKey === 'string' && estado.proveedor === 'OpenAI'
    ? estado : { disponible: false };
}

export function obtenerSesionChat() {
  return sesion?.expira > Date.now() ? sesion : null;
}

export function invalidarSesionChat() {
  sesion = null;
}

export async function autorizarChat(desafio, signal) {
  const acceso = await llamarChat({ accion: 'sesion', desafio }, null, signal);
  if (signal.aborted || typeof acceso.sesion !== 'string' || !Number.isFinite(acceso.expira) ||
      acceso.expira <= Date.now()) throw new FalloChat('verificacion_rechazada');
  sesion = acceso;
  return acceso;
}

export async function consultarChat(mensajes, acceso, signal) {
  const { contenido } = await llamarChat({
    accion: 'responder', peticionId: crypto.randomUUID(), mensajes
  }, acceso.sesion, signal);
  if (validarMensajeChat('asistente', contenido)) throw new FalloChat('respuesta_invalida');
  return contenido;
}

export function cargarTurnstile() {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (!cargaTurnstile) {
    cargaTurnstile = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = turnstileUrl;
      script.async = true;
      const plazo = setTimeout(fallar, 10000);
      function fallar() {
        clearTimeout(plazo);
        script.remove();
        reject(new FalloChat('verificacion_no_disponible'));
      }
      script.onerror = fallar;
      script.onload = () => {
        clearTimeout(plazo);
        if (window.turnstile) resolve(window.turnstile);
        else fallar();
      };
      document.head.append(script);
    }).catch(error => {
      cargaTurnstile = null;
      throw error;
    });
  }
  return cargaTurnstile;
}

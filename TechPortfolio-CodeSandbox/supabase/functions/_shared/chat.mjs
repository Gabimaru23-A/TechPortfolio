import { contactoOficial } from '../../../src/data/portafolio.js';

export const MAXIMO_CONSULTA = 1000;
export const MAXIMO_RESPUESTA = 3000;
export const MAXIMO_CONTEXTO = 10;
export const MAXIMO_CARACTERES_CONTEXTO = 4500;
const MAXIMO_RESPUESTA_CONTEXTO = 1200;

const datosPrivados = [
  /[\p{L}\d._%+-]+@[\p{L}\d.-]+\.[\p{L}]{2,}/iu,
  /\d(?:[\s().-]*\d){8,}/u,
  /\b[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\b/i,
  /-----BEGIN [^-]*PRIVATE KEY-----|\beyJ[\w-]+\.[\w-]+\.[\w-]+\b/i,
  /\b(?:sk-(?:proj-|svcacct-)?|sb_secret_|gh[pousr]_|github_pat_|sbp_|xox[baprs]-)[\w-]{12,}/i,
  /\bbearer\s+[\w./+=-]{8,}/i,
  /\b(?:contrase[ñn]a|password|passwd|secreto|api[_ -]?key|token|clave (?:privada|secreta|de acceso)|(?:n[uú]mero de )?(?:c[eé]dula|pasaporte))\s*[:=]\s*\S/i,
  /\bmi (?:contrase[ñn]a|password|token|clave|c[eé]dula|pasaporte|nombre(?: completo)?|direcci[oó]n(?: de casa)?)(?:\s+es\s+|\s*[:=]\s*)\S/i,
  /\bme llamo\s+\p{L}/iu
];

export function contieneDatosPrivados(texto, rol) {
  const contenido = rol === 'asistente'
    ? texto.toLowerCase().replaceAll(contactoOficial.email, '')
    : texto;
  return datosPrivados.some(patron => patron.test(contenido));
}

export function validarMensajeChat(rol, contenido) {
  const maximo = rol === 'usuario' ? MAXIMO_CONSULTA : MAXIMO_RESPUESTA;
  if ((rol !== 'usuario' && rol !== 'asistente') || typeof contenido !== 'string' ||
      !contenido.trim() || contenido.length > maximo || /[\0-\x08\x0B\x0C\x0E-\x1F\x7F\p{Cs}]/u.test(contenido)) {
    return 'mensaje_invalido';
  }
  return contieneDatosPrivados(contenido, rol) ? 'datos_privados' : null;
}

export function seleccionarContextoChat(mensajes) {
  const recientes = [];
  let caracteres = 0;
  for (const { rol, contenido } of mensajes.slice(-MAXIMO_CONTEXTO).reverse()) {
    const texto = rol === 'asistente' ? contenido.slice(0, MAXIMO_RESPUESTA_CONTEXTO).toWellFormed() : contenido;
    caracteres += texto.length;
    if (caracteres > MAXIMO_CARACTERES_CONTEXTO) break;
    recientes.unshift({ rol, contenido: texto });
  }
  while (recientes[0]?.rol === 'asistente') recientes.shift();
  return recientes;
}

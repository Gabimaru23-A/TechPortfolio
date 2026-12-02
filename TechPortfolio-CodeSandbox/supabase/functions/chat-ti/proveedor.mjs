import { validarMensajeChat } from '../_shared/chat.mjs';
import { construirPrompt } from './prompt.mjs';

const API_OPENAI = 'https://api.openai.com/v1';

export class ErrorProveedor extends Error {
  constructor(codigo, estado, reintentarEn) {
    super(codigo);
    this.codigo = codigo;
    this.estado = estado;
    this.reintentarEn = reintentarEn;
  }
}

function respuestaInvalida() {
  return new ErrorProveedor('respuesta_invalida', 502);
}

function textoGenerado(datos) {
  const limitado = datos?.status === 'incomplete' && datos.incomplete_details?.reason === 'max_output_tokens';
  if (datos?.incomplete_details?.reason === 'content_filter') throw new ErrorProveedor('respuesta_rechazada', 422);
  if ((datos?.status !== 'completed' && !limitado) || !Array.isArray(datos.output)) throw respuestaInvalida();

  const contenido = datos.output
    .filter(item => item?.type === 'message' && item.role === 'assistant' && Array.isArray(item.content))
    .flatMap(item => item.content);
  if (contenido.some(parte => parte?.type === 'refusal')) throw new ErrorProveedor('respuesta_rechazada', 422);
  const texto = contenido.filter(parte => parte?.type === 'output_text' && typeof parte.text === 'string')
    .map(parte => parte.text).join('\n').trim();
  const error = validarMensajeChat('asistente', texto);
  if (error === 'datos_privados') throw new ErrorProveedor('respuesta_rechazada', 422);
  if (error) throw respuestaInvalida();
  return texto;
}

export function crearOpenAI({ apiKey, modelo, fetchExterno = fetch }) {
  async function pedir(ruta, datos, signal) {
    const respuesta = await fetchExterno(API_OPENAI + ruta, {
      method: 'POST',
      headers: { authorization: 'Bearer ' + apiKey, 'content-type': 'application/json' },
      body: JSON.stringify(datos),
      signal,
      redirect: 'error'
    });
    if ([400, 401, 403, 404].includes(respuesta.status)) throw new ErrorProveedor('proveedor_no_disponible', 503);
    if (respuesta.status === 429) {
      const espera = Number(respuesta.headers.get('retry-after')) || 30;
      throw new ErrorProveedor('proveedor_ocupado', 429, Math.min(86400, Math.max(1, Math.ceil(espera))));
    }
    if (!respuesta.ok) throw new ErrorProveedor('proveedor_error', 502);
    return respuesta.json().catch(() => { throw respuestaInvalida(); });
  }

  async function moderar(textos, codigo, signal) {
    const datos = await pedir('/moderations', { model: 'omni-moderation-latest', input: textos }, signal);
    if (!Array.isArray(datos?.results) || datos.results.length !== textos.length ||
        datos.results.some(item => typeof item?.flagged !== 'boolean')) throw respuestaInvalida();
    if (datos.results.some(item => item.flagged)) throw new ErrorProveedor(codigo, 422);
  }

  return async function responder(mensajes, signal) {
    const plazo = AbortSignal.any([signal, AbortSignal.timeout(24000)]);
    const consulta = mensajes.at(-1).contenido;
    const historial = mensajes.slice(0, -1);
    try {
      await moderar(mensajes.map(({ contenido }) => contenido), 'consulta_rechazada', plazo);
      const datos = await pedir('/responses', {
        model: modelo,
        instructions: construirPrompt(mensajes),
        input: [{ role: 'user', content: JSON.stringify({ historial, consulta }) }],
        store: false,
        max_output_tokens: 400,
        tools: []
      }, plazo);
      const respuesta = textoGenerado(datos);
      await moderar([respuesta], 'respuesta_rechazada', plazo);
      return respuesta;
    } catch (error) {
      if (error instanceof ErrorProveedor) throw error;
      if (plazo.aborted) throw new ErrorProveedor('tiempo_agotado', 504);
      throw new ErrorProveedor('proveedor_error', 502);
    }
  };
}

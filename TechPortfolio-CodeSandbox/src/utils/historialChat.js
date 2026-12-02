import { validarMensajeChat } from '../../supabase/functions/_shared/chat.mjs';
import { uuidV4 } from '../../supabase/functions/_shared/validar-contacto.mjs';

export const claveHistorialChat = 'techportfolio.chat.v1';
export const MAXIMO_MENSAJES = 50;
export const MAXIMO_CONVERSACIONES = 5;
export const VIGENCIA_CHAT = 30 * 24 * 60 * 60 * 1000;
export const historialVacio = { activa: null, conversaciones: [] };

function fechaValida(fecha) {
  return typeof fecha === 'string' && Number.isFinite(Date.parse(fecha));
}

function normalizarHistorial(datos, ahora) {
  if (!Array.isArray(datos?.conversaciones)) return historialVacio;
  const conversaciones = [];
  const ids = new Set();
  for (const conversacion of datos.conversaciones) {
    if (typeof conversacion?.id !== 'string' || !uuidV4.test(conversacion.id) || ids.has(conversacion.id) ||
        !fechaValida(conversacion.actualizada) || !Array.isArray(conversacion.mensajes)) continue;
    const actualizada = Date.parse(conversacion.actualizada);
    if (actualizada <= ahora - VIGENCIA_CHAT || actualizada > ahora) continue;

    const mensajes = [];
    const idsMensajes = new Set();
    for (const mensaje of conversacion.mensajes.slice(-MAXIMO_MENSAJES)) {
      if (typeof mensaje?.id !== 'string' || !uuidV4.test(mensaje.id) || idsMensajes.has(mensaje.id) ||
          !fechaValida(mensaje.fecha) || validarMensajeChat(mensaje.rol, mensaje.contenido)) continue;
      const { id, rol, contenido, fecha } = mensaje;
      idsMensajes.add(id);
      mensajes.push({ id, rol, contenido, fecha });
    }
    if (mensajes.length) {
      ids.add(conversacion.id);
      conversaciones.push({ id: conversacion.id, actualizada: conversacion.actualizada, mensajes });
    }
  }
  const recientes = conversaciones.sort((a, b) => Date.parse(b.actualizada) - Date.parse(a.actualizada))
    .slice(0, MAXIMO_CONVERSACIONES);
  const activa = recientes.some(conversacion => conversacion.id === datos.activa) ? datos.activa : null;
  return { activa, conversaciones: recientes };
}

export function cargarHistorialChat(almacenamiento, ahora = Date.now()) {
  try {
    const local = almacenamiento ?? globalThis.localStorage;
    const valor = local.getItem(claveHistorialChat);
    if (valor === null) return historialVacio;
    let datos;
    try {
      datos = JSON.parse(valor);
    } catch {
      datos = null;
    }
    const historial = normalizarHistorial(datos, ahora);
    if (JSON.stringify(historial) !== valor) guardarHistorialChat(historial, local);
    return historial;
  } catch {
    return null;
  }
}

export function guardarHistorialChat(historial, almacenamiento) {
  try {
    const local = almacenamiento ?? globalThis.localStorage;
    if (historial.conversaciones.length) local.setItem(claveHistorialChat, JSON.stringify(historial));
    else local.removeItem(claveHistorialChat);
    return true;
  } catch {
    return false;
  }
}

export function actualizarConversacion(historial, id, mensajes, activar = false, ahora = new Date().toISOString()) {
  const conversaciones = historial.conversaciones.filter(conversacion => conversacion.id !== id);
  if (mensajes.length) conversaciones.unshift({ id, mensajes: mensajes.slice(-MAXIMO_MENSAJES), actualizada: ahora });
  const activa = activar ? id : historial.activa;
  return {
    activa: activa === id && !mensajes.length ? null : activa,
    conversaciones: conversaciones.slice(0, MAXIMO_CONVERSACIONES)
  };
}

export function nuevoMensajeChat(rol, contenido) {
  return { id: crypto.randomUUID(), rol, contenido, fecha: new Date().toISOString() };
}

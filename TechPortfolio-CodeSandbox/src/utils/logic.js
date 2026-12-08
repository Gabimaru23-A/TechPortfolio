import { MAXIMO_NOMBRE, MAXIMO_TELEFONO } from '../../supabase/functions/_shared/validar-contacto.mjs';

export { validarContacto } from '../../supabase/functions/_shared/validar-contacto.mjs';

export const TAMANO_PAGINA = 10;

// Descarta mientras se escribe los caracteres que el campo no admite.
export function limpiarCampoContacto(campo, valor) {
  if (campo === 'nombre' || campo === 'apellidos') {
    return valor.normalize('NFC').replace(/[^\p{L}\p{M} ]/gu, '').replace(/^ +/, '').replace(/ {2,}/g, ' ').slice(0, MAXIMO_NOMBRE);
  }
  if (campo === 'telefono') return valor.replace(/\D/g, '').slice(0, MAXIMO_TELEFONO);
  return valor;
}

export function filtrarProyectos(items, filtros = {cat:'Todas', tech:''}) {
  return items.filter(proyecto =>
    (filtros.cat === 'Todas' || !filtros.cat || proyecto.categoria === filtros.cat) &&
    proyecto.tecnologia.toLocaleLowerCase('es-CO').includes((filtros.tech || '').toLocaleLowerCase('es-CO').trim())
  );
}

export function paginar(items, pagina = 1, tamano = TAMANO_PAGINA) {
  const totalPages = Math.max(1, Math.ceil(items.length / tamano));
  const paginaActual = Math.max(1, Math.min(pagina, totalPages));
  const inicio = (paginaActual - 1) * tamano;
  return {totalPages, paginaActual, visibles: items.slice(inicio, inicio + tamano)};
}

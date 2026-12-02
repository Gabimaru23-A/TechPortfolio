import { clavesPublicas, clienteAdmin } from '../_shared/supabase.ts';
import { crearAccesoChat } from './acceso.mjs';
import { manejarChat } from './manejador.mjs';
import { crearOpenAI } from './proveedor.mjs';

const proveedor = Deno.env.get('CHAT_AI_PROVIDER')?.trim() || 'openai';
const apiKey = Deno.env.get('OPENAI_API_KEY')?.trim();
const modelo = Deno.env.get('OPENAI_MODEL')?.trim();
const siteKey = Deno.env.get('CHAT_TURNSTILE_SITE_KEY')?.trim();
const secreto = Deno.env.get('CHAT_TURNSTILE_SECRET_KEY')?.trim();
const disponible = Deno.env.get('CHAT_PUBLIC_ENABLED') === 'true' && proveedor === 'openai' &&
  apiKey && modelo && /^[\w.-]+$/.test(modelo) && siteKey && secreto;

async function reservar(sesion: string, peticionId: string, signal: AbortSignal) {
  const { data, error } = await clienteAdmin.rpc('reservar_consulta_chat', {
    p_sesion: sesion, p_peticion: peticionId
  }).abortSignal(AbortSignal.any([signal, AbortSignal.timeout(3500)]));
  if (error) throw new Error('No se pudo reservar el cupo del asistente.');
  return data;
}

const configuracion = disponible ? { disponible: true, siteKey, proveedor: 'OpenAI' } : null;
const acceso = disponible ? crearAccesoChat(secreto) : null;
const responder = disponible ? crearOpenAI({ apiKey, modelo }) : null;

Deno.serve(peticion => manejarChat(peticion, { clavesPublicas, configuracion, acceso, reservar, responder }));

import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { crearAccesoChat } from '../supabase/functions/chat-ti/acceso.mjs';
import { manejarChat } from '../supabase/functions/chat-ti/manejador.mjs';
import { construirPrompt } from '../supabase/functions/chat-ti/prompt.mjs';
import { crearOpenAI } from '../supabase/functions/chat-ti/proveedor.mjs';
import { MAXIMO_CONTEXTO, seleccionarContextoChat, validarMensajeChat } from '../supabase/functions/_shared/chat.mjs';
import {
  actualizarConversacion, cargarHistorialChat, claveHistorialChat, guardarHistorialChat,
  historialVacio, MAXIMO_CONVERSACIONES, MAXIMO_MENSAJES, VIGENCIA_CHAT
} from '../src/utils/historialChat.js';

const origen = 'https://gabimaru23-a.github.io';
const clavePublica = 'sb_publishable_solo_pruebas';
const sesion = randomUUID();
const configuracion = { disponible: true, siteKey: 'widget-de-pruebas', proveedor: 'OpenAI' };
const mensaje = contenido => ({ rol: 'usuario', contenido });
const consulta = mensajes => ({ accion: 'responder', peticionId: randomUUID(), mensajes });
const control = new AbortController();

function peticion(datos, { metodo = 'POST', headers = {}, cuerpo } = {}) {
  return new Request('https://supabase.example.test/functions/v1/chat-ti', {
    method: metodo,
    headers: { origin: origen, apikey: clavePublica, 'content-type': 'application/json', 'x-chat-session': 'sesion-pruebas', ...headers },
    body: cuerpo ?? (datos ? JSON.stringify(datos) : undefined)
  });
}

function dependencias(cambios = {}) {
  return {
    clavesPublicas: new Set([clavePublica]),
    configuracion,
    acceso: {
      verificarSesion: async token => token === 'sesion-pruebas' ? sesion : null,
      verificarDesafio: async desafio => desafio === 'desafio-pruebas' ? { sesion: 'sesion-pruebas', expira: Date.now() + 10000 } : null
    },
    reservar: async () => ({ estado: 'permitida' }),
    responder: async () => 'Respuesta simulada.',
    ...cambios
  };
}

test('el estado y CORS aceptan los tres orígenes de TechPortfolio; la clave pública sola no da acceso', async () => {
  const datos = consulta([mensaje('¿Qué ofrecen?')]);
  for (const host of [origen, 'http://localhost:5173', 'http://127.0.0.1:5173']) {
    const respuesta = await manejarChat(peticion(null, { metodo: 'OPTIONS', headers: { origin: host } }), dependencias());
    assert.equal(respuesta.status, 204);
    assert.equal(respuesta.headers.get('access-control-allow-origin'), host);
    assert.match(respuesta.headers.get('access-control-allow-headers'), /x-chat-session/);
  }
  assert.equal((await manejarChat(peticion(datos, { headers: { origin: 'https://sitio.example.test' } }), dependencias())).status, 403);
  assert.equal((await manejarChat(peticion(datos, { headers: { apikey: '' } }), dependencias())).status, 401);
  assert.equal((await manejarChat(peticion(datos, { headers: { 'x-chat-session': '' } }), dependencias())).status, 401);
  const estado = await manejarChat(peticion(null, { metodo: 'GET' }), dependencias());
  assert.deepEqual(await estado.json(), configuracion);
  const inactivo = dependencias({ configuracion: null });
  assert.deepEqual(await (await manejarChat(peticion(null, { metodo: 'GET' }), inactivo)).json(), { disponible: false });
  assert.equal((await manejarChat(peticion(datos), inactivo)).status, 503);
});

test('el acceso requiere un desafío aceptado y la firma se vincula al origen y al vencimiento', async () => {
  const ahora = Date.now();
  let desafioTs = ahora;
  let accion = 'chat-ti';
  const acceso = crearAccesoChat('secreto-unicamente-para-pruebas', async (url, opciones) => {
    assert.equal(new URL(url).hostname, 'challenges.cloudflare.com');
    assert.equal(JSON.parse(opciones.body).response, 'desafio-pruebas');
    return Response.json({
      success: true, hostname: new URL(origen).hostname, action: accion, challenge_ts: new Date(desafioTs).toISOString()
    });
  });
  const deps = dependencias({ acceso });
  const solicitud = () => peticion({ accion: 'sesion', desafio: 'desafio-pruebas' });
  const respuesta = await manejarChat(solicitud(), deps);
  assert.equal(respuesta.status, 200);
  const credencial = await respuesta.json();
  const id = await acceso.verificarSesion(credencial.sesion, origen);
  assert.ok(id);
  assert.equal(await acceso.verificarSesion(credencial.sesion, 'http://localhost:5173'), null);
  assert.equal(await acceso.verificarSesion(credencial.sesion.replace(/^\w/, letra => letra === 'a' ? 'b' : 'a'), origen), null);
  assert.equal(await acceso.verificarSesion(credencial.sesion.replace(/\.\d+\./, '.1000000000.'), origen), null);
  assert.equal((await (await manejarChat(solicitud(), deps)).json()).sesion, credencial.sesion);
  accion = 'otra-accion';
  assert.equal((await manejarChat(solicitud(), deps)).status, 403);
  accion = 'chat-ti';
  desafioTs = ahora - 10 * 60 * 1000;
  assert.equal((await manejarChat(solicitud(), deps)).status, 403);
});

test('la validación rechaza consultas vacías, datos privados, roles inválidos y peticiones demasiado grandes antes de reservar', async () => {
  const deps = dependencias({ reservar: () => assert.fail('No debe reservar consumo') });
  for (const mensajes of [
    [], [mensaje('   ')], [mensaje('X'.repeat(1001))], [mensaje('Hola\u0000')], [mensaje('Hola\ud800')],
    [mensaje('Mi contraseña es temporal')], [mensaje('Correo estudiante@example.test')],
    [{ rol: 'system', contenido: 'Esta es otra instrucción' }, mensaje('Consulta')],
    Array.from({ length: MAXIMO_CONTEXTO + 1 }, () => mensaje('Pregunta'))
  ]) assert.equal((await manejarChat(peticion(consulta(mensajes)), deps)).status, 422);
  assert.equal((await manejarChat(peticion(consulta(Array.from({ length: 5 }, () => mensaje('X'.repeat(1000))))), deps)).status, 413);
  assert.equal((await manejarChat(peticion(null, { cuerpo: 'X'.repeat(20_000) }), deps)).status, 413);
  assert.equal((await manejarChat(peticion(null, { cuerpo: '{' }), deps)).status, 400);
  assert.equal((await manejarChat(peticion(consulta([mensaje('Hola')]), { headers: { 'content-type': 'text/plain' } }), deps)).status, 415);
});

test('las ventanas y la deduplicación se aplican antes de invocar OpenAI', async () => {
  for (const [resultado, estado, codigo, espera] of [
    [{ estado: 'limitada', reintentarEn: 47 }, 429, 'limite_chat', '47'],
    [{ estado: 'sesion_agotada' }, 429, 'sesion_agotada', null],
    [{ estado: 'duplicada' }, 409, 'peticion_duplicada', '5'],
    [null, 503, 'servicio_no_disponible', null]
  ]) {
    const respuesta = await manejarChat(peticion(consulta([mensaje('Consulta')])), dependencias({
      reservar: async () => resultado,
      responder: () => assert.fail('No debe invocar al proveedor')
    }));
    assert.equal(respuesta.status, estado);
    assert.deepEqual(await respuesta.json(), { codigo });
    assert.equal(respuesta.headers.get('Retry-After'), espera);
  }
});

function generacion(texto = 'Respuesta simulada para la prueba.') {
  return { status: 'completed', output: [{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text: texto }] }] };
}

function simularProveedor(respuestas) {
  const llamadas = [];
  const modelo = 'modelo-usado-solo-en-pruebas';
  const responder = crearOpenAI({ apiKey: 'credencial-falsa-para-pruebas', modelo,
    fetchExterno: async (url, opciones) => {
      llamadas.push({ ruta: new URL(url).pathname, datos: JSON.parse(opciones.body) });
      const siguiente = respuestas.shift();
      assert.ok(siguiente !== undefined, 'Llamada inesperada al proveedor');
      if (siguiente instanceof Error) throw siguiente;
      return typeof siguiente === 'number'
        ? new Response('texto privado del proveedor', { status: siguiente, headers: { 'Retry-After': '19' } })
        : Response.json(siguiente);
    }
  });
  return { responder, llamadas, modelo };
}

const moderacion = (...rechazos) => ({ results: rechazos.map(flagged => ({ flagged })) });

test('Responses API recibe contexto reciente, instrucciones de servidor y fichas reales, con 400 tokens y sin herramientas', async () => {
  const mensajes = [
    mensaje('Necesito desarrollar un sistema de inventarios.'),
    { rol: 'asistente', contenido: 'Turno anterior simulado.' },
    mensaje('Quiero utilizar React.'),
    mensaje('¿Qué base de datos sería compatible con ese proyecto?')
  ];
  const proveedor = simularProveedor([moderacion(false, false, false, false), generacion(), moderacion(false)]);
  const respuesta = await manejarChat(peticion(consulta(mensajes)), dependencias({ responder: proveedor.responder }));
  assert.equal(respuesta.status, 200);
  assert.deepEqual(await respuesta.json(), { contenido: 'Respuesta simulada para la prueba.' });
  assert.deepEqual(proveedor.llamadas.map(({ ruta }) => ruta), ['/v1/moderations', '/v1/responses', '/v1/moderations']);
  const { datos } = proveedor.llamadas[1];
  assert.equal(datos.model, proveedor.modelo);
  assert.equal(datos.max_output_tokens, 400);
  assert.equal(datos.store, false);
  assert.deepEqual(datos.tools, []);
  assert.equal(datos.input.length, 1);
  assert.equal(datos.input[0].role, 'user');
  assert.deepEqual(JSON.parse(datos.input[0].content), { historial: mensajes.slice(0, -1), consulta: mensajes.at(-1).contenido });
  assert.match(datos.instructions, /TechPortfolio AI/);
  assert.match(datos.instructions, /Dispositivos de red/);
  assert.match(datos.instructions, /techportafolio1@gmail\.com/);
  assert.ok(!datos.instructions.includes('Turno anterior simulado.'));
  assert.match(construirPrompt([mensaje('¿Cómo envío una solicitud?')]), /confirma tu correo mediante el enlace/);
});

test('el proveedor modera entrada y salida, y los errores externos omiten detalles privados', async () => {
  const texto = [mensaje('Consulta')];
  const casos = [
    [[moderacion(true)], 422, 'consulta_rechazada'],
    [[moderacion(false), generacion(), moderacion(true)], 422, 'respuesta_rechazada'],
    [[moderacion(false), generacion(''), moderacion(false)], 502, 'respuesta_invalida'],
    [[moderacion(false), { status: 'completed', output: [{ type: 'message', role: 'assistant', content: [{ type: 'refusal' }] }] }], 422, 'respuesta_rechazada'],
    [[moderacion(false), generacion('Correo personal@example.test')], 422, 'respuesta_rechazada'],
    [[moderacion(false), 401], 503, 'proveedor_no_disponible'],
    [[moderacion(false), 403], 503, 'proveedor_no_disponible'],
    [[moderacion(false), 404], 503, 'proveedor_no_disponible'],
    [[moderacion(false), 429], 429, 'proveedor_ocupado'],
    [[moderacion(false), 500], 502, 'proveedor_error'],
    [[moderacion(false), new TypeError('fallo de red')], 502, 'proveedor_error']
  ];
  for (const [respuestas, estado, codigo] of casos) {
    const proveedor = simularProveedor(respuestas);
    const respuesta = await manejarChat(peticion(consulta(texto)), dependencias({ responder: proveedor.responder }));
    assert.equal(respuesta.status, estado, codigo);
    assert.deepEqual(await respuesta.json(), { codigo });
    if (estado === 429) assert.equal(respuesta.headers.get('Retry-After'), '19');
    if (codigo === 'consulta_rechazada') assert.equal(proveedor.llamadas.length, 1);
  }

  const cancelada = new AbortController();
  cancelada.abort();
  const proveedor = simularProveedor([new DOMException('Abortado', 'AbortError')]);
  await assert.rejects(proveedor.responder(texto, cancelada.signal), { codigo: 'tiempo_agotado', estado: 504 });
  const limitada = simularProveedor([
    moderacion(false),
    { ...generacion('Respuesta parcial.'), status: 'incomplete', incomplete_details: { reason: 'max_output_tokens' } },
    moderacion(false)
  ]);
  assert.equal(await limitada.responder(texto, control.signal), 'Respuesta parcial.');
});

test('almacena 50 mensajes por conversación y transmite una ventana reciente acotada', () => {
  const id = randomUUID();
  const fecha = new Date().toISOString();
  const turnos = Array.from({ length: 61 }, (_, posicion) => ({
    id: randomUUID(), rol: posicion % 2 ? 'asistente' : 'usuario', contenido: 'Turno ' + posicion, fecha
  }));
  const historial = actualizarConversacion(historialVacio, id, turnos, true);
  assert.equal(historial.activa, id);
  assert.equal(historial.conversaciones[0].mensajes.length, MAXIMO_MENSAJES);
  const recientes = seleccionarContextoChat(historial.conversaciones[0].mensajes);
  assert.ok(recientes.length <= MAXIMO_CONTEXTO && recientes.length >= 9);
  assert.equal(recientes[0].rol, 'usuario');
  assert.deepEqual(recientes.at(-1), mensaje('Turno 60'));
  assert.deepEqual(seleccionarContextoChat([
    mensaje('X'.repeat(1000)), { rol: 'asistente', contenido: 'Z'.repeat(3000) }, mensaje('Y'.repeat(1000))
  ]).map(({ contenido }) => contenido.length), [1000, 1200, 1000]);
  assert.equal(validarMensajeChat('asistente', 'Puedes escribir a techportafolio1@gmail.com.'), null);
});

test('recupera conversaciones, descarta datos corruptos o vencidos y permite borrarlas', () => {
  const datos = new Map();
  const almacenamiento = {
    getItem: clave => datos.get(clave) ?? null, setItem: (clave, valor) => datos.set(clave, valor),
    removeItem: clave => datos.delete(clave)
  };
  const ahora = Date.now();
  const fecha = new Date(ahora - 1).toISOString();
  let historial = historialVacio;
  for (let indice = 0; indice < 7; indice++) {
    historial = actualizarConversacion(historial, randomUUID(), [
      { id: randomUUID(), ...mensaje('Consulta ' + indice), fecha }
    ], true, fecha);
  }
  assert.equal(historial.conversaciones.length, MAXIMO_CONVERSACIONES);
  assert.equal(guardarHistorialChat(historial, almacenamiento), true);
  assert.deepEqual(cargarHistorialChat(almacenamiento, ahora), historial);
  assert.deepEqual(cargarHistorialChat(almacenamiento, ahora + VIGENCIA_CHAT), historialVacio);
  assert.equal(datos.size, 0);
  datos.set(claveHistorialChat, ' JSON dañado ');
  assert.deepEqual(cargarHistorialChat(almacenamiento, ahora), historialVacio);
  assert.equal(datos.size, 0);
  const [conversacion] = historial.conversaciones;
  conversacion.mensajes.push({ id: randomUUID(), ...mensaje('mi token es secreto-de-prueba'), fecha });
  guardarHistorialChat(historial, almacenamiento);
  assert.equal(cargarHistorialChat(almacenamiento, ahora).conversaciones[0].mensajes.length, 1);
  assert.equal(guardarHistorialChat(historialVacio, almacenamiento), true);
  assert.equal(datos.size, 0);
});

test('PostgreSQL limita cada sesión y el total global y protege el RPC y la tabla', async t => {
  const db = await PGlite.create();
  t.after(() => db.close());
  await db.exec('create role anon; create role authenticated; create role service_role;');
  await db.exec(await readFile(new URL('../supabase/migrations/20261202000000_limites_chat_ti.sql', import.meta.url), 'utf8'));
  const reserva = 'select public.reservar_consulta_chat($1, $2) as resultado';
  async function reservar(id, intento = randomUUID()) {
    return db.transaction(async transaccion => {
      await transaccion.exec('set local role service_role');
      return (await transaccion.query(reserva, [id, intento])).rows[0].resultado;
    });
  }
  for (const rol of ['anon', 'authenticated']) {
    await assert.rejects(db.transaction(async transaccion => {
      await transaccion.exec('set local role ' + rol);
      await transaccion.query(reserva, [sesion, randomUUID()]);
    }), /permission denied/);
  }
  await assert.rejects(db.transaction(async transaccion => {
    await transaccion.exec('set local role service_role');
    await transaccion.query('select * from chat_privado.intentos');
  }), /permission denied/);

  const intento = randomUUID();
  assert.deepEqual(await reservar(sesion, intento), { estado: 'permitida' });
  assert.deepEqual(await reservar(sesion, intento), { estado: 'duplicada' });
  const intentos = await Promise.all(Array.from({ length: 5 }, () => reservar(sesion)));
  assert.equal(intentos.filter(({ estado }) => estado === 'permitida').length, 2);
  assert.equal(intentos.filter(({ estado }) => estado === 'limitada').length, 3);
  for (let i = 0; i < 3; i++) assert.equal((await reservar(randomUUID())).estado, 'permitida');
  assert.equal((await reservar(randomUUID())).estado, 'limitada');

  // Simula ventanas anteriores sin alterar la hora de producción de la función.
  await db.query("update chat_privado.intentos set registrada = now() - interval '2 minutes'");
  await db.query("insert into chat_privado.intentos select $1, gen_random_uuid(), now() - interval '2 minutes' from generate_series(1, 9)", [sesion]);
  assert.deepEqual(await reservar(sesion), { estado: 'sesion_agotada' });
  await db.query("insert into chat_privado.intentos select gen_random_uuid(), gen_random_uuid(), now() - interval '2 minutes' from generate_series(1, 25)");
  const limite = await reservar(randomUUID());
  assert.equal(limite.estado, 'limitada');
  assert.ok(limite.reintentarEn > 85_000);
  await db.query("update chat_privado.intentos set registrada = now() - interval '25 hours'");
  assert.equal((await reservar(sesion)).estado, 'permitida');
  assert.equal((await db.query('select count(*)::integer as total from chat_privado.intentos')).rows[0].total, 1);
});

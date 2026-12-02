import { useCallback, useEffect, useRef, useState } from 'react';
import { Bot, Send } from 'lucide-react';
import AccesoChat from './AccesoChat.jsx';
import { contactoOficial } from '../data/portafolio.js';
import { consultarChat, estadoChat, FalloChat, invalidarSesionChat, obtenerSesionChat } from '../utils/chatIA.js';
import {
  actualizarConversacion, cargarHistorialChat, claveHistorialChat, guardarHistorialChat, historialVacio, nuevoMensajeChat
} from '../utils/historialChat.js';
import { MAXIMO_CONSULTA, seleccionarContextoChat, validarMensajeChat } from '../../supabase/functions/_shared/chat.mjs';

const sugerencias = [
  '¿Qué servicios ofrece TechPortfolio?',
  'Necesito un sistema de inventarios.',
  '¿Qué tecnologías utilizan?',
  '¿Cómo puedo solicitar un proyecto?'
];
const horaLocal = new Intl.DateTimeFormat('es-CO', { hour: 'numeric', minute: '2-digit' });
const fechaLocal = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short' });

function buscarConversacion(historial, id = historial.activa) {
  return historial.conversaciones.find(conversacion => conversacion.id === id);
}

export default function ChatAsistente({ alSolicitarProyecto }) {
  const [historial, setHistorial] = useState(() => cargarHistorialChat() ?? historialVacio);
  const [sinPersistencia, setSinPersistencia] = useState(false);
  const [estado, setEstado] = useState(null);
  const [errorEstado, setErrorEstado] = useState(null);
  const [revision, setRevision] = useState(0);
  const [sesion, setSesion] = useState(obtenerSesionChat);
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [fallo, setFallo] = useState(null);
  const [bloqueadoHasta, setBloqueadoHasta] = useState(0);
  const respaldo = useRef(null);
  const peticion = useRef(null);
  const area = useRef(null);
  const entrada = useRef(null);

  const mensajes = buscarConversacion(historial)?.mensajes ?? [];
  const ultimo = mensajes.at(-1);
  const activo = Boolean(estado?.disponible && sesion);
  const puedeEnviar = activo && !enviando && !bloqueadoHasta;

  useEffect(() => {
    const control = new AbortController();
    estadoChat(control.signal).then(datos => {
      if (!control.signal.aborted) setEstado(datos);
    }).catch(error => {
      if (!control.signal.aborted) setErrorEstado(error);
    });
    return () => control.abort();
  }, [revision]);

  useEffect(() => {
    function sincronizar(evento) {
      if (evento.key !== claveHistorialChat && evento.key !== null) return;
      const guardado = cargarHistorialChat();
      if (guardado && !respaldo.current) setHistorial(guardado);
    }
    window.addEventListener('storage', sincronizar);
    return () => {
      window.removeEventListener('storage', sincronizar);
      peticion.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (!sesion) return;
    const reloj = setTimeout(() => {
      invalidarSesionChat();
      setSesion(null);
    }, Math.max(0, sesion.expira - Date.now()));
    return () => clearTimeout(reloj);
  }, [sesion]);

  useEffect(() => {
    if (!bloqueadoHasta) return;
    const reloj = setTimeout(() => setBloqueadoHasta(0), Math.max(0, bloqueadoHasta - Date.now()));
    return () => clearTimeout(reloj);
  }, [bloqueadoHasta]);

  useEffect(() => {
    area.current.scrollTop = area.current.scrollHeight;
  }, [historial, enviando]);

  const autorizar = useCallback(acceso => {
    setSesion(acceso);
    requestAnimationFrame(() => entrada.current?.focus());
  }, []);

  function guardar(cambiar) {
    const actual = respaldo.current ?? cargarHistorialChat() ?? historial;
    const cambio = cambiar(actual);
    if (actual !== cambio) {
      const guardado = guardarHistorialChat(cambio);
      respaldo.current = guardado ? null : cambio;
      setSinPersistencia(!guardado);
      setHistorial(cambio);
    }
    return cambio;
  }

  function cambiarConversacion(id) {
    peticion.current?.abort();
    peticion.current = null;
    setEnviando(false);
    setTexto('');
    setFallo(null);
    guardar(actual => ({ ...actual, activa: id }));
  }

  function borrarHistorial() {
    if (!window.confirm('¿Eliminar todas las conversaciones guardadas en este navegador?')) return;
    cambiarConversacion(null);
    guardar(() => historialVacio);
  }

  async function enviar(consulta, reintentar = false) {
    if (!puedeEnviar || peticion.current) return;
    const acceso = obtenerSesionChat();
    if (!acceso) {
      setSesion(null);
      return;
    }

    const error = validarMensajeChat('usuario', consulta);
    if (error) {
      if (consulta.trim()) setFallo(new FalloChat(error));
      return;
    }
    const control = new AbortController();
    peticion.current = control;
    setEnviando(true);
    setFallo(null);
    setTexto('');

    let id = historial.activa;
    const mensaje = reintentar ? ultimo : nuevoMensajeChat('usuario', consulta.trim());
    try {
      const actual = reintentar ? respaldo.current ?? cargarHistorialChat() ?? historial : guardar(previo => {
        id = previo.activa ?? crypto.randomUUID();
        const anteriores = buscarConversacion(previo, id)?.mensajes ?? [];
        return actualizarConversacion(previo, id, [...anteriores, mensaje], true);
      });
      const conversacion = buscarConversacion(actual, id);
      if (conversacion?.mensajes.at(-1)?.id !== mensaje.id) {
        setHistorial(actual);
        return;
      }
      const contenido = await consultarChat(seleccionarContextoChat(conversacion.mensajes), acceso, control.signal);
      if (control.signal.aborted) return;
      guardar(previo => {
        const mensajesGuardados = buscarConversacion(previo, id)?.mensajes;
        const posicion = mensajesGuardados?.findIndex(item => item.id === mensaje.id) ?? -1;
        if (posicion === -1) return previo;
        const respuesta = nuevoMensajeChat('asistente', contenido);
        const actualizados = [...mensajesGuardados];
        actualizados.splice(posicion + 1, 0, respuesta);
        return actualizarConversacion(previo, id, actualizados);
      });
    } catch (error) {
      if (control.signal.aborted) return;
      setFallo(error);
      if (error.reintentarEn) setBloqueadoHasta(Date.now() + error.reintentarEn * 1000);
      if (['sesion_vencida', 'sesion_agotada'].includes(error.codigo)) {
        invalidarSesionChat();
        setSesion(null);
      }
      if (['no_configurado', 'proveedor_no_disponible'].includes(error.codigo)) setEstado({ disponible: false });
      if (['consulta_rechazada', 'datos_privados'].includes(error.codigo)) {
        guardar(previo => {
          const guardados = buscarConversacion(previo, id)?.mensajes;
          return guardados ? actualizarConversacion(previo, id, guardados.filter(item => item.id !== mensaje.id)) : previo;
        });
      }
    } finally {
      if (peticion.current === control && !control.signal.aborted) {
        peticion.current = null;
        setEnviando(false);
      }
    }
  }

  return (
    <section className="card chat" aria-labelledby="chat-titulo">
      <header className="chat-cabecera">
        <span className="contact-icon" aria-hidden="true"><Bot size={25} /></span>
        <div>
          <h2 id="chat-titulo">TechPortfolio AI</h2>
          <p>Asistente de soluciones tecnológicas</p>
        </div>
        <button type="button" className="btn secondary" onClick={alSolicitarProyecto}>Solicitar proyecto</button>
      </header>

      {historial.conversaciones.length > 0 && (
        <div className="chat-historial">
          <select aria-label="Conversaciones guardadas" value={historial.activa ?? ''}
            onChange={evento => cambiarConversacion(evento.target.value)}>
            <option value="" disabled>Conversaciones guardadas</option>
            {historial.conversaciones.map(({ id, mensajes, actualizada }) => (
              <option key={id} value={id}>
                {fechaLocal.format(new Date(actualizada))} · {mensajes[0].contenido.replace(/\s+/g, ' ').slice(0, 44)}
              </option>
            ))}
          </select>
          <button type="button" className="btn secondary" onClick={() => cambiarConversacion(null)}>Nueva conversación</button>
          <button type="button" className="btn secondary" onClick={borrarHistorial}>Eliminar historial local</button>
        </div>
      )}
      {sinPersistencia && <p role="status">El navegador bloqueó el almacenamiento. La conversación quedará abierta en esta página.</p>}

      <div className="chat-conversacion" ref={area} role="log" aria-label="Conversación con TechPortfolio AI" tabIndex={0}>
        {mensajes.length === 0
          ? <p className="chat-bienvenida">Hola. Puedo ayudarte a elegir una solución tecnológica o encontrar proyectos del catálogo que se relacionen con tu idea.</p>
          : <ul className="chat-mensajes" role="list">
            {mensajes.map(mensaje => (
              <li key={mensaje.id} className={`chat-mensaje chat-${mensaje.rol}`}>
                <div>
                  <strong>{mensaje.rol === 'usuario' ? 'Tú' : 'TechPortfolio AI'}</strong>
                  <time dateTime={mensaje.fecha}>{horaLocal.format(new Date(mensaje.fecha))}</time>
                </div>
                <p>{mensaje.contenido}</p>
              </li>
            ))}
          </ul>}
        {enviando && <p className="chat-procesando">TechPortfolio AI está preparando la respuesta…</p>}
      </div>

      {mensajes.length === 0 && (
        <div className="chat-sugerencias" aria-label="Consultas sugeridas">
          {sugerencias.map(sugerencia => (
            <button key={sugerencia} type="button" className="btn secondary" disabled={!puedeEnviar}
              onClick={() => enviar(sugerencia)}>{sugerencia}</button>
          ))}
        </div>
      )}

      <p className="chat-privacidad" id="chat-privacidad">
        El historial se guarda en este navegador. El chat envía tus consultas y parte de la conversación a OpenAI.
        Evita compartir datos personales o contraseñas.{' '}
        <a className="text-link" href={`mailto:${contactoOficial.email}?subject=Reporte%20TechPortfolio%20AI`}>Reportar una respuesta</a>
      </p>
      {estado?.disponible && !sesion && <AccesoChat siteKey={estado.siteKey} alAutorizar={autorizar} />}
      {!estado && !errorEstado && <p role="status">Comprobando si el asistente está disponible…</p>}
      {(errorEstado || estado?.disponible === false) && (
        <div className="chat-respuesta" role="status">
          <p className="form-warning">{errorEstado?.message ?? fallo?.message ?? new FalloChat('no_configurado').message}</p>
          {errorEstado && <button className="btn secondary" type="button" onClick={() => {
            setErrorEstado(null);
            setRevision(valor => valor + 1);
          }}>Comprobar disponibilidad</button>}
        </div>
      )}
      {fallo && estado?.disponible && <p className="form-warning chat-error" role="alert">{fallo.message}</p>}
      {estado?.disponible && ultimo?.rol === 'usuario' && !enviando && (fallo?.reintentable ?? true) && (
        <button className="btn secondary chat-reintentar" type="button" disabled={!puedeEnviar}
          onClick={() => enviar(ultimo.contenido, true)}>Reintentar</button>
      )}

      <form className="chat-formulario" aria-label="Enviar una consulta a TechPortfolio AI" onSubmit={evento => {
        evento.preventDefault();
        enviar(texto);
      }}>
        <label htmlFor="chat-consulta">Tu consulta</label>
        <div className="chat-entrada">
          <textarea id="chat-consulta" ref={entrada} value={texto} rows={2} maxLength={MAXIMO_CONSULTA}
            aria-describedby="chat-privacidad chat-longitud" disabled={!activo}
            onChange={evento => setTexto(evento.target.value)}
            onKeyDown={evento => {
              if (evento.key !== 'Enter' || evento.shiftKey || evento.nativeEvent.isComposing) return;
              evento.preventDefault();
              enviar(texto);
            }} />
          <button type="submit" className="btn primary" disabled={!puedeEnviar || !texto.trim()}>
            <Send size={17} aria-hidden="true" /> Enviar
          </button>
        </div>
        <small id="chat-longitud">{texto.length} / {MAXIMO_CONSULTA}</small>
      </form>
    </section>
  );
}

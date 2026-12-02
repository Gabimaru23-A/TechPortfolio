import { useEffect, useRef, useState } from 'react';
import { autorizarChat, cargarTurnstile, FalloChat } from '../utils/chatIA.js';

export default function AccesoChat({ siteKey, alAutorizar }) {
  const [activando, setActivando] = useState(false);
  const [error, setError] = useState('');
  const contenedor = useRef(null);

  useEffect(() => {
    if (!activando) return;
    const control = new AbortController();
    let turnstile;
    let widget;
    let verificando = false;

    function fallar(error = new FalloChat('verificacion_rechazada')) {
      if (control.signal.aborted) return;
      setError(error.message);
      setActivando(false);
    }

    async function verificar(token) {
      if (verificando || control.signal.aborted) return;
      verificando = true;
      try {
        const acceso = await autorizarChat(token, control.signal);
        if (!control.signal.aborted) alAutorizar(acceso);
      } catch (error) {
        fallar(error);
      }
    }

    cargarTurnstile().then(api => {
      if (control.signal.aborted) return;
      turnstile = api;
      widget = api.render(contenedor.current, {
        sitekey: siteKey,
        action: 'chat-ti',
        theme: 'dark',
        language: 'es',
        size: window.matchMedia('(max-width: 420px)').matches ? 'compact' : 'normal',
        retry: 'never',
        'refresh-expired': 'never',
        'refresh-timeout': 'never',
        'response-field': false,
        'error-callback': () => { fallar(new FalloChat('verificacion_no_disponible')); return true; },
        'expired-callback': () => fallar(),
        'timeout-callback': () => fallar(),
        callback: verificar
      });
    }).catch(() => fallar(new FalloChat('verificacion_no_disponible')));

    return () => {
      control.abort();
      if (widget !== undefined) turnstile.remove(widget);
    };
  }, [activando, alAutorizar, siteKey]);

  return (
    <div className="chat-acceso">
      <p id="chat-condiciones">Si eres menor de edad, usa el chat con el permiso de tu madre, padre o tutor.
        Al activarlo, aceptas el envío de tus consultas a OpenAI y la verificación de acceso con Cloudflare.</p>
      {error && <p role="alert" className="form-warning">{error}</p>}
      {activando
        ? <div ref={contenedor} aria-label="Verificación de acceso" />
        : <button type="button" className="btn secondary" aria-describedby="chat-condiciones" onClick={() => {
          setError('');
          setActivando(true);
        }}>Activar chat</button>}
    </div>
  );
}

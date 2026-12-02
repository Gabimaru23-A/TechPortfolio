import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export default function CarruselPropuesta({ diapositivas, tituloId }) {
  const [posicion, setPosicion] = useState(0);
  const total = diapositivas.length;
  if (!total) return null;

  const indice = posicion % total;
  const { id, titulo, texto, icono: Icono } = diapositivas[indice];

  function avanzar(pasos) {
    setPosicion(anterior => (anterior + pasos + total) % total);
  }

  function navegar(evento) {
    if (total === 1 || evento.altKey || evento.ctrlKey || evento.metaKey) return;
    switch (evento.key) {
      case 'ArrowLeft': avanzar(-1); break;
      case 'ArrowRight': avanzar(1); break;
      case 'Home': setPosicion(0); break;
      case 'End': setPosicion(total - 1); break;
      default: return;
    }
    evento.preventDefault();
  }

  return (
    <div className="card carrusel-propuesta" role="group" aria-roledescription="carrusel"
      aria-labelledby={tituloId} tabIndex={total > 1 ? 0 : undefined} onKeyDown={navegar}>
      <div aria-live="polite" aria-atomic="true">
        <article className="carrusel-diapositiva" key={id} aria-roledescription="diapositiva"
          aria-label={`${indice + 1} de ${total}`}>
          <span className="tile-icon" aria-hidden="true"><Icono size={26} /></span>
          <div>
            <h3>{titulo}</h3>
            <p>{texto}</p>
          </div>
        </article>
      </div>
      {total > 1 && (
        <div className="carrusel-controles">
          <div className="carrusel-botones">
            <button type="button" className="btn secondary" onClick={() => avanzar(-1)}>
              <ChevronLeft size={17} aria-hidden="true" /> Anterior
            </button>
            <button type="button" className="btn secondary" onClick={() => avanzar(1)}>
              Siguiente <ChevronRight size={17} aria-hidden="true" />
            </button>
          </div>
          <div className="carrusel-indicadores" role="group" aria-label="Posición del carrusel">
            {diapositivas.map((diapositiva, orden) => (
              <button type="button" key={diapositiva.id}
                aria-label={`${orden + 1} de ${total}. ${diapositiva.titulo}`}
                aria-current={orden === indice ? 'true' : undefined}
                onClick={() => setPosicion(orden)}>
                <span aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

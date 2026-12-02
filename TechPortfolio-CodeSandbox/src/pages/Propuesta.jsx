import { FileText, Layers, LifeBuoy, Monitor } from 'lucide-react';
import { Link } from 'react-router-dom';
import CarruselPropuesta from '../components/CarruselPropuesta.jsx';
import PageHeading from '../components/PageHeading.jsx';
import { propuestaDeValor, soluciones } from '../data/portafolio.js';

const iconosSoluciones = { web: Monitor, informacion: Layers, documentacion: FileText, soporte: LifeBuoy };
const diapositivas = soluciones.map(solucion => ({ ...solucion, icono: iconosSoluciones[solucion.id] }));

const etapas = [
  { titulo: 'Identificación de necesidades', texto: 'Definir qué debe resolver la herramienta, quién la usará y qué condiciones debe cumplir.' },
  { titulo: 'Diseño de soluciones', texto: 'Organizar las pantallas y los datos en torno a las tareas que las personas necesitan completar.' },
  { titulo: 'Desarrollo de componentes', texto: 'Construir las vistas con piezas reutilizables y comportamientos coherentes.' },
  { titulo: 'Validación funcional', texto: 'Recorrer las rutas, probar datos válidos e inválidos y comprobar la interacción con teclado y en pantallas pequeñas.' },
  { titulo: 'Mantenimiento y mejora', texto: 'Registrar decisiones y aplicar cambios verificables al contenido, los estilos o la lógica.' }
];

export default function Propuesta() {
  return (
    <section className="container section page value-page">
      <PageHeading label="SERVICIOS Y PROCESO" title="Propuesta de" emphasis="valor">
        {propuestaDeValor}
      </PageHeading>

      <section className="value-services" aria-labelledby="soluciones-titulo">
        <div className="section-row">
          <h2 id="soluciones-titulo">Soluciones tecnológicas</h2>
        </div>
        <CarruselPropuesta diapositivas={diapositivas} tituloId="soluciones-titulo" />
      </section>

      <section className="value-process" aria-labelledby="metodologia-titulo">
        <div className="timeline-heading">
          <h2 id="metodologia-titulo">Enfoque profesional</h2>
        </div>
        <ol className="process-list" role="list">
          {etapas.map(({ titulo, texto }) => (
            <li className="process-step" key={titulo}>
              <h3>{titulo}</h3>
              <p>{texto}</p>
            </li>
          ))}
        </ol>
      </section>

      <div className="value-cta">
        <div>
          <h2>Hablemos de tu proyecto</h2>
          <p>Cuéntanos qué tarea quieres facilitar, quién la realiza y qué información necesita.</p>
        </div>
        <Link to="/contacto" className="btn blue">Contactar</Link>
      </div>
    </section>
  );
}

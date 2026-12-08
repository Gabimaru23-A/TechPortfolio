# TechPortfolio

Portafolio web de soluciones TI desarrollado con React, JavaScript, Vite y CSS. Presenta el perfil de su autor, un catálogo de doce proyectos y un formulario de solicitudes con Supabase y EmailJS.

## Instalación y ejecución

Requiere Node.js 22 o superior y npm. Desde la raíz del repositorio:

```bash
cd TechPortfolio-CodeSandbox
npm ci
npm run dev
```

Abre la URL que indica Vite. Si abriste la raíz del repositorio en VS Code, puedes usar **Terminal → Ejecutar tarea → TechPortfolio: iniciar Vite** para arrancar el servidor desde la carpeta de la aplicación. Después de cambiar `.env.local`, detén la tarea y vuelve a ejecutarla.

Para verificar el proyecto y previsualizar la compilación:

```bash
npm test
npm run test:e2e
npm run build
npm run preview
```

Vite escribe la compilación en `dist/`. El sitio funciona en un servidor estático y admite publicación desde un subdirectorio. Las rutas usan `HashRouter` y se pueden recargar sin configurar redirecciones en el servidor.

## Despliegue en GitHub Pages

El sitio público está disponible en [TechPortfolio](https://gabimaru23-a.github.io/TechPortfolio/).

GitHub Actions instala las dependencias, ejecuta `npm test` y publica `TechPortfolio-CodeSandbox/dist` al actualizar el código en `main`. La compilación usa el modo `github-pages`, que configura Vite con la base `/TechPortfolio/`. Los enlaces directos a las vistas conservan ese prefijo, por ejemplo [Proyectos](https://gabimaru23-a.github.io/TechPortfolio/#/proyectos). [Workflow de publicación](https://github.com/Gabimaru23-A/TechPortfolio/actions/workflows/pages.yml)

Para revisar esa compilación localmente, ejecuta desde esta carpeta:

```bash
npm run build -- --mode github-pages
npm run preview -- --mode github-pages
```

- En **Settings → Pages → Build and deployment → Source**, GitHub Pages usa **GitHub Actions**. [Ajustes de Pages](https://github.com/Gabimaru23-A/TechPortfolio/settings/pages)
- Tras activar Supabase, añade `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` en **Settings → Secrets and variables → Actions → Variables → Repository variables**. Si ambas están vacías, Contacto ofrece el correo oficial y deshabilita el registro hasta que el backend esté disponible. Para reemplazar el perfil de LinkedIn definido en `src/data/site.js`, agrega `VITE_LINKEDIN_URL` con la URL HTTPS de otro perfil bajo `/in/`. Aplica cambios en las variables desde **Actions → Publicar TechPortfolio en GitHub Pages → Run workflow**, seleccionando `main`. [Variables de Actions](https://github.com/Gabimaru23-A/TechPortfolio/settings/variables/actions)

## Vistas

| Vista | Ruta | Funcionalidad |
| --- | --- | --- |
| Inicio | `#/` | Presentación, tres elementos de biografía, competencias y tres destacados del catálogo. |
| Proyectos | `#/proyectos` | Doce fichas, filtros combinables de categoría y tecnología, diez fichas por página, detalle lateral y reintento de carga. |
| Tecnologías | `#/tecnologias` | Uso de React, JavaScript y CSS, herramientas de IA, formación académica y tres experiencias ficticias. |
| Propuesta de valor | `#/propuesta` | Carrusel de cuatro soluciones tecnológicas, sección de enfoque profesional y enlace al formulario. |
| Contacto | `#/contacto` | Formulario de registro, verificación por correo, seguimiento y cinco testimonios ficticios. |

El parámetro `proyecto` permite enlazar directamente a una ficha, por ejemplo `#/proyectos?proyecto=TP-003`. El diálogo se puede cerrar con su botón, con Escape o pulsando fuera del panel. Al cerrar, el foco vuelve al botón de la ficha cuando está disponible.

El formulario de Contacto exige sus cinco campos: nombre, apellidos, correo, teléfono y descripción. Nombre y apellidos reciben solo letras y espacios, con un máximo de 20 caracteres, y el teléfono recibe solo números. Al registrar la solicitud se muestra un mensaje de agradecimiento con el código de seguimiento.

El carrusel de Propuesta de valor reutiliza las soluciones de `src/data/portafolio.js`. Puedes avanzar con los botones o las flechas, elegir un indicador y usar Inicio o Fin para ir a la primera o última diapositiva. El cambio de diapositiva conserva el foco y respeta la preferencia de movimiento reducido.

En `src/data/site.js` se editan el perfil, los tres elementos de biografía, la trayectoria y los testimonios. `avisosDemostracion` reúne las leyendas visibles de cada sección. Conserva esas leyendas para los ejemplos y ajusta la correspondiente cuando sustituyas una sección por datos reales; un aviso vacío no se muestra. Los enlaces de GitHub y LinkedIn también se definen en ese archivo.

## Configuración de enlaces y contacto

El correo oficial es **techportafolio1@gmail.com**. La configuración pública compartida está en `src/data/portafolio.js`. Contacto y el pie de página lo muestran como enlace de correo.

### Migraciones y Edge Functions

Desde `TechPortfolio-CodeSandbox`, usa la CLI de Supabase 3 con una cuenta autorizada. Revisa el historial y la simulación antes de aplicar las migraciones pendientes.

```bash
npx supabase@3.4.0 login
npx supabase@3.4.0 link --project-ref zuezuzibfkodtjnvlhzw
npx supabase@3.4.0 migration list --remote
npx supabase@3.4.0 db push --remote --dry-run --skip-vault
npx supabase@3.4.0 db push --remote --skip-vault
npx supabase@3.4.0 functions deploy solicitudes --use-api
npx supabase@3.4.0 functions deploy notificar-solicitudes --use-api
npx supabase@3.4.0 functions deploy chat-ti --use-api --yes
```

Las dos primeras migraciones crean el registro y protegen la cola. La tercera registra las invocaciones de Cron y permite consumir cada una una sola vez. `solicitudes` valida la clave publicable, la sesión emitida por Supabase Auth y el correo confirmado del titular. `notificar-solicitudes` autoriza la firma del trabajo programado. Ambas usan `SUPABASE_URL` y las claves de servidor que inyecta la plataforma. Para añadir orígenes locales aparte del puerto `5173`, define la lista completa en `SOLICITUDES_ALLOWED_ORIGINS` bajo **Edge Functions → Secrets**. [Despliegue de Edge Functions](https://supabase.com/docs/guides/functions/deploy) · [Variables de Edge Functions](https://supabase.com/docs/guides/functions/secrets)

### Configurar la verificación por correo

1. En **Supabase → Authentication → URL Configuration**, usa `https://gabimaru23-a.github.io/TechPortfolio/` como **Site URL**. En **Redirect URLs** agrega esa misma URL y `http://localhost:5173/`. Ambas figuran en `supabase/config.toml`. Conserva **Confirm email** habilitado y permite el registro en **Sign In / Providers → Email**. [Enlaces de acceso de Supabase](https://supabase.com/docs/guides/auth/auth-email-passwordless)
2. En **Authentication → Email → SMTP Settings**, configura un proveedor SMTP autorizado. Introduce su host, puerto, usuario y contraseña SMTP y un remitente verificado. El proveedor integrado se limita a cuentas del equipo y a dos mensajes por hora por proyecto. Una vez habilitado el SMTP propio, revisa **Authentication → Rate Limits → Emails sent per hour**. Empieza con 30 correos/hora o una cifra menor si la cuota contratada lo exige. Mantén activas la verificación de correo y las restricciones por usuario e IP. Los valores `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` se configuran en `.env.local` y en GitHub Actions. [SMTP de Supabase Auth](https://supabase.com/docs/guides/auth/auth-smtp) · [Límites de Auth](https://supabase.com/docs/guides/auth/rate-limits) · [Despliegue en GitHub Pages](#despliegue-en-github-pages)
3. En **Authentication → Email Templates**, pega el contenido de [confirmar-correo.html](supabase/templates/confirmar-correo.html) en **Confirm signup**, para usuarios nuevos, y en **Magic Link**, para usuarios existentes. Puedes usar el asunto **Confirma tu correo en TechPortfolio** en ambas. La plantilla usa el hash temporal en el fragmento de la URL y permite confirmar desde otro navegador o dispositivo. TechPortfolio también acepta los enlaces predeterminados `{{ .ConfirmationURL }}` en el navegador que los solicitó mediante PKCE. [Plantillas de Auth](https://supabase.com/docs/guides/auth/auth-email-templates) · [Flujo PKCE](https://supabase.com/docs/guides/auth/sessions/pkce-flow)

El formulario y el seguimiento comparten una espera local de 90 segundos por correo, que se conserva al recargar. Un rechazo HTTP 429 impone una espera común a los nuevos intentos. Si Supabase devuelve un plazo mayor en `Retry-After` y el navegador puede leer la cabecera, la espera se amplía. Supabase aplica además sus propios límites por proyecto, IP y correo.

El visitante solicita el enlace con **Confirmar mi correo**. Al volver, TechPortfolio retira los parámetros de autenticación de la URL y abre Contacto. El borrador se cifra en IndexedDB y se puede recuperar durante una hora en el mismo navegador. En otro dispositivo, el enlace con hash muestra el correo confirmado y permite completar el formulario. El navegador conserva la sesión en memoria. El verificador PKCE se guarda con caducidad para que el retorno funcione en otra pestaña.

La solicitud se registra cuando el visitante pulsa **Enviar solicitud** después de confirmar su correo. PostgreSQL asigna un UUID y encola un único correo de recepción en EmailJS. Para consultar el estado, el visitante confirma el correo asociado y usa el UUID de seguimiento. La respuesta contiene el estado y su fecha. Las solicitudes nuevas también quedan vinculadas al identificador de Supabase Auth. Las filas previas conservan la consulta con el código y el correo confirmado.

### Autorizar EmailJS y programar los avisos

1. En **EmailJS → Account → Security → API Settings**, activa **Allow EmailJS API for non-browser applications** y **Use Private Key**. Verifica en la cuenta que un navegador con la clave publicable anterior carezca de permiso para enviar. La aplicación publicada usa exclusivamente el servidor para enviar, incluidas las confirmaciones. [Autorización de EmailJS](https://www.emailjs.com/docs/sdk/options/#privatekey) · [REST de EmailJS](https://www.emailjs.com/docs/rest-api/send/)
2. En **EmailJS → Email Templates → `template_72768ef`**, configura **To Email** con `{{email}}`, **Subject** con `{{asunto}}` y **Cc** y **Reply-To** con `techportafolio1@gmail.com`. Incluye `{{codigo}}` y `{{estado}}` en el cuerpo. Usa la sección condicional para que únicamente la confirmación incluya los detalles. [Variables dinámicas de EmailJS](https://www.emailjs.com/docs/user-guide/dynamic-variables-templates/)

   ```html
   <p>Hola, {{nombre}} {{apellidos}}.</p>
   <p>Código de seguimiento: {{codigo}}</p>
   <p>Estado: {{estado}}</p>
   {{#es_confirmacion}}
   <p>Correo: {{email}}</p>
   <p>Teléfono: {{telefono}}</p>
   <p>Empresa: {{empresa}}</p>
   <p>Descripción: {{descripcion}}</p>
   {{#fecha}}<p>Confirmación emitida el {{fecha}}.</p>{{/fecha}}
   {{/es_confirmacion}}
   {{^es_confirmacion}}
   <p>Consulta las novedades en <a href="https://gabimaru23-a.github.io/TechPortfolio/#/contacto">Contacto de TechPortfolio</a> con tu código de seguimiento y tu correo verificado.</p>
   {{/es_confirmacion}}
   ```

3. En **Supabase → Edge Functions → Secrets**, añade `EMAILJS_SERVICE_ID`, `EMAILJS_PUBLIC_KEY`, `EMAILJS_PRIVATE_KEY` y `NOTIFICACIONES_JOB_TOKEN`. Genera el último con 32 bytes aleatorios y guarda el mismo valor en **Supabase → Vault → Create secret** con el nombre `techportfolio_notificaciones_job_token`. Mantén los secretos en Supabase. [Configuración de secretos](https://supabase.com/docs/guides/functions/secrets) · [Vault](https://supabase.com/docs/guides/database/vault)
4. Habilita `pg_cron`, `pg_net` y `pgcrypto` en **Supabase → Database → Extensions**. Con las migraciones aplicadas y el despachador desplegado, ejecuta el siguiente comando desde `TechPortfolio-CodeSandbox`. El archivo actualiza el trabajo existente `techportfolio-notificaciones` para que se ejecute cada minuto. En una instalación nueva, crea primero ese trabajo en **Integrations → Cron → Jobs**. [SQL de configuración](supabase/cron/notificaciones.sql) · [Cron](https://supabase.com/docs/guides/cron/quickstart)

   ```bash
   npx supabase@3.4.0 db query --remote --file supabase/cron/notificaciones.sql
   ```

`pg_net` envía la petición después de confirmar la transacción, así que PostgreSQL solo encola la llamada. El trabajo usa el secreto de Vault para firmar el UUID de la invocación con HMAC-SHA256. La cola de red recibe el UUID y su firma. La Edge Function acepta cada invocación una vez y durante 90 segundos. El historial de Cron registra un error si falta el token de Vault. [Invocar Edge Functions desde Cron](https://supabase.com/docs/guides/functions/schedule-functions) · [Respuestas de pg_net](https://supabase.com/docs/guides/database/extensions/pg_net)

En **Supabase → SQL Editor**, esta consulta relaciona una ejecución con su respuesta HTTP. Un `200` con `procesadas: 0` confirma la autorización y una cola vacía de avisos disponibles.

```sql
select i.creada_en, i.usada_en, r.status_code, r.timed_out, r.error_msg, r.content
from public.invocaciones_notificaciones i
left join net._http_response r on r.id = i.peticion_id
order by i.creada_en desc
limit 10;
```

Desde **Table Editor → public → solicitudes**, el equipo autorizado puede cambiar `estado` a `recibida`, `en_revision`, `en_progreso`, `resuelta` o `cerrada`. El trabajo reserva y procesa un aviso por ejecución. La cola registra `enviada_en` cuando EmailJS lo acepta. Los rechazos explícitos se reintentan hasta seis intentos. Si la entrega es indeterminada o hay una reserva interrumpida, confirma el resultado en **EmailJS → Email History** antes de liberar la reserva o volver a programar el aviso desde **Supabase → Table Editor → notificaciones_solicitud**.

### Recuperar el token del despachador

Si Cron indica «Falta el token del despachador en Vault», restaura `techportfolio_notificaciones_job_token` con el valor original de `NOTIFICACIONES_JOB_TOKEN`, si el administrador lo conserva. La lista de secretos de Edge Functions permite comprobar su huella. [Secretos de Edge Functions](https://supabase.com/docs/guides/functions/secrets) · [Vault](https://supabase.com/docs/guides/database/vault)

Cuando haga falta una rotación autorizada, pausa `techportfolio-notificaciones`, genera un valor de 32 bytes aleatorios en un gestor seguro y guarda el mismo valor en los dos paneles de Supabase. Reactiva el trabajo y confirma una ejecución exitosa y una respuesta HTTP `200` del despachador. Con la cola vacía, `procesadas: 0` verifica el despacho autenticado. La entrega se verifica con una solicitud de prueba y una dirección autorizada.

### Prueba de extremo a extremo

1. Registra desde Contacto una solicitud identificada como prueba, con datos ficticios y una dirección de pruebas autorizada. Confirma el enlace y comprueba que el formulario conserva los datos. Compara el UUID de pantalla con `codigo` en **Supabase → Table Editor → solicitudes**.
2. Consulta el UUID con el titular. Comprueba que un código inexistente y la consulta del UUID con otra identidad de pruebas devuelvan el mismo resultado. Actualiza a `en_revision` únicamente la solicitud de prueba y verifica el estado en Contacto.
3. Comprueba que la cola contiene una confirmación y un aviso de cambio de estado para la solicitud. `enviada_en` indica que EmailJS aceptó el envío. Para verificar la recepción, abre el buzón autorizado y comprueba el UUID y la copia al correo oficial.

## TechPortfolio AI (opcional)

El chat está desactivado: el sitio publicado no lo muestra ni incluye su código. Se conserva en el repositorio como ampliación y se habilita con `VITE_CHAT_ENABLED=true` al compilar, después de completar la configuración de [Habilitar el chat](#habilitar-el-chat).

Cuando está habilitado, el asistente de Contacto ayuda a definir una necesidad, sugiere fichas del catálogo y dirige al visitante al formulario de solicitudes. React llama a la Edge Function `chat-ti`, que usa OpenAI Responses API para generar la respuesta. El modelo recomendado es `gpt-5.4-mini-2026-03-17`, una versión estable de coste reducido. La disponibilidad depende de la cuenta de API autorizada. [Responses API](https://developers.openai.com/api/docs/guides/text) · [Modelo GPT-5.4 mini](https://developers.openai.com/api/docs/models/gpt-5.4-mini)

`supabase/functions/chat-ti/prompt.mjs` mantiene las instrucciones en el servidor. El prompt delimita el alcance, el tono y los datos que el modelo puede presentar como hechos. El servidor reutiliza `src/data/portafolio.js` y `public/data/proyectos.json` para adjuntar los servicios, las tecnologías y hasta tres fichas relevantes según los turnos recientes. La consulta y el historial enviados por el visitante se tratan como texto de usuario.

| Límite | Valor |
| --- | --- |
| Consulta | 1.000 caracteres. |
| Contexto enviado | Hasta 10 mensajes recientes, incluida la consulta actual, y 4.500 caracteres entre ellos. Cada respuesta previa aporta hasta 1.200 caracteres. |
| Generación | Hasta 400 tokens de salida. La llamada de estado al abrir Contacto solo consulta la configuración de Supabase. |
| Historial del navegador | Hasta cinco conversaciones de 50 mensajes cada una en `localStorage`. Cada conversación y mensaje tiene un UUID y una fecha. Se depuran conversaciones tras 30 días de inactividad al leer el historial. |
| Cuotas del servidor | Tres intentos por minuto y 12 por sesión de hasta 30 minutos. Seis intentos por minuto y 40 en 24 horas para todo el proyecto, en ventanas móviles. |

El visitante puede abrir una conversación anterior, empezar otra o eliminar el historial local. El chat avisa de que envía la consulta y el contexto reciente al proveedor. La validación en navegador y servidor bloquea patrones de correo, teléfono, identificadores privados y credenciales. OpenAI modera los mensajes de entrada y la respuesta antes de mostrarla. La petición a Responses usa `store: false` para desactivar su almacenamiento de estado. Revisa por separado la retención aplicable al proyecto de API. [Moderación de OpenAI](https://developers.openai.com/api/docs/guides/moderation) · [Controles de datos](https://developers.openai.com/api/docs/guides/your-data)

La Edge Function comprueba los orígenes de GitHub Pages, `localhost:5173` y `127.0.0.1:5173`. Turnstile valida un desafío y el servidor emite una sesión firmada que el navegador conserva en memoria. La migración `20261202000000_limites_chat_ti.sql` registra solamente UUID técnicos y la hora de la reserva en un esquema privado. Un bloqueo transaccional de PostgreSQL coordina las cuotas y evita reservar dos veces la misma petición entre instancias de la función. Los errores son genéricos para el visitante y las reservas de más de 24 horas se depuran al recibir nuevas peticiones válidas. El formulario y el seguimiento utilizan su propia verificación de correo. [Validación de Turnstile](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/)

### Habilitar el chat

1. El responsable del proyecto debe confirmar el acceso autorizado a OpenAI, los requisitos de edad y tratamiento de datos del público previsto, y el consentimiento del representante cuando corresponda. Usa el correo oficial para atender reportes de respuestas. Para datos personales de menores de 13 años o de la edad aplicable de consentimiento digital, la guía del proveedor indica implementar Zero Data Retention antes de procesarlos. [Guía para aplicaciones usadas por menores](https://developers.openai.com/api/docs/guides/safety-checks/under-18-api-guidance) · [Acuerdo de servicios de OpenAI](https://openai.com/policies/services-agreement/)
2. Crea un widget **Managed** de Cloudflare Turnstile para `gabimaru23-a.github.io`. Para una demostración local, usa una configuración de desarrollo del widget con el dominio correspondiente. [Widgets de Turnstile](https://developers.cloudflare.com/turnstile/concepts/widget/) · [Configuración de desarrollo](https://developers.cloudflare.com/turnstile/troubleshooting/testing/)
3. En **Supabase → Edge Functions → Secrets**, guarda las variables de la tabla. El frontend usa las variables públicas `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` ya configuradas para Supabase.

| Variable de Supabase | Valor |
| --- | --- |
| `OPENAI_API_KEY` | Clave privada del proyecto de API autorizado. |
| `OPENAI_MODEL` | `gpt-5.4-mini-2026-03-17` o el identificador de un modelo de texto compatible con Responses y disponible en la cuenta. |
| `CHAT_AI_PROVIDER` | Opcional. El adaptador disponible y predeterminado es `openai`. |
| `CHAT_TURNSTILE_SITE_KEY` | Identificador público del widget, entregado por el endpoint de estado. |
| `CHAT_TURNSTILE_SECRET_KEY` | Clave privada del widget. |
| `CHAT_PUBLIC_ENABLED` | `true` una vez confirmadas las autorizaciones y el tratamiento aplicable. Si falta este ajuste o alguna credencial requerida, la interfaz indica que la activación está pendiente. |

4. Define `VITE_CHAT_ENABLED=true` en `.env.local` para probarlo. Para publicarlo, agrega esa variable al paso **Compilar para GitHub Pages** de `.github/workflows/pages.yml`.

Con la configuración autorizada, abre Contacto y activa el chat. Envía «Necesito desarrollar un sistema de inventarios», «Quiero utilizar React» y «¿Qué base de datos sería compatible con ese proyecto?». Comprueba que la tercera respuesta se refiera al inventario y al uso de React. Recarga para comprobar que el historial permanece disponible en el navegador.

## Estructura y manejo de datos

| Ubicación | Contenido |
| --- | --- |
| `src/pages/` | Las cinco vistas de la aplicación. |
| `src/components/` | Navegación, encabezados, filtros, tarjetas, paginación, panel lateral y chat opcional. |
| `src/context/PortfolioContext.jsx` | Carga asíncrona del catálogo con `fetch`, cancelación al desmontar y recuperación ante errores. |
| `src/data/site.js` | Perfil, formación, experiencia, testimonios, leyendas de demostración y enlaces sociales. |
| `src/data/portafolio.js` | Datos públicos de contacto, tecnologías y soluciones que reutilizan el carrusel y la Edge Function del chat. |
| `src/utils/logic.js` | Funciones compartidas de filtrado, paginación y validación. |
| `supabase/` | Migraciones, permisos, validación y funciones de chat, registro, seguimiento y envío servidor a servidor. |
| `src/style.css` | Identidad visual, foco visible y diseños adaptables. |
| `public/` | Catálogo JSON, fotografías, ilustraciones e iconos locales. |
| `tests/` | Pruebas de estructura y lógica con el ejecutor de Node.js. |

Inicio y Proyectos consumen el mismo `public/data/proyectos.json` mediante `useContext`. Las tarjetas muestran nombre, categoría, tecnología, estado y fecha. El panel añade la descripción, la ilustración y el enlace cuando existe. Cada ficha indica si representa una propuesta conceptual.

`useState` mantiene los filtros, la paginación, el estado del menú y el formulario. `useEffect` coordina tareas como la carga del catálogo y la gestión de navegación y del diálogo. `useRef` mantiene las referencias necesarias para mover o recuperar el foco. Las props reciben los datos y los eventos de los componentes reutilizables.

## Pruebas automatizadas

`npm test` comprueba rutas, catálogo, validación, migraciones y la firma de Cron con PostgreSQL local mediante PGlite. También verifica el contexto, la moderación, los errores, la persistencia y los límites del chat con dobles del proveedor. Las pruebas de registro, consulta y despacho usan identidades simuladas y un transporte de correo interceptado.

Los recorridos de navegador usan Playwright con Vite en `127.0.0.1:4175`, una compilación de GitHub Pages en `127.0.0.1:4176/TechPortfolio/` y otra con el chat habilitado en `127.0.0.1:4177`.

```bash
npx playwright install chromium
npm run test:e2e
```

Si ya tienes Chrome o Edge instalado, puedes ejecutar la suite con `PLAYWRIGHT_CHANNEL` configurado como `chrome` o `msedge`, respectivamente. La suite cubre navegación, catálogo, carrusel con teclado y tacto, verificación por correo, registro, seguimiento, historial, reintentos y uso móvil del chat. También comprueba que la compilación de Pages no incluya el chat. Además, recorre las cinco vistas a 375, 768, 1024 y 1440 píxeles para detectar desbordamientos. Simula Supabase y Turnstile y bloquea las conexiones externas. Los resultados y las trazas de fallos se guardan en `test-results/`.

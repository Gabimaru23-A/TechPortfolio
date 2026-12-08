# TechPortfolio

Portafolio académico de soluciones TI desarrollado con React, JavaScript, Vite y CSS. Incluye cinco vistas, un catálogo interactivo y un formulario de solicitudes con seguimiento mediante Supabase.

- **Aplicación publicada:** [TechPortfolio](https://gabimaru23-a.github.io/TechPortfolio/)
- **Código de la aplicación:** [TechPortfolio-CodeSandbox](./TechPortfolio-CodeSandbox)
- **Instalación, arquitectura y configuración:** [README técnico](./TechPortfolio-CodeSandbox/README.md)
- **Compilación y despliegue:** [GitHub Actions](https://github.com/Gabimaru23-A/TechPortfolio/actions/runs/46987068535)

## Funcionalidades

| Vista | Funcionalidad |
| --- | --- |
| Inicio | Presentación, biografía y proyectos destacados. |
| Proyectos | Doce fichas, dos filtros, paginación de diez elementos y detalle lateral de ocho atributos. |
| Tecnologías | Stack tecnológico, herramientas de IA, formación y trayectoria de ejemplo. |
| Propuesta de valor | Carrusel accesible y descripción de servicios. |
| Contacto | Formulario con verificación de correo, registro y seguimiento de solicitudes, y cinco testimonios de ejemplo. |

## Estado técnico verificado — 2 de diciembre de 2026

La versión de aplicación correspondiente al commit [cca9b1d501a6](https://github.com/Gabimaru23-A/TechPortfolio/commit/cca9b1d501a68ab6bdcc8f4d00a106cd3997a21b) superó el flujo de compilación, pruebas de Node y publicación de GitHub Pages. La ejecución local de Codex reportó 30 pruebas de Node y 37 de Playwright aprobadas; los recorridos de Playwright utilizan servicios simulados y no equivalen a pruebas en producción.

| Comprobación | Resultado |
| --- | --- |
| Migraciones de PostgreSQL | Las cuatro migraciones del repositorio constan como aplicadas en Supabase. |
| Edge Functions | solicitudes, notificar-solicitudes y chat-ti están activas. |
| Registro y seguimiento | Codex reportó una prueba real con coincidencia del UUID en pantalla y PostgreSQL, consulta del titular y rechazo de una identidad distinta. Se verificó la existencia del registro y de sus dos avisos en PostgreSQL. |
| Cron y despacho | Trabajo activo cada minuto. En la consulta de auditoría, las 17 invocaciones registradas estaban consumidas y sus respuestas HTTP eran 200. |
| Confirmación y cambio de estado | Ambos avisos quedaron marcados como enviados en el primer intento, tras aceptación del proveedor. No se verificó la recepción efectiva en el buzón. |
| Seguridad | RLS activo en las tablas de solicitudes y en el esquema privado de cuotas del chat; la reserva de consultas solo es ejecutable por el rol de servicio. |
| Asistente IA (opcional) | Desactivado en el sitio publicado desde el 7 de diciembre de 2026. La función y sus controles están desplegados, sin credenciales del proveedor. No se registraban consultas al modelo en la tabla privada de cuotas durante la auditoría. |

## Configuración externa pendiente

- El asistente es opcional y no se muestra en el sitio. Para habilitarlo se requieren credenciales autorizadas de OpenAI y Turnstile y las condiciones de seguridad y consentimiento descritas en el README técnico. No se sustituye el modelo por respuestas ficticias ni se deshabilitan las protecciones.
- La recepción de los avisos debe confirmarse en el buzón de pruebas autorizado, sin reenviar avisos ya aceptados.

Las claves privadas permanecen en el servidor. Las experiencias y los testimonios de ejemplo están identificados como ficticios.

# Seguridad

## Autenticación y autorización

- No implementar autenticación criptográfica desde cero. Better Auth con Drizzle/PostgreSQL y Resend para entrega están aprobados: [ADR-004](adr/ADR-004-better-auth-resend.md). Hashing, credenciales y reset se delegan a auth; no recrearlos.
- Nunca almacenar contraseñas en texto plano.
- Verificar autorización siempre en servidor y proteger todo acceso administrativo mediante autenticación y autorización.
- Sesión persistida en PostgreSQL con ventana de 30 días y renovación por actividad a partir de las 24 horas. Al vencer exige nuevo login. Se conserva la cookie HttpOnly, Secure en HTTPS y SameSite Lax con origen confiable. PostgreSQL sigue siendo la fuente de autorización y revocación, con `cookieCache` deshabilitado. El cierre revoca la sesión actual. El enlace de recuperación dura una hora, se usa una vez y revoca todas las sesiones al restablecer la contraseña. La solicitud pública de recuperación conserva su respuesta neutra. [ADR-009](adr/ADR-009-renovacion-sesion-por-actividad.md).
- Ocultar enlaces administrativos no es un mecanismo de seguridad.
- Signup público deshabilitado; provisión de una sola cuenta mediante proceso controlado, idempotente/seguro y secreto no versionado. No contraseña en argumentos CLI, salida o logs; rechazar segunda cuenta, preservar credenciales existentes y documentar procedimiento. No roles, OAuth, magic links, SMS o 2FA. `/admin/cuenta`: nombre/email de solo lectura, contraseña/logout. `/admin/configuracion`: edita exclusivamente los datos públicos del negocio mediante una acción que exige sesión de administradora.
- Better Auth y Server Actions conservan la protección de origen/CSRF. Los handlers de imágenes verifican sesión y origen al modificar. Better Auth mantiene el límite temporal de intentos en PostgreSQL. La cabecera confiable del proxy y el presupuesto total de recuperación se verifican en el ingreso comercial.
- El cambio autenticado de contraseña conserva la sesión actual y cierra las demás, con reintento si falla el segundo paso. El restablecimiento desde un enlace revoca todas las sesiones. Cada enlace de recuperación dura una hora y se puede consumir una sola vez. Los enlaces previos sin consumir conservan su vigencia y una contraseña rechazada por longitud no gasta el enlace. Ver la [evidencia y las limitaciones](DESARROLLO.md#recuperación-de-contraseña-por-correo).

## Entradas e integridad

- Validar entradas en servidor; las comprobaciones de interfaz no sustituyen las del servidor.
- Zod en boundaries y reglas comerciales dentro de la operación; no usar la UI o TypeScript como autorización/validación runtime. Consultas parametrizadas mediante Drizzle; identificadores/orden dinámicos solo allowlist.
- Utilizar transacciones de base de datos cuando operaciones críticas modifiquen múltiples datos.
- Preservar stock no negativo, efectos completos y anulaciones únicas incluso ante concurrencia según locks/deduplicación de ADR-003. No loguear payload financiero completo innecesario ni devolver SQL/stack al cliente.
- Uploads según ADR-007: servidor autenticado, tipo real JPEG/PNG/WebP, máximo 3 MiB/20 MP, límites de lectura y validación de decoder; sin SVG/URL remota arbitraria/preset unsigned. Conservar imagen anterior ante fallo y limpiar solo referencias seguras. Sin binarios en PostgreSQL.
- Admin nunca en caché pública; DTO público sin costos, proveedor, actor, sesión o stock exacto. Cualquier nueva caché debe probar ocultación/agotado conforme a ADR-008.

## Secretos y registros

- Mantener secretos fuera del repositorio.
- `.env` nunca se versiona. Los archivos de entorno locales también quedan excluidos por `.gitignore`.
- `.env.example` se versiona con nombres y valores de ejemplo sin secretos reales (hoy: `DATABASE_URL` y `DATABASE_URL_TEST`); se amplía a medida que cada slice incorpora variables. Las pruebas de integración solo corren contra una base local terminada en `_test`.
- Nunca registrar contraseñas, tokens, URLs de recovery ni secretos en logs. Tampoco exponerlos, ni SQL/stack traces, en errores de UI/respuestas; omitir SQL/stacks/detalles sensibles de registros y conservar solo diagnóstico seguro. Ante sesión vencida al enviar: rechazar sin aplicar ni duplicar operación, solicitar login y conservar solo campos no sensibles de forma segura, limpiando contraseñas.
- Logs estructurados con correlación, módulo/operación/resultado/fecha y errores redactados; puntos de instrumentación en auth/tx/imagen/correo. Proveedor final de observabilidad pendiente, sin tracking incorporado.
- Antes de cada commit revisar los archivos preparados; `.gitignore` no sustituye esa revisión.
- El [cierre técnico de seguridad y SEO](features/CIERRE_SEGURIDAD_SEO.md) registra los controles de Auth web desplegables y las comprobaciones pendientes del ingreso, las bases y los proveedores.

## Privacidad y seguimiento

No implementar todavía un banner de cookies. Analytics, Meta Pixel y otras tecnologías de seguimiento están pendientes de decisión y deben evaluarse junto con privacidad antes de incorporarse. No agregar herramientas de seguimiento por defecto.

Los datos personales necesarios, su conservación y las decisiones de privacidad concretas deben validarse al definir las funcionalidades y las herramientas. Este documento no fija requisitos legales ni una política de privacidad definitiva.

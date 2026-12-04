# Auditoría de sesiones administrativas

Esta auditoría describe la política anterior a la aprobación de la renovación por actividad. La decisión vigente está en [ADR-009](../adr/ADR-009-renovacion-sesion-por-actividad.md).

La sesión vence **30 días después del inicio de sesión**, incluso si se usó todos los días. Este vencimiento coincide con lo que describe la propietaria. Es una explicación consistente con el código y la evidencia local. Para atribuir episodios concretos haría falta contrastar la hora de inicio de sesión y la de la salida en el dispositivo habitual. La política sigue vigente y cualquier cambio requiere aprobación.

## Comportamiento actual

La aplicación fija `better-auth` en **1.7.11**. La sesión se guarda en PostgreSQL mediante Drizzle. El servidor exige una sesión válida en las lecturas privadas y antes de ejecutar acciones administrativas. [Configuración de Angel Tears](../../lib/infraestructura/auth-config.ts) · [Control de acceso](../../lib/modulos/autenticacion/exigir-administradora.ts).

| Aspecto | Configuración y efecto |
| --- | --- |
| `expiresIn` | `2.592.000` segundos, 30 días. Better Auth fija `expiresAt` al iniciar sesión. Una vez vencido, el servidor exige iniciar sesión de nuevo. |
| `disableSessionRefresh` y `updateAge` | La renovación está desactivada. `updateAge` conserva el valor interno de 86.400 segundos, pero no surte efecto. No hay un plazo distinto por inactividad: una sesión sin uso vence igual que una sesión activa. |
| `freshAge` | Valor interno de 86.400 segundos desde `createdAt`. Solo afecta endpoints o middleware que exigen sesión reciente, como `list-sessions` en la versión instalada. El control general de las operaciones comerciales exige validez, sin aplicar ese umbral. Cambiar la contraseña ya requiere ingresar la contraseña actual. |
| `cookieCache` | Deshabilitado. La sesión se valida en el servidor contra PostgreSQL. La revocación se aplica en la siguiente solicitud protegida. |
| Persistencia | El login omite `rememberMe` y Better Auth lo interpreta como `true`. La cookie dura hasta 30 días y normalmente sobrevive al reinicio del navegador si el perfil la conserva. La pantalla no tiene casilla «Recordarme». En 1.7.11, `rememberMe: false` daría una cookie de sesión sin `Max-Age` y una fila válida durante un día como máximo. Algunos navegadores restauran cookies de sesión al restaurar pestañas, por lo que cerrar la ventana no sustituye el cierre de sesión. |
| Cookie y origen | `HttpOnly`, `SameSite=Lax`, `Path=/` y alcance del host al no fijar `Domain`. Con origen HTTPS la librería añade `Secure` y prefijo `__Secure-`. El HTTP local de loopback es la excepción observada. Se mantienen activos los controles de origen y CSRF. |
| Cerrar y revocar | «Cerrar sesión» elimina en servidor la sesión en uso y limpia su cookie. Las demás sesiones siguen vigentes. Better Auth tiene endpoints de revocación individual, de las demás y de todas. El flujo habitual de Cuenta no presenta una lista de dispositivos. |
| Cambio de contraseña | Verifica la contraseña actual y conserva la sesión en curso con su vencimiento original. Después solicita revocar las otras sesiones. Son dos pasos: si el segundo falla, la nueva contraseña queda guardada y se ofrece reintentar la revocación. La variante `revokeOtherSessions: true` en 1.7.11 reemplazaría también la sesión actual y reiniciaría su vencimiento, según la prueba de caracterización. |
| Recuperación | El enlace dura una hora y se usa una vez. Consumirlo cambia la contraseña e invalida todas las sesiones como parte de la misma transacción. La administradora vuelve al login. |
| Autocompletado | El formulario de acceso usa `autocomplete="username"` y `autocomplete="current-password"`. Cambio y recuperación usan `new-password` para la credencial nueva. Los campos tienen nombre y etiqueta. Los atributos permiten la integración con gestores y navegadores. El resultado en Safari, Chrome móvil o el gestor de la propietaria depende de su configuración y se debe comprobar en su teléfono. |

[Comportamiento oficial de sesiones](https://better-auth.com/docs/concepts/session-management) · [Acceso con correo y contraseña](https://better-auth.com/docs/authentication/email-password) · [Pruebas y operación del proyecto](../DESARROLLO.md#login-de-la-administradora).

## Evidencia y diagnóstico

- En Chromium con la cuenta ficticia, se inició sesión, se cerró el proceso y se reabrió el mismo perfil. La ruta protegida abrió con la misma sesión. Se comprobaron la expiración de la cookie, sus atributos en localhost y la ausencia de la cookie de caché. Cerrar sesión desde Cuenta devolvió al login y una nueva navegación protegida volvió a exigir credenciales.
- La suite de integración comprueba el límite con reloj controlado, revocación, cambio de contraseña, recuperación y rechazo seguro cuando la sesión ya no es válida. La prueba local usa HTTP de loopback. El atributo `Secure` con HTTPS se determinó por la configuración y el código de la versión instalada.
- Para salidas antes de los 30 días, revisar primero si se abrió otro perfil, un navegador integrado o privado, si cambió el dominio, si el navegador borró cookies o si hubo cierre, cambio de contraseña en otro dispositivo o recuperación. Del lado del servidor, también pueden influir una rotación del secreto de firma, un cambio de base que deje fuera la sesión, expiración por reloj o una falla temporal de base. Son hipótesis para diagnóstico, no eventos observados del entorno comercial. Comparar únicamente eventos y horas de sesión sin registrar valores de cookies, tokens, contraseñas ni enlaces de recuperación.

## Alternativas

| Alternativa | Experiencia y protección |
| --- | --- |
| Mantener 30 días y usar el autocompletado del teléfono personal | Reduce el esfuerzo del login mensual con el gestor que ya use la propietaria. Conserva el límite absoluto y la revocación inmediata. La sesión actual sigue sin plazo por inactividad. |
| Renovación por actividad con dos límites en servidor | Ejemplo para discutir: 7 días sin uso y 60 días como máximo desde el login en el teléfono personal. Favorece el uso habitual y acorta el acceso en un teléfono abandonado durante varios días. Sesenta días amplían la exposición de una sesión activa. Requiere medir actividad real y hacer cumplir el límite absoluto desde `createdAt`; activar solo `updateAge` extendería el vencimiento sucesivamente. |
| Opción explícita para recordar el dispositivo | Permite elegir una sesión persistente acotada en un teléfono personal con bloqueo, y una más corta para equipos ajenos. La casilla por sí sola no reduce la frecuencia en el teléfono habitual porque hoy el acceso ya se recuerda. Tendría sentido junto con una política de plazos y una opción visible para revisar o revocar otros accesos. |

OWASP propone aplicar plazos por inactividad y absolutos en servidor según el riesgo, revocar en servidor al cerrar y exigir autenticación reciente en eventos sensibles. La renovación de la fecha de vencimiento y la rotación del identificador son controles distintos. `cookieCache` no aporta persistencia al cerrar el navegador y puede demorar la revocación entre dispositivos. [OWASP Session Management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html#session-expiration) · [Better Auth y caché de sesión](https://better-auth.com/docs/concepts/session-management#session-caching).

## Recomendación

Mantener la política vigente para la revisión y comprobar el autocompletado del gestor del teléfono personal. Si el login mensual sigue interrumpiendo la operatoria, aprobar por separado una prueba con renovación por uso y ambos límites. Antes de publicarla, definir qué cuenta como actividad, validar vencimiento y revocación con dos dispositivos, conservar cookies seguras y mantener `cookieCache` deshabilitado. Para acciones sensibles de cuenta o seguridad, conservar la contraseña actual donde ya se solicita y definir dónde exigir una comprobación reciente en servidor. La registración habitual de Ventas y Compras debería seguir disponible durante una sesión válida.

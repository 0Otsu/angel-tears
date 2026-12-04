# ADR-009 · Renovación de sesión por actividad

**Estado: aceptado por el responsable del producto el 04/12/2026.** Sustituye el plazo absoluto de [ADR-004](ADR-004-better-auth-resend.md).

## Contexto y decisión

Para reducir los ingresos recurrentes en teléfono y computadora se eligió la alternativa B. Better Auth 1.7.11 aplica `expiresIn` de 30 días, `updateAge` de 24 horas y `deferSessionRefresh`. Ante un clic o una tecla en el panel visible, se solicita la renovación nativa mediante `POST /api/auth/get-session`, como máximo una vez por minuto por pestaña. Si corresponde renovar, Better Auth actualiza la fila en PostgreSQL y devuelve la cookie renovada.

Las lecturas, precargas y consultas de fondo son pasivas. El GET HTTP usa `disableRefresh` para que tampoco active el POST automático del cliente reactivo. PostgreSQL sigue siendo la fuente de autorización y revocación, con `cookieCache` deshabilitado. Cerrar sesión invalida la actual, cambiar la contraseña desde Cuenta conserva la actual y cierra las demás, y recuperar la contraseña invalida todas.

## Riesgo aceptado

Los 30 días se cuentan desde la última renovación efectiva. Con la frecuencia de 24 horas, la sesión puede vencer algo antes de que se cumplan 30 días desde la última interacción. Con uso frecuente, la misma sesión puede mantenerse indefinidamente. Una cookie robada podría prolongar el acceso mientras siga activa y hasta que se revoque. El responsable acepta este riesgo al elegir la alternativa sin tope absoluto. Los avisos y los límites personalizados quedan fuera de esta decisión.

[Better Auth, gestión de sesiones](https://better-auth.com/docs/concepts/session-management#session-expiration) · [OWASP, vencimiento de sesión](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html#session-expiration)

import { sql } from "drizzle-orm"
import { crearAuth } from "../../lib/infraestructura/auth-config"
import { crearConexionBd } from "../../lib/infraestructura/conexion-bd"
import type { MensajeCorreo } from "../../lib/infraestructura/correo"
import { aprovisionarAdministradora } from "../../lib/modulos/autenticacion/aprovisionar-administradora"
import { validarUrlBdPruebas } from "../../pruebas/guardia-url-bd"

// Cuenta de la Administradora para los E2E, creada en la base de pruebas (la misma que usa el
// servidor de los E2E; ver playwright.config.ts). El guard impide tocar otra base.
export const EMAIL_DE_PRUEBA = "admin-e2e@ejemplo.com"
export const CONTRASENA_DE_PRUEBA = "contrasena-e2e-de-prueba-123"

try {
  process.loadEnvFile(".env.local")
} catch {
  // Sin archivo local se usan las variables ya definidas en el entorno.
}

async function conBaseDePruebas<T>(accion: (db: ReturnType<typeof crearConexionBd>) => Promise<T>): Promise<T> {
  const url = validarUrlBdPruebas(process.env.DATABASE_URL_TEST, process.env.DATABASE_URL)
  const conexion = crearConexionBd(url)
  try {
    return await accion(conexion)
  } finally {
    await conexion.pool.end()
  }
}

export async function crearCuentaDePrueba(): Promise<void> {
  await conBaseDePruebas(async (conexion) => {
    await conexion.db.execute(sql`DELETE FROM "user"`)
    await conexion.db.execute(sql`DELETE FROM rate_limit`)
    const resultado = await aprovisionarAdministradora(conexion, {
      email: EMAIL_DE_PRUEBA,
      nombre: "Administradora de prueba",
      contrasena: CONTRASENA_DE_PRUEBA,
    })
    if (resultado.estado !== "creada") {
      throw new Error(`No se pudo crear la cuenta de prueba: ${resultado.estado}`)
    }
  })
}

/**
 * Reinicia el contador del limite de intentos. Los E2E hacen varios logins seguidos desde la
 * misma IP y superarian el limite (3 por ventana de 10 s en el login); el limite en si se
 * prueba aparte, en las pruebas de integracion.
 */
export async function reiniciarLimiteDeIntentos(): Promise<void> {
  await conBaseDePruebas(async (conexion) => {
    await conexion.db.execute(sql`DELETE FROM rate_limit`)
  })
}

/** Aísla las pruebas de recuperación entre sí. Los escenarios de cuota corren en integración. */
export async function reiniciarCuotaDeRecuperacion(): Promise<void> {
  await conBaseDePruebas(async (conexion) => {
    await conexion.db.execute(sql`DELETE FROM cuota_recuperacion`)
  })
}

/**
 * Genera un enlace de recuperacion REAL (el token queda guardado en la base de pruebas, que usa el
 * servidor de los E2E) sin enviar ningun correo: el proveedor se reemplaza por uno que captura el
 * mensaje. Devuelve el token que trae el enlace del correo.
 */
export async function generarTokenDeRecuperacion(): Promise<string> {
  return conBaseDePruebas(async (conexion) => {
    const correos: MensajeCorreo[] = []
    const pendientes: Promise<unknown>[] = []
    const auth = crearAuth(conexion.db, {
      enviarCorreo: async (mensaje) => {
        correos.push(mensaje)
      },
      ejecutarEnSegundoPlano: (tarea) => {
        pendientes.push(tarea)
      },
    })
    await auth.api.requestPasswordReset({ body: { email: EMAIL_DE_PRUEBA, redirectTo: "/admin/restablecer" } })
    await Promise.all(pendientes)
    const token = /reset-password\/([A-Za-z0-9_-]+)/.exec(correos[0]?.texto ?? "")?.[1]
    if (!token) throw new Error("No se genero el enlace de recuperacion de prueba.")
    return token
  })
}

/** Simula que los enlaces de recuperacion ya vencieron (paso 1 hora). */
export async function vencerEnlacesDeRecuperacion(): Promise<void> {
  await conBaseDePruebas(async (conexion) => {
    await conexion.db.execute(sql`UPDATE verification SET expires_at = now() - interval '1 minute'`)
  })
}

/** Simula que las sesiones de la cuenta de prueba ya vencieron. */
export async function vencerSesionesDePrueba(): Promise<void> {
  await conBaseDePruebas(async (conexion) => {
    await conexion.db.execute(sql`UPDATE session SET expires_at = now() - interval '1 minute'`)
  })
}

export async function prepararSesionParaRenovacion(id: string): Promise<number> {
  return conBaseDePruebas(async (conexion) => {
    const resultado = await conexion.db.execute<{ expires_at: string | Date }>(sql`
      UPDATE session SET expires_at = now() + interval '28 days', updated_at = now() - interval '2 days'
      WHERE id = ${id} RETURNING expires_at
    `)
    const fila = resultado.rows[0]
    if (!fila) throw new Error("No se encontró la sesión de prueba.")
    return new Date(fila.expires_at).getTime()
  })
}

export async function borrarCuentaDePrueba(): Promise<void> {
  await conBaseDePruebas(async (conexion) => {
    await conexion.db.execute(sql`DELETE FROM "user"`)
    await conexion.db.execute(sql`DELETE FROM rate_limit`)
  })
}

import { migrate } from "drizzle-orm/node-postgres/migrator"
import { crearConexionBd } from "../lib/infraestructura/conexion-bd"
import { configuracionNegocio } from "../lib/infraestructura/esquemas/configuracion-negocio"
import { validarUrlBdPruebas } from "./guardia-url-bd"
import { configuracionInicialPrueba } from "./fixtures/configuracion-negocio"

// globalSetup del proyecto "integracion" (vitest.config.mts): antes de todas las pruebas deja
// la base de pruebas con las migraciones aplicadas, una sola vez por corrida. Asi los archivos
// de prueba, que Vitest ejecuta en paralelo, no compiten por crear las mismas tablas.
// El guard impide que se aplique contra una base que no sea la local de pruebas.
export default async function preparar(): Promise<void> {
  const url = validarUrlBdPruebas(process.env.DATABASE_URL_TEST, process.env.DATABASE_URL)
  const { pool, db } = crearConexionBd(url)
  try {
    await migrate(db, { migrationsFolder: "./drizzle" })
    await db.insert(configuracionNegocio).values({ id: 1, ...configuracionInicialPrueba })
      .onConflictDoUpdate({ target: configuracionNegocio.id, set: configuracionInicialPrueba })
  } finally {
    await pool.end()
  }
}

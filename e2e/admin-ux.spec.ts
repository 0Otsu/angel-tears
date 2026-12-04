import { expect, test, type Locator, type Page } from "@playwright/test"
import { eq, inArray } from "drizzle-orm"
import { resolve } from "node:path"
import { crearConexionBd } from "../lib/infraestructura/conexion-bd"
import { categoria, producto } from "../lib/infraestructura/esquemas/producto"
import { inventario, movimientoStock } from "../lib/infraestructura/esquemas/inventario"
import { compra, compraLinea } from "../lib/infraestructura/esquemas/compra"
import { venta, ventaLinea } from "../lib/infraestructura/esquemas/venta"
import { validarUrlBdPruebas } from "../pruebas/guardia-url-bd"
import { borrarCuentaDePrueba, CONTRASENA_DE_PRUEBA, crearCuentaDePrueba, EMAIL_DE_PRUEBA, reiniciarLimiteDeIntentos } from "./apoyo/cuenta-de-prueba"

const con = () => crearConexionBd(validarUrlBdPruebas(process.env.DATABASE_URL_TEST, process.env.DATABASE_URL))
const categorias = [{ codigo: "ux-anillos", nombre: "Anillos" }, { codigo: "ux-accesorios", nombre: "Accesorios" }]
const ejemplos = [
  { nombre: "Anillo Aura", slug: "ux-anillo-aura", costo: "12400", saldo: 7, publicado: true, destacado: true, codigo: "ux-anillos", foto: "rings" },
  { nombre: "Pulsera Bruma", slug: "ux-pulsera-bruma", costo: "18500", saldo: 3, publicado: true, codigo: "ux-accesorios", foto: "gold-jewelry" },
  { nombre: "Aros Lumbre", slug: "ux-aros-lumbre", costo: "9600", saldo: 0, publicado: true, codigo: "ux-accesorios", foto: "charms" },
  { nombre: "Collar Niebla", slug: "ux-collar-niebla", costo: "15900", saldo: 4, publicado: false, codigo: "ux-accesorios", foto: "gold-jewelry" },
  { nombre: "Broche Alba de nácar con cierre pequeño", slug: "ux-broche-alba", costo: "7200", saldo: 2, publicado: false, codigo: "ux-accesorios" },
  { nombre: "Broche Viento", slug: "ux-broche-viento", costo: "5900", saldo: 0, publicado: false, archivado: true, codigo: "ux-accesorios" },
].map(item => ({ ...item, id: crypto.randomUUID() }))
const nombreAlta = "Dije Mareas"

async function iniciarSesion(page: Page) {
  await reiniciarLimiteDeIntentos()
  await page.route("https://res.cloudinary.com/pruebas/**", async ruta => {
    const archivo = new URL(ruta.request().url()).pathname.split("/").at(-1)
    const permitidas = new Set(["rings.png", "gold-jewelry.png", "charms.png"])
    if (!archivo || !permitidas.has(archivo)) return ruta.abort()
    await ruta.fulfill({ path: resolve("public/images/products", `angel-tears-${archivo}`), contentType: "image/png" })
  })
  await page.goto("/admin/login")
  await page.getByLabel("Correo electrónico").fill(EMAIL_DE_PRUEBA)
  await page.getByLabel("Contraseña", { exact: true }).fill(CONTRASENA_DE_PRUEBA)
  await page.getByRole("button", { name: "Ingresar", exact: true }).click()
  await expect(page).toHaveURL(/\/admin$/)
}

test.beforeAll(async () => {
  await crearCuentaDePrueba()
  const c = con()
  try {
    await c.db.transaction(async tx => {
      await tx.insert(categoria).values(categorias)
      for (const ejemplo of ejemplos) {
        const { id, slug, nombre, costo, codigo, saldo, foto, publicado, destacado, archivado } = ejemplo
        await tx.insert(producto).values({
          id, slug, nombre, precio: costo, categoriaCodigo: codigo, publicado, destacado, archivado,
          ...(foto ? {
            imagenAssetId: slug, imagenPublicId: foto, imagenVersionProveedor: "1",
            imagenUrlSegura: `https://res.cloudinary.com/pruebas/image/upload/v1/${foto}.png`,
            imagenAncho: 640, imagenAlto: 640, imagenFormato: "png",
          } : {}),
        })
        await tx.insert(inventario).values({ productoId: id, cantidad: saldo })
      }
    })
  } finally { await c.pool.end() }
})

test.afterAll(async () => {
  const c = con()
  try {
    await c.db.transaction(async tx => {
      const altas = await tx.select({ id: producto.id }).from(producto).where(eq(producto.nombre, nombreAlta))
      const ids = [...ejemplos, ...altas].map(p => p.id)
      const compras = await tx.select({ id: compraLinea.compraId }).from(compraLinea).where(inArray(compraLinea.productoId, ids))
      const ventas = await tx.select({ id: ventaLinea.ventaId }).from(ventaLinea).where(inArray(ventaLinea.productoId, ids))
      await tx.delete(movimientoStock).where(inArray(movimientoStock.productoId, ids))
      await tx.delete(compraLinea).where(inArray(compraLinea.compraId, compras.map(p => p.id)))
      await tx.delete(ventaLinea).where(inArray(ventaLinea.ventaId, ventas.map(p => p.id)))
      await tx.delete(compra).where(inArray(compra.id, compras.map(p => p.id)))
      await tx.delete(venta).where(inArray(venta.id, ventas.map(p => p.id)))
      await tx.delete(inventario).where(inArray(inventario.productoId, ids))
      await tx.delete(producto).where(inArray(producto.id, ids))
      await tx.delete(categoria).where(inArray(categoria.codigo, categorias.map(c => c.codigo)))
    })
  } finally { await c.pool.end(); await borrarCuentaDePrueba() }
})

async function verificarAnchos(page: Page, captura: (ancho: number) => Promise<void>) {
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: width >= 768 ? 900 : 844 })
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    if (width === 390 || width === 1440) {
      await page.evaluate(() => document.fonts.ready)
      await captura(width)
    }
  }
}

async function comprobarControlesVisibles(...controles: Locator[]) {
  for (const control of controles) {
    await expect(control).toBeVisible()
    await expect.poll(() => control.evaluate(e => {
      const { top, bottom } = e.getBoundingClientRect()
      return top >= 0 && bottom <= innerHeight
    })).toBe(true)
  }
}

async function verificarPasosMoviles(page: Page, dialogo: Locator, operacion: "venta" | "compra", capturar: (paso: "seleccion" | "revision") => Promise<void>) {
  const continuar = dialogo.getByRole("button", { name: "Continuar", exact: true })
  const registrar = dialogo.getByRole("button", { name: `Registrar ${operacion}`, exact: true })
  const selector = dialogo.getByRole("region", { name: "Selección de productos" })
  const resumen = dialogo.getByRole("region", { name: "Resumen de productos" })
  const encabezado = dialogo.getByRole("heading", { level: 2 })
  const cuerpo = dialogo.locator("[data-cuerpo-operacion]")
  for (const width of [320, 360, 430, 390]) {
    await page.setViewportSize({ width, height: 740 })
    await expect(dialogo.getByText("Paso 1 de 3")).toBeVisible()
    await expect(selector).toBeVisible()
    await expect(resumen).toBeHidden()
    await expect(registrar).toBeHidden()
    await comprobarControlesVisibles(encabezado, continuar)
    await cuerpo.evaluate(el => { el.scrollTop = 200 })
    await comprobarControlesVisibles(dialogo.getByRole("searchbox"), continuar)
    await cuerpo.evaluate(el => { el.scrollTop = 0 })
    if (width === 390) await capturar("seleccion")
    await continuar.focus()
    await page.keyboard.press("Enter")
    await expect(dialogo.getByText("Paso 2 de 3")).toBeVisible()
    await expect(dialogo.getByRole("heading", { name: `Revisá la ${operacion}` })).toBeFocused()
    await expect(selector).toBeHidden()
    await expect(resumen).toBeVisible()
    await comprobarControlesVisibles(encabezado, registrar)
    expect(await cuerpo.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true)
    if (width === 390) await capturar("revision")
    else await dialogo.getByRole("button", { name: "Agregar productos", exact: true }).click()
  }
}

test("tarjetas, navegación y filtros a cuatro anchos", async ({ page }, info) => {
  await iniciarSesion(page)
  await page.goto("/admin/productos")
  const lista = page.getByRole("list", { name: "Productos registrados" })
  await expect(lista.getByRole("listitem")).toHaveCount(5)
  await verificarAnchos(page, async width => {
    await page.screenshot({ path: info.outputPath(`productos-${width}.png`), animations: "disabled" })
  })
  const buscador = page.getByLabel("Buscar por nombre")
  await buscador.fill("Aros Lumbre")
  const [pdp] = await Promise.all([page.waitForEvent("popup"), lista.getByRole("link", { name: /Aros Lumbre/ }).click()])
  await expect(pdp).toHaveURL(/\/catalogo\/ux-aros-lumbre$/)
  await expect(pdp.getByRole("heading", { name: "Aros Lumbre" })).toBeVisible()
  await expect(pdp.getByText("Sin stock", { exact: true })).toBeVisible()
  await pdp.close()
  await expect(buscador).toHaveValue("Aros Lumbre")
  await buscador.clear()
  await page.getByLabel("Estado", { exact: true }).selectOption("archivado")
  await expect(lista.getByRole("listitem")).toHaveCount(1)
  await expect(lista.getByRole("heading", { name: "Broche Viento" })).toBeVisible()
  await expect(lista.getByRole("button")).toHaveCount(0)
  await expect(lista.getByRole("link")).toHaveCount(0)
  await page.getByLabel("Estado", { exact: true }).selectOption("oculto")
  const menu = lista.getByRole("button", { name: "Acciones de Collar Niebla" })
  await menu.focus()
  await page.keyboard.press("Enter")
  await expect(page.getByRole("menuitem", { name: "Gestionar imágenes" })).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(menu).toBeFocused()
  await lista.getByRole("link", { name: "Vista previa de Collar Niebla" }).click()
  await expect(page).toHaveURL(/paso=vista-previa$/)
})

test("vende dos productos, resuelve cambios concurrentes y permite otra venta", async ({ page }, info) => {
  await iniciarSesion(page)
  await page.goto("/admin/ventas")
  await page.getByRole("button", { name: "Registrar venta" }).click()
  const dialogo = page.getByRole("dialog")
  const buscar = dialogo.getByRole("searchbox", { name: "Buscar producto" })
  await expect(buscar).toBeFocused()
  await buscar.fill("púlsera")
  await dialogo.getByRole("button", { name: /^Agregar Pulsera Bruma/ }).click()
  await buscar.clear()
  await dialogo.getByRole("button", { name: /^Agregar Anillo Aura/ }).click()
  await dialogo.getByRole("button", { name: "Aumentar cantidad de Anillo Aura" }).click()
  const total = dialogo.getByRole("status", { name: "Total estimado" })
  await expect(total).toContainText("43.300")
  await verificarPasosMoviles(page, dialogo, "venta", async paso => {
    await page.screenshot({ path: info.outputPath(`ventas-${paso}-390.png`), animations: "disabled" })
  })
  const fecha = dialogo.getByLabel("Fecha de la venta *")
  await fecha.fill("2026-11-19")
  await dialogo.getByRole("button", { name: "Agregar productos", exact: true }).click()
  await buscar.fill("collar")
  await dialogo.getByRole("button", { name: /^Agregar Collar Niebla/ }).click()
  await dialogo.getByRole("button", { name: "Continuar", exact: true }).click()
  await expect(fecha).toHaveValue("2026-11-19")
  await expect(dialogo.getByLabel("Cantidad de Anillo Aura", { exact: true })).toHaveValue("2")
  await dialogo.getByRole("button", { name: "Quitar Collar Niebla", exact: true }).click()
  await expect(total).toContainText("43.300")
  const c = con()
  try {
    await c.db.update(inventario).set({ cantidad: 1 }).where(eq(inventario.productoId, ejemplos[0].id))
    await dialogo.getByRole("button", { name: "Registrar venta", exact: true }).click()
    await expect(dialogo.getByRole("alert")).toContainText("hay 1 y la venta pide 2")
    await expect(dialogo.getByLabel("Cantidad de Anillo Aura", { exact: true })).toHaveValue("2")
    expect((await c.db.select().from(inventario).where(eq(inventario.productoId, ejemplos[1].id)))[0].cantidad).toBe(3)
    await c.db.update(inventario).set({ cantidad: 7 }).where(eq(inventario.productoId, ejemplos[0].id))
    await c.db.update(producto).set({ precio: "12500" }).where(eq(producto.id, ejemplos[0].id))
    await dialogo.getByRole("button", { name: "Registrar venta", exact: true }).evaluate(boton => {
      const enviar = boton as HTMLButtonElement
      enviar.click()
      enviar.click()
    })
    await expect(dialogo.getByRole("heading", { name: "Venta registrada" })).toBeVisible()
    await expect(dialogo.getByText(/El total registrado difiere/)).toBeVisible()
    await page.screenshot({ path: info.outputPath("ventas-confirmacion-390.png"), animations: "disabled" })
    const saldos = await c.db.select().from(inventario).where(inArray(inventario.productoId, ejemplos.slice(0, 2).map(p => p.id)))
    expect(Object.fromEntries(saldos.map(s => [s.productoId, s.cantidad]))).toEqual({ [ejemplos[0].id]: 5, [ejemplos[1].id]: 2 })
    await dialogo.getByRole("button", { name: "Nueva venta" }).click()
    await expect(dialogo.getByRole("button", { name: "Continuar" })).toBeDisabled()
  } finally { await c.pool.end() }
})

test("mantiene dos costos, crea un producto oculto con saldo cero y suma la entrada una vez", async ({ page }, info) => {
  await iniciarSesion(page)
  await page.goto("/admin/compras")
  await page.getByRole("button", { name: "Registrar compra" }).click()
  const dialogo = page.getByRole("dialog")
  await dialogo.getByRole("button", { name: /^Agregar Aros Lumbre/ }).click()
  await dialogo.getByLabel("Cantidad de Aros Lumbre, línea 1", { exact: true }).fill("3")
  await dialogo.getByLabel("Costo unitario de Aros Lumbre, línea 1").fill("3500")
  await dialogo.getByRole("button", { name: "Agregar otra línea de Aros Lumbre con otro costo" }).click()
  await dialogo.getByLabel("Costo unitario de Aros Lumbre, línea 2").fill("3200")
  await dialogo.getByRole("button", { name: "Crear producto" }).click()
  await dialogo.getByLabel("Nombre *", { exact: true }).fill(nombreAlta)
  await dialogo.getByLabel("Precio de venta (ARS) *").fill("6900")
  await dialogo.getByLabel("Categoría *").selectOption("ux-accesorios")
  await expect(dialogo.getByLabel("Stock inicial")).toHaveCount(0)
  await dialogo.getByRole("button", { name: "Crear y volver a la compra" }).click()
  await expect(dialogo.getByLabel("Costo unitario de Aros Lumbre, línea 1")).toHaveValue("3500")
  const c = con()
  try {
    const [creado] = await c.db.select().from(producto).where(eq(producto.nombre, nombreAlta))
    expect(creado.publicado).toBe(false)
    expect((await c.db.select().from(inventario).where(eq(inventario.productoId, creado.id)))[0].cantidad).toBe(0)
    expect(await c.db.select().from(movimientoStock).where(eq(movimientoStock.productoId, creado.id))).toHaveLength(0)
    await dialogo.getByLabel("Costo unitario de Dije Mareas, línea 3").fill("2700")
    await expect(dialogo.getByRole("status", { name: "Total estimado" })).toContainText("16.400")
    await verificarPasosMoviles(page, dialogo, "compra", async paso => {
      await page.screenshot({ path: info.outputPath(`compras-${paso}-390.png`), animations: "disabled" })
    })
    await expect(dialogo.getByLabel("Cantidad de Aros Lumbre, línea 1", { exact: true })).toHaveValue("3")
    await expect(dialogo.getByLabel("Costo unitario de Aros Lumbre, línea 1")).toHaveValue("3500")
    await expect(dialogo.getByLabel("Costo unitario de Aros Lumbre, línea 2")).toHaveValue("3200")
    await expect(dialogo.getByLabel("Costo unitario de Dije Mareas, línea 3")).toHaveValue("2700")
    await dialogo.getByRole("button", { name: "Registrar compra", exact: true }).evaluate(boton => {
      const enviar = boton as HTMLButtonElement
      enviar.click()
      enviar.click()
    })
    await expect(dialogo.getByRole("heading", { name: "Compra registrada" })).toBeVisible()
    await page.screenshot({ path: info.outputPath("compras-confirmacion-390.png"), animations: "disabled" })
    expect(await c.db.select().from(movimientoStock).where(eq(movimientoStock.productoId, creado.id))).toHaveLength(1)
    const [linea] = await c.db.select().from(compraLinea).where(eq(compraLinea.productoId, creado.id))
    const cabecera = (await c.db.select().from(compra).where(eq(compra.id, linea.compraId)))[0]
    expect(cabecera.total).toBe("16400.00")
    const lineas = await c.db.select().from(compraLinea).where(eq(compraLinea.compraId, linea.compraId)).orderBy(compraLinea.numeroLinea)
    expect(lineas.map(l => l.costoUnitarioHistorico)).toEqual(["3500.00", "3200.00", "2700.00"])
    expect((await c.db.select().from(inventario).where(eq(inventario.productoId, creado.id)))[0].cantidad).toBe(1)
  } finally { await c.pool.end() }
})

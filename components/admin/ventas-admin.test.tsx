import { fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import type { ProductoParaVender } from "@/lib/modulos/ventas/administracion-contrato"
import type { ResumenVenta, VentaDetalle } from "@/lib/modulos/ventas/contrato"
import { VentasAdmin, type FiltrosVentas } from "./ventas-admin"

const { registrar, anular, detalle, refresh } = vi.hoisted(() => ({ registrar: vi.fn(), anular: vi.fn(), detalle: vi.fn(), refresh: vi.fn() }))
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }))
vi.mock("@/app/admin/(panel)/ventas/acciones", () => ({
  registrarVentaAccion: registrar, anularVentaAccion: anular, consultarDetalleVentaAccion: detalle,
}))

const productos: ProductoParaVender[] = [
  { productoId: "p1", nombre: "Anillo", categoriaNombre: "Anillos", precio: "10.10", saldo: 5 },
  { productoId: "p2", nombre: "Pulsera", categoriaNombre: "Pulseras", precio: "0.10", saldo: 2 },
  { productoId: "p3", nombre: "Collar", categoriaNombre: "Collares", precio: "50.00", saldo: 0 },
]
const sinFiltros: FiltrosVentas = { estado: "", desde: "", hasta: "" }
const resumen = (datos: Partial<ResumenVenta> & Pick<ResumenVenta, "id">): ResumenVenta => ({
  fechaOperacion: "2026-11-05", comprador: null, total: "20.20", estado: "CONFIRMADA", cantidadLineas: 1, creadoEn: "2026-11-05T12:00:00.000Z", ...datos,
})
const ventaDetalle = (datos: Partial<VentaDetalle> = {}): VentaDetalle => ({
  id: "v1", fechaOperacion: "2026-11-05", comprador: null, total: "20.20", estado: "CONFIRMADA",
  creadoEn: "2026-11-05T12:00:00.000Z", anuladoEn: null,
  lineas: [{ numeroLinea: 1, productoId: "p1", nombreProducto: "Anillo", cantidad: 2, precioUnitario: "10.10", subtotal: "20.20" }],
  ...datos,
})

beforeEach(() => { registrar.mockReset(); anular.mockReset(); detalle.mockReset(); refresh.mockReset() })

describe("listado de ventas", () => {
  it("muestra fecha, Consumidor Final, total y estado, con la anulada diferenciada", () => {
    render(<VentasAdmin productos={productos} filtros={sinFiltros} hayMas={false} ventas={[
      resumen({ id: "v1" }),
      resumen({ id: "v2", comprador: "Ana Pérez", estado: "ANULADA", total: "5.00", cantidadLineas: 2 }),
    ]} />)

    const tabla = screen.getByRole("table", { name: "Ventas" })
    expect(within(tabla).getAllByRole("columnheader").map((h) => h.textContent)).toEqual(["Fecha", "Comprador", "Productos", "Total", "Estado", "Acciones"])
    const [primera, segunda] = within(tabla).getAllByRole("row").slice(1)
    expect(primera.textContent).toContain("05/11/2026")
    expect(primera.textContent).toContain("Consumidor Final")
    expect(primera.textContent).toContain("Confirmada")
    expect(segunda.textContent).toContain("Ana Pérez")
    expect(segunda.textContent).toContain("Anulada")
    expect(screen.getByRole("status").textContent).toBe("2 ventas")
  })

  it("avisa cuando hay mas resultados que los mostrados", () => {
    render(<VentasAdmin productos={productos} filtros={sinFiltros} hayMas ventas={[resumen({ id: "v1" })]} />)

    expect(screen.getByRole("status").textContent).toContain("hay más")
  })

  it("distingue el estado vacio, el vacio con filtros y el error de carga", () => {
    const { unmount } = render(<VentasAdmin productos={productos} filtros={sinFiltros} hayMas={false} ventas={[]} />)
    expect(screen.getByText("Todavía no registraste ventas")).toBeTruthy()
    unmount()

    const filtrado = render(<VentasAdmin productos={productos} filtros={{ ...sinFiltros, estado: "ANULADA" }} hayMas={false} ventas={[]} />)
    expect(screen.getByText("No hay ventas con estos filtros")).toBeTruthy()
    expect(screen.getAllByRole("link", { name: "Limpiar filtros" })[0].getAttribute("href")).toBe("/admin/ventas")
    filtrado.unmount()

    render(<VentasAdmin productos={productos} filtros={sinFiltros} hayMas={false} ventas={[]} errorCarga />)
    expect(screen.getByRole("alert").textContent).toContain("No pudimos consultar las ventas")
    expect(screen.getByRole("link", { name: "Reintentar consulta" }).getAttribute("href")).toBe("/admin/ventas")
    expect(screen.queryByRole("button", { name: "Registrar venta" })).toBeNull()
  })

  it("el filtro automatico conserva valores y muestra errores accesibles sin boton Filtrar", () => {
    render(<VentasAdmin productos={productos} hayMas={false} ventas={[]} filtros={{ estado: "ANULADA", desde: "2026-11-01", hasta: "ayer" }} erroresFiltro={{ hasta: "Ingresá una fecha válida." }} />)

    expect(screen.getByRole("search", { name: "Filtrar operaciones" })).toBeTruthy()
    expect(screen.queryByRole("button", { name: "Filtrar" })).toBeNull()
    expect((screen.getByLabelText("Estado") as HTMLSelectElement).value).toBe("ANULADA")
    expect((screen.getByLabelText("Desde") as HTMLInputElement).value).toBe("2026-11-01")
    expect(screen.getByLabelText("Hasta").getAttribute("aria-invalid")).toBe("true")
    expect(screen.getByText("Ingresá una fecha válida.")).toBeTruthy()
    expect(screen.getByText("Revisá los filtros para ver las ventas.")).toBeTruthy()
  })
})

describe("registrar venta", () => {
  function abrir() {
    render(<VentasAdmin productos={productos} filtros={sinFiltros} hayMas={false} ventas={[]} />)
    fireEvent.click(screen.getByRole("button", { name: "Registrar venta" }))
    return screen.getByRole("dialog")
  }
  const campoCantidad = (nombre: string) => screen.getByLabelText(`Cantidad de ${nombre}`)
  const elegir = (productoId: string, cantidad: string) => {
    const { nombre } = productos.find(p => p.productoId === productoId)!
    fireEvent.click(screen.getByRole("button", { name: new RegExp(`^Agregar ${nombre},`) }))
    fireEvent.change(campoCantidad(nombre), { target: { value: cantidad } })
  }
  const confirmar = () => fireEvent.click(screen.getByRole("button", { name: "Confirmar venta" }))

  it("no permite abrir el registro sin productos", () => {
    render(<VentasAdmin productos={[]} filtros={sinFiltros} hayMas={false} ventas={[]} />)

    expect((screen.getByRole("button", { name: "Registrar venta" }) as HTMLButtonElement).disabled).toBe(true)
  })

  it("propone la fecha de hoy y distingue productos agotados", () => {
    abrir()

    expect((screen.getByLabelText("Fecha de la venta *") as HTMLInputElement).value).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect((screen.getByRole("button", { name: "Collar, sin stock" }) as HTMLButtonElement).disabled).toBe(true)
    expect((screen.getByRole("button", { name: /^Agregar Anillo/ }) as HTMLButtonElement).disabled).toBe(false)
    expect(screen.getByLabelText("Comprador (opcional)").getAttribute("placeholder")).toBe("Consumidor Final")
  })

  it("agrega y quita lineas, y estima subtotales y total exactos", () => {
    abrir()
    elegir("p1", "2")
    elegir("p2", "3")

    const resumen = within(screen.getByRole("region", { name: "Resumen de productos" }))
    expect(resumen.getByText("$20,20")).toBeTruthy()
    expect(resumen.getByText("$0,30")).toBeTruthy()
    expect(screen.getByRole("status", { name: "Total a cobrar (estimado)" }).textContent).toContain("$20,50")
    fireEvent.click(screen.getByRole("button", { name: "Quitar Pulsera" }))
    expect(screen.queryByLabelText("Cantidad de Pulsera")).toBeNull()
    fireEvent.click(screen.getByRole("button", { name: "Quitar Anillo" }))
    expect((screen.getByRole("button", { name: "Confirmar venta" }) as HTMLButtonElement).disabled).toBe(true)
  })

  it("envía el contenido y permite iniciar otra venta con una clave nueva", async () => {
    registrar.mockResolvedValue({ estado: "ok", repetido: false, venta: ventaDetalle() })
    abrir()
    fireEvent.change(screen.getByLabelText("Comprador (opcional)"), { target: { value: "Ana" } })
    elegir("p1", "2")
    confirmar()

    await screen.findByRole("heading", { name: "Venta registrada" })
    expect(registrar).toHaveBeenCalledTimes(1)
    expect(registrar.mock.calls[0][0]).toMatchObject({
      comprador: "Ana", lineas: [{ productoId: "p1", cantidad: "2" }],
    })
    expect(registrar.mock.calls[0][0].claveSolicitud).toMatch(/^[0-9a-f-]{36}$/)
    fireEvent.click(screen.getByRole("button", { name: "Nueva venta" }))
    expect((screen.getByLabelText("Comprador (opcional)") as HTMLInputElement).value).toBe("")
    expect(screen.queryByLabelText("Cantidad de Anillo")).toBeNull()
    elegir("p1", "1")
    confirmar()
    await screen.findByRole("heading", { name: "Venta registrada" })
    expect(registrar.mock.calls[1][0].claveSolicitud).not.toBe(registrar.mock.calls[0][0].claveSolicitud)
  })

  it("con stock insuficiente informa el disponible, conserva lo ingresado y usa otra clave al reenviar", async () => {
    registrar.mockResolvedValue({ estado: "stock_insuficiente", productoId: "p2", disponible: 2, requerido: 9 })
    abrir()
    elegir("p2", "9")
    confirmar()

    const alerta = await screen.findByText(/No alcanza el stock de Pulsera: hay 2 y la venta pide 9/)
    expect(alerta.closest("[role='alert']")).toBeTruthy()
    expect((campoCantidad("Pulsera") as HTMLInputElement).value).toBe("9")
    expect(refresh).not.toHaveBeenCalled()

    fireEvent.change(campoCantidad("Pulsera"), { target: { value: "2" } })
    confirmar()
    await waitFor(() => expect(registrar).toHaveBeenCalledTimes(2))
    expect(registrar.mock.calls[1][0].claveSolicitud).not.toBe(registrar.mock.calls[0][0].claveSolicitud)
  })

  it("ante un fallo tecnico conserva los datos y reintenta con la misma clave", async () => {
    registrar.mockResolvedValue({ estado: "error_tecnico" })
    abrir()
    elegir("p1", "1")
    confirmar()
    await screen.findByText(/No pudimos confirmar el resultado/)

    fireEvent.click(screen.getByRole("button", { name: "Volver al historial" }))
    fireEvent.click(screen.getByRole("button", { name: "Registrar venta" }))
    fireEvent.click(screen.getByRole("button", { name: "Reintentar venta" }))
    await waitFor(() => expect(registrar).toHaveBeenCalledTimes(2))
    expect(registrar.mock.calls[1][0].claveSolicitud).toBe(registrar.mock.calls[0][0].claveSolicitud)
    expect(registrar.mock.calls[1][0]).toEqual(registrar.mock.calls[0][0])
    expect((campoCantidad("Anillo") as HTMLInputElement).value).toBe("1")
  })

  it("marca los campos invalidos de cada linea, los describe y lleva el foco al primero", async () => {
    registrar.mockResolvedValue({
      estado: "datos_invalidos",
      errores: { porLinea: [{ linea: 0, cantidad: "Ingresá una cantidad entera mayor a cero." }] },
    })
    abrir()
    elegir("p1", "0")
    confirmar()

    const cantidad = campoCantidad("Anillo")
    await waitFor(() => expect(document.activeElement).toBe(cantidad))
    expect(cantidad.getAttribute("aria-invalid")).toBe("true")
    expect(document.getElementById(cantidad.getAttribute("aria-describedby")!)?.textContent).toBe("Ingresá una cantidad entera mayor a cero.")
  })

  it("sin sesion lo dice y ofrece iniciar sesion", async () => {
    registrar.mockResolvedValue({ estado: "sesion_requerida" })
    abrir()
    elegir("p1", "1")
    confirmar()

    await screen.findByText("Tu sesión venció. Volvé a iniciar sesión.")
    expect(screen.getByRole("link", { name: "Iniciar sesión" }).getAttribute("href")).toBe("/admin/login")
  })
})

describe("detalle y anulacion", () => {
  function abrirDetalle(estado: ResumenVenta["estado"] = "CONFIRMADA") {
    render(<VentasAdmin productos={productos} filtros={sinFiltros} hayMas={false} ventas={[resumen({ id: "v1", estado })]} />)
    fireEvent.click(screen.getByRole("button", { name: /Ver detalle de la venta del 05\/11\/2026/ }))
  }

  it("carga el detalle con las lineas historicas y el total", async () => {
    detalle.mockResolvedValue({ estado: "ok", venta: ventaDetalle() })
    abrirDetalle()

    const tabla = await screen.findByRole("table", { name: "Productos de la venta" })
    expect(detalle).toHaveBeenCalledWith("v1")
    expect(within(tabla).getByText("Anillo")).toBeTruthy()
    expect(within(tabla).getAllByText("$20,20").length).toBeGreaterThan(0)
    expect(screen.getByText(/no se editan/)).toBeTruthy()
  })

  it("informa un error al consultar el detalle", async () => {
    detalle.mockResolvedValue({ estado: "error_tecnico" })
    abrirDetalle()

    expect((await screen.findByRole("alert")).textContent).toContain("No pudimos consultar la venta")
  })

  it("pide confirmacion antes de anular y no anula si se vuelve atras", async () => {
    detalle.mockResolvedValue({ estado: "ok", venta: ventaDetalle() })
    abrirDetalle()
    fireEvent.click(await screen.findByRole("button", { name: "Anular venta" }))

    expect(screen.getByText("¿Anular esta venta?")).toBeTruthy()
    fireEvent.click(screen.getByRole("button", { name: "No, volver" }))
    expect(anular).not.toHaveBeenCalled()
    expect(screen.getByRole("button", { name: "Anular venta" })).toBeTruthy()
  })

  it("anula al confirmar, avisa y refresca", async () => {
    detalle.mockResolvedValue({ estado: "ok", venta: ventaDetalle() })
    anular.mockResolvedValue({ estado: "ok", venta: ventaDetalle({ estado: "ANULADA" }) })
    abrirDetalle()
    fireEvent.click(await screen.findByRole("button", { name: "Anular venta" }))
    fireEvent.click(screen.getByRole("button", { name: "Sí, anular venta" }))

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
    expect(anular).toHaveBeenCalledWith("v1")
    expect(screen.getByText("Venta anulada. Las unidades volvieron al stock.")).toBeTruthy()
    expect(refresh).toHaveBeenCalledTimes(1)
  })

  it("si la respuesta de anulación falla indica revisar el estado de la venta", async () => {
    detalle.mockResolvedValue({ estado: "ok", venta: ventaDetalle() })
    anular.mockResolvedValue({ estado: "error_tecnico" })
    abrirDetalle()
    fireEvent.click(await screen.findByRole("button", { name: "Anular venta" }))
    fireEvent.click(screen.getByRole("button", { name: "Sí, anular venta" }))

    expect((await screen.findByRole("alert")).textContent).toContain("Revisá su estado en el listado antes de volver a intentar")
    expect(refresh).not.toHaveBeenCalled()
    expect(screen.getByRole("button", { name: "Sí, anular venta" })).toBeTruthy()
  })

  it("una venta ya anulada no ofrece anular y muestra su estado", async () => {
    detalle.mockResolvedValue({ estado: "ok", venta: ventaDetalle({ estado: "ANULADA", anuladoEn: "2026-11-06T12:00:00.000Z" }) })
    abrirDetalle("ANULADA")

    await screen.findByRole("table", { name: "Productos de la venta" })
    expect(screen.queryByRole("button", { name: "Anular venta" })).toBeNull()
    expect(within(screen.getByRole("dialog")).getByText("Anulada")).toBeTruthy()
  })
})

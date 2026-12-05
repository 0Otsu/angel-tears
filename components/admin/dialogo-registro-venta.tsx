"use client"

import { useEffect, useRef, useState, type FormEvent } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { registrarVentaAccion } from "@/app/admin/(panel)/ventas/acciones"
import { formatearPrecioPublico } from "@/lib/modulos/catalogo/presentacion"
import type { ProductoParaVender, ResultadoRegistroAdmin } from "@/lib/modulos/ventas/administracion-contrato"
import { estimarVenta, type LineaFormularioVenta } from "@/lib/presentacion/ventas"
import { fechaComercialIso } from "@/lib/presentacion/fecha-operacion"
import { FechaOperacion } from "./fecha-operacion"
import { CantidadOperacion, ConfirmacionOperacion, DialogoOperacionRapida, FormularioOperacionRapida, ImporteLinea, ProductoEnRevision, QuitarLineaOperacion, SelectorProductosOperacion, cantidadParaVista, enfocarErrorOperacion } from "./operacion-rapida"

export function DialogoRegistroVenta({ productos, alGuardar }: { productos: ProductoParaVender[]; alGuardar: (texto: string) => void }) {
  const router = useRouter()
  const [abierto, abrir] = useState(false)
  const [fecha, setFecha] = useState("")
  const [lineas, setLineas] = useState<LineaFormularioVenta[]>([])
  const [resultado, setResultado] = useState<ResultadoRegistroAdmin | null>(null)
  const [preciosVigentes, actualizarPrecios] = useState<Record<string, string>>({})
  const [enviando, ocupar] = useState(false)
  const enCurso = useRef(false)
  const solicitud = useRef("")
  const preciosEnviados = useRef<{ productoId: string; precio: string }[]>([])
  const formulario = useRef<HTMLFormElement>(null)
  const pendiente = resultado?.estado === "error_tecnico"
  const catalogo = productos.map(p => preciosVigentes[p.productoId] === undefined ? p : { ...p, precio: preciosVigentes[p.productoId] })
  const productosPorId = new Map(catalogo.map(p => [p.productoId, p]))
  const seleccionados = new Map(lineas.map(l => [l.productoId, cantidadParaVista(l.cantidad)]))
  const estimacion = estimarVenta(lineas, catalogo)
  const errores = resultado?.estado === "datos_invalidos" ? resultado.errores : {}

  useEffect(() => { if (!enviando && resultado) enfocarErrorOperacion(formulario.current) }, [resultado, enviando])

  function reiniciar() {
    solicitud.current = crypto.randomUUID()
    setFecha(fechaComercialIso())
    setLineas([])
    setResultado(null)
    actualizarPrecios({})
  }

  function cambiarApertura(valor: boolean) {
    if (enCurso.current) return
    if (valor && !pendiente) reiniciar()
    abrir(valor)
  }

  function actualizarLinea(productoId: string, cantidad?: string) {
    setResultado(null)
    setLineas(actuales => cantidad === undefined
      ? actuales.filter(l => l.productoId !== productoId)
      : actuales.map(l => l.productoId === productoId ? { productoId, cantidad } : l))
  }

  function agregar(productoId: string) {
    setResultado(null)
    setLineas(actuales => {
      const existente = actuales.find(l => l.productoId === productoId)
      if (!existente) return [...actuales, { productoId, cantidad: "1" }]
      return actuales.map(l => l === existente ? { productoId, cantidad: String(cantidadParaVista(l.cantidad) + 1) } : l)
    })
  }

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (enCurso.current || lineas.length === 0) return
    enCurso.current = true
    ocupar(true)
    if (!pendiente) preciosEnviados.current = catalogo.filter(p => seleccionados.has(p.productoId)).map(({ productoId, precio }) => ({ productoId, precio }))
    try {
      const respuesta = await registrarVentaAccion({ fechaOperacion: fecha, comprador: "", lineas, claveSolicitud: solicitud.current, preciosRevisados: preciosEnviados.current })
      setResultado(respuesta)
      if (respuesta.estado === "ok") {
        if (respuesta.repetido) router.refresh()
        alGuardar(respuesta.repetido ? "Esa venta ya estaba registrada." : `Venta registrada por ${formatearPrecioPublico(respuesta.venta.total)}.`)
      } else if (respuesta.estado !== "error_tecnico") {
        if (respuesta.estado === "precios_cambiados") {
          actualizarPrecios(actuales => ({ ...actuales, ...Object.fromEntries(respuesta.cambios.map(c => [c.productoId, c.precioVigente])) }))
        }
        solicitud.current = crypto.randomUUID()
      }
    } catch {
      setResultado({ estado: "error_tecnico" })
    } finally {
      enCurso.current = false
      ocupar(false)
    }
  }

  function mensajeGeneral() {
    switch (resultado?.estado) {
      case "stock_insuficiente": return `No alcanza el stock de ${productosPorId.get(resultado.productoId)?.nombre ?? "este producto"}: hay ${resultado.disponible} y la venta pide ${resultado.requerido}. Ajustá las cantidades.`
      case "conflicto_solicitud": return "Esta venta ya se había enviado con otros datos. Revisá el historial antes de continuar."
      case "precios_cambiados": return `Cambiaron los precios. La venta no se registró. Total anterior ${formatearPrecioPublico(resultado.totalRevisado)}. Total actualizado ${formatearPrecioPublico(resultado.totalVigente)}. Revisá los importes y confirmá de nuevo.`
      case "producto_no_encontrado": return "Alguno de los productos ya no existe. Revisá la selección."
      case "producto_sin_saldo": return "Un producto no tiene inventario. Revisá la selección."
      case "sesion_requerida": return "Tu sesión venció. Volvé a iniciar sesión."
      case "error_tecnico": return "No pudimos confirmar el resultado. Reintentá el mismo registro para evitar duplicados."
      default: return errores.lineas ?? errores.claveSolicitud
    }
  }

  const mensaje = mensajeGeneral()
  const confirmado = resultado?.estado === "ok" ? resultado : null

  return <DialogoOperacionRapida titulo="Registrar venta" descripcion="Seleccioná los productos y revisá el importe antes de registrar."
    abierto={abierto} cambiarApertura={cambiarApertura} enviando={enviando} pendiente={pendiente} deshabilitado={productos.length === 0 && !pendiente}>
    {confirmado ? <ConfirmacionOperacion titulo="Venta registrada" importe={confirmado.venta.total}
      unidades={confirmado.venta.lineas.reduce((total, linea) => total + linea.cantidad, 0)}
      detalle={confirmado.repetido ? "La venta ya estaba registrada. No se descontó stock otra vez." : "El stock se actualizó."}
      nueva="Nueva venta" alReiniciar={reiniciar} alCerrar={() => cambiarApertura(false)} />
      : <FormularioOperacionRapida nombre="Registrar venta" tituloRevision="Revisá la venta" formulario={formulario} enviar={enviar}
        productosSeleccionados={seleccionados.size} total={estimacion.total} totalEnSeleccion
        etiquetaTotal="Total estimado" confirmar={pendiente ? "Reintentar venta" : resultado?.estado === "precios_cambiados" ? "Confirmar venta" : "Registrar venta"}
        enviando={enviando} bloqueado={enviando || pendiente} disabled={lineas.length === 0 || resultado?.estado === "conflicto_solicitud"}
        selector={<SelectorProductosOperacion productos={catalogo} seleccionados={seleccionados} alSeleccionar={agregar} venta />}
        resumen={lineas.length ? <ul className="space-y-2.5">
          {lineas.map((linea, i) => {
            const producto = productosPorId.get(linea.productoId)
            const nombre = producto?.nombre ?? "Producto no disponible"
            const error = errores.porLinea?.find(l => l.linea === i)
            const faltante = estimacion.faltantes.find(f => f.productoId === linea.productoId)
            const subtotal = estimacion.subtotales[i]
            const cambio = resultado?.estado === "precios_cambiados" ? resultado.cambios.find(c => c.productoId === linea.productoId) : undefined
            return <li key={linea.productoId} className="space-y-2 rounded-xl border border-border bg-background px-3 py-2.5">
              <ProductoEnRevision nombre={nombre} imagenUrl={producto?.imagenUrl}
                detalle={producto && <>{formatearPrecioPublico(producto.precio)} por unidad{cambio && <p>Antes {formatearPrecioPublico(cambio.precioRevisado)} por unidad</p>}</>}
                accion={<QuitarLineaOperacion nombre={nombre} quitar={() => actualizarLinea(linea.productoId)} visible />} />
              {error?.productoId && <p tabIndex={-1} data-error-operacion className="text-sm text-destructive">{error.productoId}</p>}
              <div className="flex items-end justify-between gap-2">
                <CantidadOperacion id={`venta-cantidad-${linea.productoId}`} nombre={nombre} valor={linea.cantidad} error={error?.cantidad} amplio
                  cambiar={cantidad => actualizarLinea(linea.productoId, cantidad)} />
                <ImporteLinea subtotal={subtotal} />
              </div>
              {faltante && <p className="text-xs text-destructive">Hay {faltante.disponible} en stock. Revisá la cantidad.</p>}
            </li>
          })}
        </ul> : <p className="text-sm text-muted-foreground">Agregá un producto para empezar.</p>}
        datos={<FechaOperacion etiqueta="Fecha de la venta" valor={fecha} error={errores.fechaOperacion}
          cambiar={valor => { setFecha(valor); setResultado(null) }} />}
        error={mensaje && <div role="alert" tabIndex={-1} data-error-operacion className="text-sm text-destructive">
          {mensaje}{resultado?.estado === "sesion_requerida" && <><br /><Link href="/admin/login" className="underline">Iniciar sesión</Link></>}
        </div>} />}
  </DialogoOperacionRapida>
}

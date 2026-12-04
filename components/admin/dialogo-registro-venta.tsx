"use client"

import { useEffect, useRef, useState, type FormEvent } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { registrarVentaAccion } from "@/app/admin/(panel)/ventas/acciones"
import { formatearPrecioPublico } from "@/lib/modulos/catalogo/presentacion"
import type { ProductoParaVender, ResultadoRegistroAdmin } from "@/lib/modulos/ventas/administracion-contrato"
import { estimarVenta, hoyEnFormatoIso, type LineaFormularioVenta } from "@/lib/presentacion/ventas"
import { CantidadOperacion, ConfirmacionOperacion, DialogoOperacionRapida, FormularioOperacionRapida, SelectorProductosOperacion, cantidadParaVista, enfocarErrorOperacion } from "./operacion-rapida"

export function DialogoRegistroVenta({ productos, alGuardar }: { productos: ProductoParaVender[]; alGuardar: (texto: string) => void }) {
  const router = useRouter()
  const [abierto, abrir] = useState(false)
  const [fecha, setFecha] = useState("")
  const [comprador, setComprador] = useState("")
  const [lineas, setLineas] = useState<LineaFormularioVenta[]>([])
  const [resultado, setResultado] = useState<ResultadoRegistroAdmin | null>(null)
  const [totalEnviado, guardarTotalEnviado] = useState("")
  const [enviando, ocupar] = useState(false)
  const enCurso = useRef(false)
  const solicitud = useRef("")
  const formulario = useRef<HTMLFormElement>(null)
  const pendiente = resultado?.estado === "error_tecnico"
  const productosPorId = new Map(productos.map(p => [p.productoId, p]))
  const seleccionados = new Map(lineas.map(l => [l.productoId, cantidadParaVista(l.cantidad)]))
  const estimacion = estimarVenta(lineas, productos)
  const unidades = [...seleccionados.values()].reduce((total, cantidad) => total + cantidad, 0)
  const errores = resultado?.estado === "datos_invalidos" ? resultado.errores : {}

  useEffect(() => { if (!enviando && resultado) enfocarErrorOperacion(formulario.current) }, [resultado, enviando])

  function reiniciar() {
    solicitud.current = crypto.randomUUID()
    setFecha(hoyEnFormatoIso())
    setComprador("")
    setLineas([])
    setResultado(null)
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
    if (!pendiente) guardarTotalEnviado(estimacion.total)
    try {
      const respuesta = await registrarVentaAccion({ fechaOperacion: fecha, comprador, lineas, claveSolicitud: solicitud.current })
      setResultado(respuesta)
      if (respuesta.estado === "ok") {
        if (respuesta.repetido) router.refresh()
        alGuardar(respuesta.repetido ? "Esa venta ya estaba registrada." : `Venta registrada por ${formatearPrecioPublico(respuesta.venta.total)}.`)
      } else if (respuesta.estado !== "error_tecnico") {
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
      detalle={confirmado.venta.total !== totalEnviado
        ? `El total registrado difiere de los ${formatearPrecioPublico(totalEnviado)} que mostraba la venta. Revisá el importe cobrado. El stock se actualizó.`
        : confirmado.repetido ? "La venta ya estaba registrada. No se descontó stock otra vez." : "El stock se actualizó."}
      nueva="Nueva venta" alReiniciar={reiniciar} alCerrar={() => cambiarApertura(false)} />
      : <FormularioOperacionRapida nombre="Registrar venta" formulario={formulario} enviar={enviar} unidades={unidades} total={estimacion.total}
        etiquetaTotal="Total a cobrar (estimado)" confirmar={pendiente ? "Reintentar venta" : "Confirmar venta"}
        enviando={enviando} bloqueado={enviando || pendiente} disabled={lineas.length === 0 || resultado?.estado === "conflicto_solicitud"}
        selector={<SelectorProductosOperacion productos={productos} seleccionados={seleccionados} alSeleccionar={agregar} venta />}
        resumen={lineas.length ? <ul className="space-y-3">
          {lineas.map((linea, i) => {
            const nombre = productosPorId.get(linea.productoId)?.nombre ?? "Producto no disponible"
            const error = errores.porLinea?.find(l => l.linea === i)
            const faltante = estimacion.faltantes.find(f => f.productoId === linea.productoId)
            const subtotal = estimacion.subtotales[i]
            return <li key={linea.productoId} className="space-y-2 rounded-xl border border-border bg-background p-3">
              <div className="flex flex-wrap justify-between gap-1 text-sm font-semibold">
                <span className="[overflow-wrap:anywhere]">{nombre}</span>
                <span className="tabular-nums [overflow-wrap:anywhere]">{subtotal ? formatearPrecioPublico(subtotal) : "—"}</span>
              </div>
              {error?.productoId && <p tabIndex={-1} data-error-operacion className="text-sm text-destructive">{error.productoId}</p>}
              <CantidadOperacion id={`venta-cantidad-${linea.productoId}`} nombre={nombre} valor={linea.cantidad} error={error?.cantidad}
                cambiar={cantidad => actualizarLinea(linea.productoId, cantidad)} quitar={() => actualizarLinea(linea.productoId)} />
              {faltante && <p className="text-xs text-destructive">Saldo consultado: {faltante.disponible}. El servidor verifica el stock al confirmar.</p>}
            </li>
          })}
        </ul> : <p className="text-sm text-muted-foreground">Agregá un producto para empezar.</p>}
        datos={<details className="rounded-lg border border-border bg-background p-2.5">
          <summary className="min-h-11 cursor-pointer content-center text-sm font-medium">Datos de la venta</summary>
          <div className="mt-2 space-y-3">
            <div className="space-y-1"><Label htmlFor="venta-fecha">Fecha de la venta *</Label>
              <Input id="venta-fecha" type="date" value={fecha} onChange={e => { setFecha(e.target.value); setResultado(null) }} required
                aria-invalid={Boolean(errores.fechaOperacion)} aria-describedby={errores.fechaOperacion ? "venta-error-fecha" : undefined} className="min-h-11" />
              {errores.fechaOperacion && <p id="venta-error-fecha" className="text-sm text-destructive">{errores.fechaOperacion}</p>}
            </div>
            <div className="space-y-1"><Label htmlFor="venta-comprador">Comprador (opcional)</Label>
              <Input id="venta-comprador" value={comprador} onChange={e => { setComprador(e.target.value); setResultado(null) }} placeholder="Consumidor Final"
                aria-invalid={Boolean(errores.comprador)} aria-describedby={errores.comprador ? "venta-error-comprador" : undefined} className="min-h-11" />
              {errores.comprador && <p id="venta-error-comprador" className="text-sm text-destructive">{errores.comprador}</p>}
            </div>
          </div>
        </details>}
        error={mensaje && <div role="alert" tabIndex={-1} data-error-operacion className="text-sm text-destructive">
          {mensaje}{resultado?.estado === "sesion_requerida" && <><br /><Link href="/admin/login" className="underline">Iniciar sesión</Link></>}
        </div>} />}
  </DialogoOperacionRapida>
}

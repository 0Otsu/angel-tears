"use client"

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Plus } from "lucide-react"
import { registrarCompraAccion } from "@/app/admin/(panel)/compras/acciones"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { formatearPrecioPublico } from "@/lib/modulos/catalogo/presentacion"
import type { ProductoParaComprar, ProveedorParaComprar, ResultadoRegistroAdmin } from "@/lib/modulos/compras/administracion-contrato"
import type { CategoriaProducto } from "@/lib/modulos/productos/categorias"
import { estimarCompra, hoyEnFormatoIso, normalizarCosto, type LineaFormularioCompra } from "@/lib/presentacion/compras"
import { FormularioProducto } from "./formulario-producto"
import { CantidadOperacion, ConfirmacionOperacion, DialogoOperacionRapida, FormularioOperacionRapida, SelectorProductosOperacion, cantidadParaVista, enfocarErrorOperacion } from "./operacion-rapida"

type Linea = LineaFormularioCompra & { clave: string }

export function DialogoRegistroCompra({ productos, proveedores, categorias, alGuardar }: {
  productos: ProductoParaComprar[]
  proveedores: ProveedorParaComprar[]
  categorias?: CategoriaProducto[]
  alGuardar: (texto: string) => void
}) {
  const router = useRouter()
  const [abierto, abrir] = useState(false)
  const [fecha, setFecha] = useState("")
  const [proveedorId, setProveedorId] = useState("")
  const [nota, setNota] = useState("")
  const [lineas, setLineas] = useState<Linea[]>([])
  const [resultado, setResultado] = useState<ResultadoRegistroAdmin | null>(null)
  const [enviando, ocupar] = useState(false)
  const [alta, mostrarAlta] = useState(false)
  const [altaOcupada, ocuparAlta] = useState(false)
  const [nuevos, setNuevos] = useState<ProductoParaComprar[]>([])
  const [categoriasNuevas, setCategoriasNuevas] = useState<CategoriaProducto[]>([])
  const [avisoAlta, setAvisoAlta] = useState("")
  const enCurso = useRef(false)
  const solicitud = useRef("")
  const formulario = useRef<HTMLFormElement>(null)
  const pendiente = resultado?.estado === "error_tecnico"
  const productosPorId = useMemo(() => new Map([...nuevos, ...productos].map(p => [p.productoId, p])), [nuevos, productos])
  const catalogo = useMemo(() => [...productosPorId.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, "es")), [productosPorId])
  const seleccionados = new Map<string, number>()
  for (const linea of lineas) {
    seleccionados.set(linea.productoId, (seleccionados.get(linea.productoId) ?? 0) + cantidadParaVista(linea.cantidad))
  }
  const estimacion = estimarCompra(lineas)
  const errores = resultado?.estado === "datos_invalidos" ? resultado.errores : {}

  useEffect(() => { if (!enviando && resultado) enfocarErrorOperacion(formulario.current) }, [enviando, resultado])

  function reiniciar() {
    solicitud.current = crypto.randomUUID()
    setFecha(hoyEnFormatoIso())
    setProveedorId("")
    setNota("")
    setLineas([])
    setResultado(null)
    setAvisoAlta("")
  }

  function cambiarApertura(valor: boolean) {
    if (enCurso.current || altaOcupada) return
    if (alta && !valor) { mostrarAlta(false); return }
    if (valor && !pendiente) reiniciar()
    abrir(valor)
  }

  function agregar(productoId: string, costoSeparado = false) {
    const nueva: Linea = { clave: crypto.randomUUID(), productoId, cantidad: "1", costoUnitario: "" }
    setResultado(null)
    setLineas(actuales => {
      const linea = actuales.findLast(l => l.productoId === productoId)
      if (!linea || costoSeparado) return [...actuales, nueva]
      return actuales.map(l => l === linea ? { ...l, cantidad: String(cantidadParaVista(l.cantidad) + 1) } : l)
    })
  }

  function cambiarLinea(clave: string, cambios?: Partial<LineaFormularioCompra>) {
    setResultado(null)
    setLineas(actuales => cambios ? actuales.map(l => l.clave === clave ? { ...l, ...cambios } : l) : actuales.filter(l => l.clave !== clave))
  }

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (enCurso.current || lineas.length === 0) return
    enCurso.current = true
    ocupar(true)
    try {
      const respuesta = await registrarCompraAccion({
        fechaOperacion: fecha, proveedorId, nota, claveSolicitud: solicitud.current,
        lineas: lineas.map(({ productoId, cantidad, costoUnitario }) => ({ productoId, cantidad, costoUnitario: normalizarCosto(costoUnitario) })),
      })
      setResultado(respuesta)
      if (respuesta.estado === "ok") {
        if (respuesta.repetido) router.refresh()
        alGuardar(respuesta.repetido ? "Esa compra ya estaba registrada." : `Compra registrada por ${formatearPrecioPublico(respuesta.compra.total)}. El stock se actualizó.`)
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
      case "conflicto_solicitud": return "Esta compra ya se había enviado con otros datos. Revisá el historial antes de continuar."
      case "producto_no_encontrado": return "Alguno de los productos ya no existe. Revisá la selección."
      case "producto_sin_saldo": return "Un producto no tiene inventario. Revisá la selección."
      case "proveedor_no_encontrado": return "El proveedor ya no existe. Elegí otro o dejalo sin proveedor."
      case "proveedor_inactivo": return "El proveedor está inactivo. Elegí otro o dejalo sin proveedor."
      case "sesion_requerida": return "Tu sesión venció. Volvé a iniciar sesión."
      case "error_tecnico": return "No pudimos confirmar el resultado. Reintentá el mismo registro para evitar duplicados."
      default: return errores.lineas ?? errores.claveSolicitud
    }
  }

  const mensaje = mensajeGeneral()
  const confirmado = resultado?.estado === "ok" ? resultado : null

  return <DialogoOperacionRapida titulo="Registrar compra" descripcion="Elegí la mercadería recibida y anotá el costo de cada línea."
    abierto={abierto} cambiarApertura={cambiarApertura} enviando={enviando || altaOcupada} pendiente={pendiente}
    deshabilitado={!catalogo.length && categorias === undefined && !pendiente}>
    {confirmado ? <ConfirmacionOperacion titulo="Compra registrada" importe={confirmado.compra.total}
      unidades={confirmado.compra.lineas.reduce((total, linea) => total + linea.cantidad, 0)}
      detalle={confirmado.repetido ? "La compra ya estaba registrada. No se sumó stock otra vez." : "El stock se actualizó."}
      nueva="Nueva compra" alReiniciar={reiniciar} alCerrar={() => cambiarApertura(false)} />
      : alta && categorias ? <div className="min-h-0 grow overflow-y-auto p-4 sm:p-6">
        <FormularioProducto altaDesdeCompra categorias={[...categorias, ...categoriasNuevas.filter(c => !categorias.some(actual => actual.codigo === c.codigo))]}
          cancelar={() => mostrarAlta(false)} alCambiarOcupado={ocuparAlta}
          alGuardar={(productoId, datos, categoria) => {
            if (categoria) setCategoriasNuevas(actuales => actuales.some(c => c.codigo === categoria.codigo) ? actuales : [...actuales, categoria])
            const nombre = datos.nombre.trim()
            setNuevos(actuales => [...actuales, { productoId, nombre, categoriaNombre: categoria?.nombre ?? datos.categoriaCodigo, saldo: 0 }])
            agregar(productoId)
            setAvisoAlta(`${nombre} se agregó a la compra. Completá el costo unitario.`)
            mostrarAlta(false)
          }} />
      </div>
      : <FormularioOperacionRapida nombre="Registrar compra" tituloRevision="Revisá la compra" formulario={formulario} enviar={enviar}
        productosSeleccionados={seleccionados.size} total={estimacion.total} totalParcial={lineas.some(l => !l.costoUnitario.trim())}
        etiquetaTotal="Total estimado" confirmar={pendiente ? "Reintentar compra" : "Registrar compra"}
        enviando={enviando} bloqueado={enviando || pendiente} disabled={lineas.length === 0 || resultado?.estado === "conflicto_solicitud"}
        selector={<>
          {avisoAlta && <p role="status" className="rounded-lg bg-success-subtle p-3 text-sm text-success">{avisoAlta}</p>}
          <SelectorProductosOperacion productos={catalogo} seleccionados={seleccionados} alSeleccionar={agregar}
            accion={categorias && <Button type="button" variant="outline" className="min-h-11" onClick={() => mostrarAlta(true)}><Plus aria-hidden /> Crear producto</Button>} />
        </>}
        resumen={lineas.length ? <ul className="space-y-3">
          {lineas.map((linea, i) => {
            const producto = productosPorId.get(linea.productoId)
            const nombre = producto?.nombre ?? "Producto no disponible"
            const error = errores.porLinea?.find(l => l.linea === i)
            const subtotal = estimacion.subtotales[i]
            const nuevasUnidades = seleccionados.get(linea.productoId) ?? 0
            const id = `compra-costo-${linea.clave}`
            return <li key={linea.clave} className="space-y-2 rounded-xl border border-border bg-background p-3">
              <div className="flex flex-wrap justify-between gap-1 text-sm font-semibold">
                <span className="[overflow-wrap:anywhere]">{nombre}</span>
                <span aria-label={`Subtotal del producto ${i + 1}`} className="tabular-nums [overflow-wrap:anywhere]">{subtotal ? formatearPrecioPublico(subtotal) : "—"}</span>
              </div>
              {producto && <p className="text-xs text-muted-foreground">Stock: {producto.saldo} → {producto.saldo + nuevasUnidades} (+{nuevasUnidades} proyectadas)</p>}
              {error?.productoId && <p tabIndex={-1} data-error-operacion className="text-sm text-destructive">{error.productoId}</p>}
              <CantidadOperacion id={`compra-cantidad-${linea.clave}`} nombre={`${nombre}, línea ${i + 1}`} valor={linea.cantidad} error={error?.cantidad}
                cambiar={cantidad => cambiarLinea(linea.clave, { cantidad })} quitar={() => cambiarLinea(linea.clave)} />
              <div className="space-y-1">
                <Label htmlFor={id}>Costo unitario <span className="sr-only">de {nombre}, línea {i + 1}</span></Label>
                <Input id={id} name="costoUnitario" inputMode="decimal" placeholder="Ej. 1500,50" value={linea.costoUnitario}
                  onChange={e => cambiarLinea(linea.clave, { costoUnitario: e.target.value })} required className="min-h-11"
                  aria-invalid={Boolean(error?.costoUnitario)} aria-describedby={error?.costoUnitario ? id + "-error" : undefined} />
                {error?.costoUnitario && <p id={id + "-error"} className="text-sm text-destructive">{error.costoUnitario}</p>}
              </div>
              {lineas.find(l => l.productoId === linea.productoId) === linea &&
                <Button type="button" variant="ghost" className="min-h-11 max-w-full whitespace-normal text-left"
                  aria-label={`Agregar otra línea de ${nombre} con otro costo`} onClick={() => agregar(linea.productoId, true)}>
                  <Plus aria-hidden /> Agregar línea con otro costo
                </Button>}
            </li>
          })}
        </ul> : <p className="text-sm text-muted-foreground">Agregá la mercadería recibida.</p>}
        datos={<div className="space-y-3">
          <div className="min-w-0 space-y-1"><Label htmlFor="compra-fecha">Fecha de la compra *</Label>
            <Input id="compra-fecha" type="date" value={fecha} onChange={e => { setFecha(e.target.value); setResultado(null) }} required className="min-h-11 min-w-0"
              aria-invalid={Boolean(errores.fechaOperacion)} aria-describedby={errores.fechaOperacion ? "compra-error-fecha" : undefined} />
            {errores.fechaOperacion && <p id="compra-error-fecha" className="text-sm text-destructive">{errores.fechaOperacion}</p>}
          </div>
          <details className="rounded-lg border border-border bg-background px-3">
            <summary className="min-h-11 cursor-pointer content-center text-sm font-medium">Datos de la compra</summary>
            <div className="space-y-3 pb-3">
            <div className="space-y-1"><Label htmlFor="compra-proveedor">Proveedor (opcional)</Label>
              <select id="compra-proveedor" value={proveedorId} onChange={e => { setProveedorId(e.target.value); setResultado(null) }} className="min-h-11 w-full rounded-md border bg-background px-3 text-sm"
                aria-invalid={Boolean(errores.proveedorId)} aria-describedby={errores.proveedorId ? "compra-error-proveedor" : undefined}>
                <option value="">Sin proveedor</option>{proveedores.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}
              </select>
              {errores.proveedorId && <p id="compra-error-proveedor" className="text-sm text-destructive">{errores.proveedorId}</p>}
            </div>
            <div className="space-y-1"><Label htmlFor="compra-nota">Nota (opcional)</Label>
              <Textarea id="compra-nota" value={nota} onChange={e => { setNota(e.target.value); setResultado(null) }}
                aria-invalid={Boolean(errores.nota)} aria-describedby={errores.nota ? "compra-error-nota" : undefined} />
              {errores.nota && <p id="compra-error-nota" className="text-sm text-destructive">{errores.nota}</p>}
            </div>
            </div>
          </details>
        </div>}
        error={mensaje && <div role="alert" tabIndex={-1} data-error-operacion className="text-sm text-destructive">
          {mensaje}{resultado?.estado === "sesion_requerida" && <><br /><Link href="/admin/login" className="underline">Iniciar sesión</Link></>}
        </div>} />}
  </DialogoOperacionRapida>
}

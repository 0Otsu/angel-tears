"use client"

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Ellipsis, PackagePlus, Plus } from "lucide-react"
import { registrarCompraAccion } from "@/app/admin/(panel)/compras/acciones"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { formatearPrecioPublico } from "@/lib/modulos/catalogo/presentacion"
import type { ProductoParaComprar, ProveedorParaComprar, ResultadoRegistroAdmin } from "@/lib/modulos/compras/administracion-contrato"
import type { CategoriaProducto } from "@/lib/modulos/productos/categorias"
import { estimarCompra, normalizarCosto, type LineaFormularioCompra } from "@/lib/presentacion/compras"
import { fechaComercialIso } from "@/lib/presentacion/fecha-operacion"
import { FechaOperacion } from "./fecha-operacion"
import { FormularioProducto } from "./formulario-producto"
import { CantidadOperacion, ConfirmacionOperacion, DialogoOperacionRapida, FormularioOperacionRapida, ImporteLinea, ProductoEnRevision, QuitarLineaOperacion, SelectorProductosOperacion, cantidadParaVista, enfocarErrorOperacion } from "./operacion-rapida"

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
  const botonAlta = useRef<HTMLButtonElement>(null)
  const volverAlBotonAlta = useRef(false)
  const pendiente = resultado?.estado === "error_tecnico"
  const productosPorId = useMemo(() => new Map([...nuevos, ...productos].map(p => [p.productoId, p])), [nuevos, productos])
  const catalogo = useMemo(() => [...productosPorId.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, "es")), [productosPorId])
  const seleccionados = new Map<string, number>()
  const porProducto = new Map<string, { linea: Linea; indice: number }[]>()
  lineas.forEach((linea, indice) => {
    seleccionados.set(linea.productoId, (seleccionados.get(linea.productoId) ?? 0) + cantidadParaVista(linea.cantidad))
    const grupo = porProducto.get(linea.productoId)
    if (grupo) grupo.push({ linea, indice })
    else porProducto.set(linea.productoId, [{ linea, indice }])
  })
  const estimacion = estimarCompra(lineas)
  const errores = resultado?.estado === "datos_invalidos" ? resultado.errores : {}

  useEffect(() => { if (!enviando && resultado) enfocarErrorOperacion(formulario.current) }, [enviando, resultado])
  useEffect(() => {
    if (!alta && volverAlBotonAlta.current) {
      volverAlBotonAlta.current = false
      botonAlta.current?.focus({ preventScroll: true })
    }
  }, [alta])

  function reiniciar() {
    solicitud.current = crypto.randomUUID()
    setFecha(fechaComercialIso())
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
      : <>
      {alta && categorias && <div className="min-h-0 grow overflow-y-auto p-4 sm:p-6">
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
      </div>}
      <div className={alta ? "hidden" : "contents"}>
      <FormularioOperacionRapida nombre="Registrar compra" tituloRevision="Revisá la compra" formulario={formulario} enviar={enviar}
        productosSeleccionados={seleccionados.size} total={estimacion.total} totalParcial={lineas.some(l => !l.costoUnitario.trim())}
        etiquetaTotal="Total estimado" confirmar={pendiente ? "Reintentar compra" : "Registrar compra"}
        enviando={enviando} bloqueado={enviando || pendiente} disabled={lineas.length === 0 || resultado?.estado === "conflicto_solicitud"}
        selector={<SelectorProductosOperacion productos={catalogo} seleccionados={seleccionados} alSeleccionar={agregar} aviso={avisoAlta}
          accion={categorias && <Button ref={botonAlta} type="button" variant="outline"
            className="min-h-11 w-full justify-start rounded-xl border-dashed border-brand-border bg-brand/10 font-semibold hover:bg-brand/20"
            onClick={() => { volverAlBotonAlta.current = true; mostrarAlta(true) }}><PackagePlus aria-hidden /> Crear producto nuevo</Button>} />}
        resumen={lineas.length ? <ul className="space-y-2.5">
          {[...porProducto].map(([productoId, grupo]) => {
            const producto = productosPorId.get(productoId)
            const nombre = producto?.nombre ?? "Producto no disponible"
            const nuevasUnidades = seleccionados.get(productoId) ?? 0
            return <li key={productoId} className="rounded-xl border border-border bg-background p-3">
              <ProductoEnRevision nombre={nombre} imagenUrl={producto?.imagenUrl}
                detalle={producto && <div className="flex flex-wrap gap-x-2"><span>Stock actual: {producto.saldo}</span>
                  <span className="font-semibold text-foreground">Al registrar: {producto.saldo + nuevasUnidades}</span></div>}
                accion={<DropdownMenu modal={false}>
                  <DropdownMenuTrigger asChild><Button type="button" size="icon" variant="ghost" className="size-11"
                    aria-label={`Opciones de ${nombre}`}><Ellipsis aria-hidden /></Button></DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="z-[60] max-w-[calc(100vw-1rem)]">
                    <DropdownMenuItem className="min-h-11" onSelect={() => agregar(productoId, true)}>
                      <Plus aria-hidden /> Agregar unidades con otro costo
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>} />
              <ul className="mt-2 divide-y divide-border border-t border-border">
                {grupo.map(({ linea, indice }) => {
                  const error = errores.porLinea?.find(l => l.linea === indice)
                  const id = `compra-costo-${linea.clave}`
                  const nombreLinea = `${nombre}, línea ${indice + 1}`
                  return <li key={linea.clave} className="pt-2 [&:not(:last-child)]:pb-2">
                    {error?.productoId && <p tabIndex={-1} data-error-operacion className="mb-1 text-sm text-destructive">{error.productoId}</p>}
                    <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-2.5">
                      <CantidadOperacion id={`compra-cantidad-${linea.clave}`} nombre={nombreLinea} valor={linea.cantidad} error={error?.cantidad}
                        cambiar={cantidad => cambiarLinea(linea.clave, { cantidad })} />
                      <div className="min-w-0 space-y-1">
                        <Label htmlFor={id} className="text-xs">Costo unitario <span className="sr-only">de {nombreLinea}</span></Label>
                        <Input id={id} name="costoUnitario" inputMode="decimal" placeholder="Ej. 1500,50" value={linea.costoUnitario}
                          onChange={e => cambiarLinea(linea.clave, { costoUnitario: e.target.value })} required className="h-[42px] min-w-0 px-2"
                          aria-invalid={Boolean(error?.costoUnitario)} aria-describedby={error?.costoUnitario ? id + "-error" : undefined} />
                        {error?.costoUnitario && <p id={id + "-error"} className="text-sm text-destructive">{error.costoUnitario}</p>}
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <QuitarLineaOperacion nombre={nombreLinea} quitar={() => cambiarLinea(linea.clave)} />
                      <ImporteLinea subtotal={estimacion.subtotales[indice]} />
                    </div>
                  </li>
                })}
              </ul>
            </li>
          })}
        </ul> : <p className="text-sm text-muted-foreground">Agregá la mercadería recibida.</p>}
        datos={<div className="space-y-3">
          <FechaOperacion etiqueta="Fecha de la compra" valor={fecha} error={errores.fechaOperacion}
            cambiar={valor => { setFecha(valor); setResultado(null) }} />
          <details className="rounded-lg border border-border bg-background px-3">
            <summary className="min-h-11 cursor-pointer content-center text-sm font-medium">Proveedor y observaciones <span className="text-xs font-normal text-muted-foreground">(opcional)</span></summary>
            <div className="space-y-3 pb-3">
            <div className="space-y-1"><Label htmlFor="compra-proveedor">Proveedor (opcional)</Label>
              <select id="compra-proveedor" value={proveedorId} onChange={e => { setProveedorId(e.target.value); setResultado(null) }} className="min-h-11 w-full rounded-md border bg-background px-3 text-sm"
                aria-invalid={Boolean(errores.proveedorId)} aria-describedby={errores.proveedorId ? "compra-error-proveedor" : undefined}>
                <option value="">Sin proveedor</option>{proveedores.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}
              </select>
              {errores.proveedorId && <p id="compra-error-proveedor" className="text-sm text-destructive">{errores.proveedorId}</p>}
            </div>
            <div className="space-y-1"><Label htmlFor="compra-nota">Observaciones (opcional)</Label>
              <Textarea id="compra-nota" value={nota} onChange={e => { setNota(e.target.value); setResultado(null) }}
                aria-invalid={Boolean(errores.nota)} aria-describedby={errores.nota ? "compra-error-nota" : undefined} />
              {errores.nota && <p id="compra-error-nota" className="text-sm text-destructive">{errores.nota}</p>}
            </div>
            </div>
          </details>
        </div>}
        error={mensaje && <div role="alert" tabIndex={-1} data-error-operacion className="text-sm text-destructive">
          {mensaje}{resultado?.estado === "sesion_requerida" && <><br /><Link href="/admin/login" className="underline">Iniciar sesión</Link></>}
        </div>} />
      </div>
      </>}
  </DialogoOperacionRapida>
}

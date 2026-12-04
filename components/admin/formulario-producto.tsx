"use client"

import { startTransition, useEffect, useRef, useState, useTransition, type FormEvent, type ReactNode } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { EyeOff } from "lucide-react"
import { crearProductoAccion, editarProductoAccion } from "@/app/admin/(panel)/productos/acciones"
import type { ConsultaAdministrativa, EstadoFormularioProducto, ProductoAdministrativo } from "@/lib/modulos/productos/administracion-contrato"
import { PendingButton } from "@/components/ui/pending-button"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { normalizarPrecioDecimal } from "@/lib/modulos/productos/validacion"
import { PanelAdmin, TituloPanel } from "./piezas-admin"
import { AvisoProductoGuardado } from "./aviso-producto-guardado"

import type { CategoriaProducto } from "@/lib/modulos/productos/categorias"
import { DialogoNuevaCategoria } from "./dialogo-nueva-categoria"

const campos = [
  { nombre: "nombre", etiqueta: "Nombre", requerido: true, ejemplo: "Ej: Pulsera Olivia" },
  { nombre: "precio", etiqueta: "Precio de venta (ARS)", requerido: true, ejemplo: "Ej: 33000" },
  { nombre: "descripcion", etiqueta: "Descripción", ejemplo: "Ej: Pulsera regulable con detalles dorados" },
  { nombre: "material", etiqueta: "Material", ejemplo: "Ej: Acero inoxidable" },
  { nombre: "medida", etiqueta: "Medidas", ejemplo: "Ej: 18 cm" },
  { nombre: "color", etiqueta: "Color", ejemplo: "Ej: Dorado" },
  { nombre: "cuidados", etiqueta: "Cuidados", ejemplo: "Ej: Evitar contacto con agua y perfume" },
] as const

// Adaptacion de entrada humana; el servidor sigue validando las mismas reglas exactas.
function precioParaEnviar(texto: string) {
  const decimal = texto.trim().replace(",", ".")
  return normalizarPrecioDecimal(decimal) ?? decimal
}
function errorPrecio(texto: string, mensajeServidor: string) {
  if (!texto.trim()) return "Ingresá un precio de venta."
  const decimal = precioParaEnviar(texto)
  const precio = normalizarPrecioDecimal(decimal)
  if (precio === "0.00" || precio?.startsWith("-")) return "Ingresá un precio mayor a $0."
  if (/^-?\d+[.,]\d{3,}$/.test(texto.trim())) return "El precio admite hasta dos decimales."
  if (precio === null && /^-?\d+(?:\.\d{1,2})?$/.test(decimal)) return "El precio es demasiado alto. Ingresá un importe menor."
  if (precio === null) return "Ingresá un precio válido, por ejemplo 33000 o 33000,50."
  return mensajeServidor
}

type NombreCampo = typeof campos[number]["nombre"] | "categoriaCodigo"
function valoresIniciales(producto?: ProductoAdministrativo): Record<NombreCampo, string> {
  return {
    nombre: producto?.nombre ?? "", precio: producto?.precio ?? "", categoriaCodigo: producto?.categoriaCodigo ?? "",
    descripcion: producto?.descripcion ?? "", material: producto?.material ?? "", medida: producto?.medida ?? "",
    color: producto?.color ?? "", cuidados: producto?.cuidados ?? "",
  }
}

function mensaje(resultado: EstadoFormularioProducto) {
  switch (resultado.estado) {
    case "sesion_requerida": return "Tu sesión venció. Volvé a iniciar sesión antes de guardar."
    case "conflicto_version": return "El producto cambió desde que lo abriste."
    case "no_encontrado": return "El producto ya no está disponible. Recargá el listado."
    case "error_tecnico": return "No pudimos guardar el producto. Conservamos tus datos para que puedas reintentar."
    case "datos_invalidos": return "Revisá los campos indicados."
    default: return null
  }
}

export function FormularioProducto({ producto, categorias, cancelar, versionPropia, alGuardar, alCambiarOcupado, alCambiarBorrador, accionCancelar, altaDesdeCompra = false }: {
  producto?: ProductoAdministrativo
  categorias: ConsultaAdministrativa["categorias"]
  cancelar: () => void
  versionPropia?: number
  alGuardar?: (id: string, datos: Record<NombreCampo, string>, categoria?: CategoriaProducto) => void
  alCambiarOcupado?: (ocupado: boolean) => void
  alCambiarBorrador?: (pendiente: boolean) => void
  accionCancelar?: ReactNode
  altaDesdeCompra?: boolean
}) {
  const [valores, setValores] = useState(() => valoresIniciales(producto))
  const [categoriasNuevas, setCategoriasNuevas] = useState<CategoriaProducto[]>([])
  const opcionesCategorias = [...categorias, ...categoriasNuevas.filter(nueva => !categorias.some(c => c.codigo === nueva.codigo))]
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"))
  const [stockInicial, setStockInicial] = useState("0")
  const [guardados, setGuardados] = useState(() => ({ ...valoresIniciales(producto), stockInicial: "0" }))
  const claveAlta = useRef<string | null>(null)
  useEffect(() => {
    alCambiarBorrador?.(JSON.stringify({ ...valores, stockInicial }) !== JSON.stringify(guardados))
  }, [valores, stockInicial, guardados, alCambiarBorrador])
  const [versionEsperada, setVersionEsperada] = useState(producto?.version ?? 0)
  const [resultado, setResultado] = useState<EstadoFormularioProducto>({ estado: "inicial" })
  const [guardando, ocupar] = useState(false)
  const [navegando, navegar] = useTransition()
  const enviando = useRef(false)
  const pendiente = guardando || navegando
  useEffect(() => { alCambiarOcupado?.(pendiente) }, [pendiente, alCambiarOcupado])
  const formularioRef = useRef<HTMLFormElement>(null)
  const tituloAlta = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (altaDesdeCompra) tituloAlta.current?.focus()
  }, [altaDesdeCompra])
  const router = useRouter()
  const errores = resultado.estado === "datos_invalidos" ? resultado.errores : {}

  useEffect(() => {
    if (!pendiente && resultado.estado === "datos_invalidos") {
      const campo = formularioRef.current?.elements.namedItem(Object.keys(resultado.errores)[0])
      if (campo instanceof HTMLElement) campo.focus()
    }
  }, [pendiente, resultado])

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (pendiente || enviando.current) return
    const formulario = evento.currentTarget
    const datos = new FormData(formulario)
    const valoresEnviados = { ...valores, precio: precioParaEnviar(valores.precio) }
    datos.set("precio", valoresEnviados.precio)
    if (altaDesdeCompra) datos.set("stockInicial", "0")
    enviando.current = true; ocupar(true)
    try {
      let respuesta: EstadoFormularioProducto
      try {
        if (!producto) {
          claveAlta.current ??= crypto.randomUUID()
          datos.set("claveSolicitud", claveAlta.current)
        }
        respuesta = await (producto ? editarProductoAccion(datos) : crearProductoAccion(datos))
      } catch {
        respuesta = { estado: "error_tecnico" }
      }
      setResultado(respuesta.estado === "datos_invalidos" && respuesta.errores.precio
        ? { ...respuesta, errores: { ...respuesta.errores, precio: errorPrecio(valores.precio, respuesta.errores.precio) } }
        : respuesta)
      if (respuesta.estado === "ok") {
        setGuardados({ ...valores, stockInicial })
        if (producto) setVersionEsperada(Math.max(versionEsperada, versionPropia ?? 0) + 1)
        if (producto) {
          alGuardar?.(respuesta.productoId, valoresEnviados, opcionesCategorias.find(c => c.codigo === valoresEnviados.categoriaCodigo))
          startTransition(() => router.refresh())
        } else navegar(() => alGuardar?.(respuesta.productoId, valoresEnviados, opcionesCategorias.find(c => c.codigo === valoresEnviados.categoriaCodigo)))
      }
    } finally { enviando.current = false; ocupar(false) }
  }

  function campo(nombre: typeof campos[number]["nombre"]) {
    const campo = campos.find(c => c.nombre === nombre)!
    const requerido = "requerido" in campo && campo.requerido
    const Control = campo.nombre === "descripcion" || campo.nombre === "cuidados" ? Textarea : Input
    return <div key={campo.nombre} className="min-w-0 space-y-2">
      <Label htmlFor={`producto-${campo.nombre}`}>{campo.etiqueta}{requerido ? " *" : ""}</Label>
      <Control id={`producto-${campo.nombre}`} name={campo.nombre} value={valores[campo.nombre]} placeholder={campo.ejemplo}
        onChange={(e) => setValores({ ...valores, [campo.nombre]: e.target.value })}
        required={requerido} aria-invalid={Boolean(errores[campo.nombre])}
        aria-describedby={errores[campo.nombre] ? `error-${campo.nombre}` : undefined}
        inputMode={campo.nombre === "precio" ? "decimal" : undefined} className={Control === Input ? "min-h-11 bg-background" : "h-24 bg-background"} />
      {errores[campo.nombre] && <p id={`error-${campo.nombre}`} className="text-sm text-destructive">{errores[campo.nombre]}</p>}
    </div>
  }

  const contenido = <form ref={formularioRef} onSubmit={enviar} noValidate aria-label={producto ? "Editar producto" : "Nuevo producto"}
    className={altaDesdeCompra ? "space-y-4" : "space-y-5 px-5 pb-6 lg:px-6"}>
      {producto && <><input type="hidden" name="id" value={producto.id} /><input type="hidden" name="version" value={Math.max(versionEsperada, versionPropia ?? 0)} /></>}
      <fieldset disabled={pendiente} className="min-w-0 space-y-4">
        <legend className={altaDesdeCompra ? "sr-only" : "mb-3 text-sm font-medium"}>Información básica</legend>
        <div className="grid min-w-0 gap-4 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          {campo("nombre")}
          {campo("precio")}
        </div>
        <div className="grid min-w-0 gap-4 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-x-2 md:min-h-11">
              <Label htmlFor="producto-categoria">Categoría *</Label>
              <DialogoNuevaCategoria deshabilitado={pendiente} alCrear={categoria => {
                setCategoriasNuevas(prev => [...prev, categoria])
                setValores(prev => ({ ...prev, categoriaCodigo: categoria.codigo }))
              }} />
            </div>
            <select id="producto-categoria" name="categoriaCodigo" value={valores.categoriaCodigo}
              onChange={(e) => setValores({ ...valores, categoriaCodigo: e.target.value })} required
              aria-invalid={Boolean(errores.categoriaCodigo)} aria-describedby={errores.categoriaCodigo ? "error-categoriaCodigo" : undefined}
              className="h-11 w-full rounded-md border border-border bg-background px-3 text-sm focus-visible:outline-2 focus-visible:outline-primary">
              <option value="">Elegí una categoría</option>
              {opcionesCategorias.map((c) => <option key={c.codigo} value={c.codigo}>{c.nombre}</option>)}
            </select>
            {errores.categoriaCodigo && <p id="error-categoriaCodigo" className="text-sm text-destructive">{errores.categoriaCodigo}</p>}
          </div>
          {!producto && !altaDesdeCompra && <div className="min-w-0 space-y-2">
            <Label htmlFor="producto-stock-inicial" className="md:flex md:min-h-11 md:items-center">Stock inicial</Label>
            <Input id="producto-stock-inicial" name="stockInicial" inputMode="numeric" value={stockInicial}
              onChange={(e) => setStockInicial(e.target.value)} className="min-h-11 bg-background"
              aria-invalid={Boolean(errores.stockInicial)}
              aria-describedby={errores.stockInicial ? "ayuda-stock-inicial error-stock-inicial" : "ayuda-stock-inicial"} />
            <p id="ayuda-stock-inicial" className="text-sm text-muted-foreground">Indicá cuántas unidades tenés actualmente. Podés dejarlo en cero y modificarlo después.</p>
            {errores.stockInicial && <p id="error-stock-inicial" className="text-sm text-destructive">{errores.stockInicial}</p>}
          </div>}
        </div>
      </fieldset>
      {!altaDesdeCompra && <div className="border-t border-border/60 pt-4">
        <fieldset disabled={pendiente} className="min-w-0 space-y-4">
          <legend className="mb-3 text-sm font-medium">Detalles adicionales (opcional)</legend>
          <div className="grid min-w-0 gap-4 md:grid-cols-2">
            {campo("descripcion")}
            {campo("cuidados")}
          </div>
          <div className="grid min-w-0 gap-4 md:grid-cols-3">
            {campo("material")}
            {campo("medida")}
            {campo("color")}
          </div>
        </fieldset>
      </div>}
      {resultado.estado === "ok" && <AvisoProductoGuardado key={versionEsperada} texto={producto ? "Cambios guardados." : "Producto creado."} />}
      {mensaje(resultado) && <div role="alert" className="space-y-2 text-sm text-destructive">
        <p>{mensaje(resultado)}</p>
        {errores.claveSolicitud && <p>{errores.claveSolicitud}</p>}
        {resultado.estado === "sesion_requerida" && <Link href="/admin/login" className="underline">Iniciar sesión</Link>}
        {(resultado.estado === "conflicto_version" || resultado.estado === "no_encontrado") && <Button type="button" variant="outline" onClick={() => { window.location.reload() }}>Recargar datos</Button>}
      </div>}
      <div className={altaDesdeCompra ? "grid gap-2 border-t border-border pt-4 sm:flex sm:justify-end" : "flex flex-wrap gap-3 md:justify-end"}>
        {accionCancelar ?? <Button type="button" variant="outline" className={altaDesdeCompra ? "order-2 min-h-11 sm:order-none" : "border-destructive/35 text-destructive hover:bg-destructive/5"}
          disabled={pendiente} onClick={cancelar}>Cancelar</Button>}
        <PendingButton className="min-h-11" pending={pendiente} pendingLabel="Guardando…" type="submit" disabled={pendiente || opcionesCategorias.length === 0}>{producto ? "Guardar cambios" : altaDesdeCompra ? "Crear y agregar a la compra" : "Guardar y continuar"}</PendingButton>
      </div>
    </form>

  if (altaDesdeCompra) return <section className="mx-auto max-w-lg space-y-5" aria-label="Alta rápida de producto">
    <h3 ref={tituloAlta} tabIndex={-1} className="font-serif text-2xl focus:outline-none">Crear producto nuevo</h3>
    <div className="flex gap-2.5 rounded-xl border border-border bg-card px-3 py-2.5 text-sm">
      <EyeOff aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      <div><p className="font-semibold">Se crea oculto</p><p className="text-muted-foreground">El stock se suma al registrar la compra.</p></div>
    </div>
    {contenido}
  </section>

  return <PanelAdmin><TituloPanel titulo="Datos del producto" />{contenido}</PanelAdmin>
}

"use client"

import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react"
import { ArrowLeft, ArrowRight, Check, CheckCircle2, ImageOff, Minus, Plus, Search, Trash2, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { ImagenProducto } from "@/components/ui/imagen-producto"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { PendingButton } from "@/components/ui/pending-button"
import { formatearPrecioPublico } from "@/lib/modulos/catalogo/presentacion"
import { cn } from "@/lib/utils"

const TAMANO_PAGINA = 24
const ESCRITORIO = "(min-width: 64rem)"

function esEscritorio() {
  return typeof window.matchMedia !== "function" || window.matchMedia(ESCRITORIO).matches
}

type ProductoSelector = {
  productoId: string
  nombre: string
  categoriaNombre: string
  saldo: number
  imagenUrl?: string
  precio?: string
}

function normalizarBusqueda(valor: string) {
  return valor.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("es").trim()
}

export function SelectorProductosOperacion({ productos, seleccionados, alSeleccionar, venta = false, accion, aviso }: {
  productos: readonly ProductoSelector[]
  seleccionados: ReadonlyMap<string, number>
  alSeleccionar: (productoId: string) => void
  venta?: boolean
  accion?: ReactNode
  aviso?: string
}) {
  const id = useId()
  const [busqueda, buscar] = useState("")
  const [categoria, filtrar] = useState("")
  const [pagina, irAPagina] = useState(0)
  const buscador = useRef<HTMLInputElement>(null)
  useEffect(() => { if (esEscritorio()) buscador.current?.focus({ preventScroll: true }) }, [])
  const opciones = useMemo(() => productos.map(producto => ({ producto, nombre: normalizarBusqueda(producto.nombre) })), [productos])
  const categorias = useMemo(() => [...new Set(productos.map(p => p.categoriaNombre))].sort((a, b) => a.localeCompare(b, "es")), [productos])
  const consulta = normalizarBusqueda(busqueda)
  const coincidencias = opciones.filter(({ producto, nombre }) => (!categoria || producto.categoriaNombre === categoria) && nombre.includes(consulta))
  const ultimaPagina = Math.max(0, Math.ceil(coincidencias.length / TAMANO_PAGINA) - 1)
  const actual = Math.min(pagina, ultimaPagina)
  const inicio = actual * TAMANO_PAGINA

  return <section aria-label="Selección de productos" className="min-w-0 space-y-3">
    <div className="sticky top-0 z-10 -mx-4 space-y-2 border-b border-border bg-background px-4 py-2 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0">
      <div className={cn("grid gap-2", !venta && categorias.length > 1 && "grid-cols-[minmax(0,1fr)_minmax(0,0.65fr)]")}>
        <div className="min-w-0 space-y-1">
          <Label htmlFor={id}>Buscar producto</Label>
          <div className="relative">
            <Search aria-hidden className={cn("pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground", venta && "size-5")} />
            <Input ref={buscador} id={id} type="search" value={busqueda} placeholder="Ej. pulsera"
              className={venta ? "h-12 pl-10 md:text-base" : "h-11 pl-9"} autoComplete="off" onChange={e => { buscar(e.target.value); irAPagina(0) }} />
          </div>
        </div>
        {categorias.length > 1 && <div className="min-w-0 space-y-1">
          <Label htmlFor={id + "-categoria"}>Categoría</Label>
          <select id={id + "-categoria"} value={categoria} onChange={e => { filtrar(e.target.value); irAPagina(0) }}
            className="h-11 w-full rounded-md border border-input bg-background px-2 text-sm focus-visible:outline-2 focus-visible:outline-primary">
            <option value="">Todas</option>{categorias.map(n => <option key={n}>{n}</option>)}
          </select>
        </div>}
      </div>
      {accion}
    </div>
    {aviso && <p role="status" className="rounded-lg bg-success-subtle px-3 py-2 text-sm text-success">{aviso}</p>}
    <p role="status" className={cn("text-xs text-muted-foreground", !coincidencias.length && "py-4 text-center text-sm")}>{coincidencias.length
        ? `${inicio + 1}–${Math.min(inicio + TAMANO_PAGINA, coincidencias.length)} de ${coincidencias.length}`
        : productos.length ? "No hay coincidencias." : "Todavía no hay productos disponibles."}</p>
    {coincidencias.length > 0 && <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {coincidencias.slice(inicio, inicio + TAMANO_PAGINA).map(({ producto: p }) => {
        const cantidad = seleccionados.get(p.productoId)
        const agotado = venta && p.saldo === 0
        return <li key={p.productoId} className="min-w-0">
          <button type="button" onClick={() => alSeleccionar(p.productoId)} disabled={agotado}
            aria-label={agotado ? `${p.nombre}, sin stock` : `Agregar ${p.nombre}, ${p.saldo} en stock${p.precio !== undefined ? `, ${formatearPrecioPublico(p.precio)}` : ""}${cantidad ? `, ${cantidad} en la selección` : ""}`}
            className={cn("flex h-full w-full min-w-0 flex-col overflow-hidden rounded-xl border bg-background text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary", cantidad ? "border-brand-border bg-brand/15" : "border-border hover:border-primary", venta && cantidad && "ring-1 ring-inset ring-brand-border", agotado && "bg-card/50")}>
            <span className="relative flex h-[clamp(4rem,19vw,6rem)] w-full items-center justify-center overflow-hidden bg-card text-muted-foreground lg:aspect-[3/2] lg:h-auto">
              {p.imagenUrl ? <ImagenProducto src={p.imagenUrl} alt="" fill sizes="(max-width: 1023px) 45vw, 180px" className="object-cover" /> : <ImageOff className="size-5" aria-hidden />}
              {!venta && !!cantidad && <span aria-hidden className="absolute right-1.5 top-1.5 inline-flex items-center gap-1 rounded-full bg-brand px-2 py-1 text-xs font-semibold text-brand-foreground"><Check className="size-3" />{cantidad}</span>}
            </span>
            <span className="grid w-full gap-1 p-2">
              <span className="text-sm font-semibold leading-tight [overflow-wrap:anywhere]">{p.nombre}</span>
              {p.precio !== undefined && <span className="text-sm font-medium leading-tight tabular-nums [overflow-wrap:anywhere]">{formatearPrecioPublico(p.precio)}</span>}
              {(!venta || !agotado) && <span className="text-xs text-muted-foreground">{p.saldo === 0 ? "Sin stock" : `${p.saldo} en stock`}</span>}
            </span>
            {venta && <span aria-hidden className={cn("mt-auto flex min-h-11 w-full flex-col items-center justify-center gap-0.5 border-t px-1.5 py-1.5 text-center text-xs font-semibold", cantidad ? "border-brand-border bg-brand text-brand-foreground" : "border-border bg-card text-foreground")}>
              <span className="flex items-center gap-1">{agotado ? "Sin stock" : cantidad ? <><Check className="size-3.5" /> Agregado · {cantidad}</> : <><Plus className="size-3.5" /> Agregar</>}</span>
              {!!cantidad && <span className="font-normal">Tocá para sumar</span>}
            </span>}
          </button>
        </li>
      })}
    </ul>}
    {ultimaPagina > 0 && <div className="flex flex-wrap gap-2">
      <Button type="button" variant="outline" className="min-h-11" disabled={actual === 0} onClick={() => irAPagina(actual - 1)}>Anterior</Button>
      <Button type="button" variant="outline" className="min-h-11" disabled={actual === ultimaPagina} onClick={() => irAPagina(actual + 1)}>Siguiente</Button>
    </div>}
  </section>
}

export function ProductoEnRevision({ nombre, imagenUrl, detalle, accion }: {
  nombre: string
  imagenUrl?: string
  detalle?: ReactNode
  accion?: ReactNode
}) {
  return <div className="flex min-w-0 items-start gap-2.5">
    {imagenUrl && <span className="relative size-11 shrink-0 overflow-hidden rounded-md bg-card">
      <ImagenProducto src={imagenUrl} alt="" fill sizes="44px" className="object-cover" />
    </span>}
    <div className="min-w-0 flex-1 space-y-0.5">
      <h4 className="text-sm font-semibold leading-snug [overflow-wrap:anywhere]">{nombre}</h4>
      {detalle && <div className="text-xs text-muted-foreground [overflow-wrap:anywhere]">{detalle}</div>}
    </div>
    {accion}
  </div>
}

export function ImporteLinea({ subtotal }: { subtotal?: string | null }) {
  return <div className="min-w-0 text-right [overflow-wrap:anywhere]">
    <p className="text-xs text-muted-foreground">Subtotal</p>
    <p className="text-sm font-semibold tabular-nums">{subtotal ? formatearPrecioPublico(subtotal) : "—"}</p>
  </div>
}

export function QuitarLineaOperacion({ nombre, quitar, visible = false }: { nombre: string; quitar: () => void; visible?: boolean }) {
  return <Button type="button" size={visible ? "sm" : "icon"} variant={visible ? "outline" : "ghost"} className={cn("min-h-11 text-destructive", !visible && "size-11")} aria-label={`Quitar ${nombre}`} onClick={quitar}>
    <Trash2 aria-hidden /> {visible && "Quitar"}
  </Button>
}

export function CantidadOperacion({ nombre, id, valor, cambiar, error, amplio = false }: {
  nombre: string
  id: string
  valor: string
  cambiar: (cantidad: string) => void
  error?: string
  amplio?: boolean
}) {
  const cantidad = cantidadParaVista(valor)
  return <div className="min-w-0 space-y-1">
    <Label htmlFor={id} className="text-xs">Cantidad <span className="sr-only">de {nombre}</span></Label>
    <div className="flex w-fit max-w-full items-center rounded-lg border border-input bg-background focus-within:border-ring">
      <Button type="button" size="icon" variant="ghost" className={amplio ? "size-12 rounded-r-none bg-card" : "size-10"} aria-label={`Disminuir cantidad de ${nombre}`}
        disabled={cantidad <= 1} onClick={() => cambiar(String(cantidad - 1))}><Minus aria-hidden /></Button>
      <Input id={id} name="cantidad" type="text" inputMode="numeric" value={valor} required className="h-10 w-10 min-w-0 rounded-none border-0 px-0 text-center tabular-nums shadow-none"
        aria-invalid={Boolean(error)} aria-describedby={error ? id + "-error" : undefined} onChange={e => cambiar(e.target.value)} />
      <Button type="button" size="icon" variant="ghost" className={amplio ? "size-12 rounded-l-none bg-card" : "size-10"} aria-label={`Aumentar cantidad de ${nombre}`}
        onClick={() => cambiar(String(cantidad + 1))}><Plus aria-hidden /></Button>
    </div>
    {error && <p id={id + "-error"} className="text-sm text-destructive">{error}</p>}
  </div>
}

export function cantidadParaVista(valor: string) {
  return /^\d{1,9}$/.test(valor.trim()) ? Number(valor) : 0
}

export function enfocarErrorOperacion(formulario: HTMLFormElement | null) {
  const campo = formulario?.querySelector<HTMLElement>('[aria-invalid="true"], [data-error-operacion]')
  if (!campo) return
  const detalles = campo.closest("details")
  if (detalles) detalles.open = true
  enfocarEnCuerpo(campo)
}

function enfocarEnCuerpo(campo: HTMLElement, alInicio = false) {
  const cuerpo = campo.closest<HTMLElement>("[data-cuerpo-operacion]")
  if (cuerpo) {
    const visible = cuerpo.getBoundingClientRect()
    const destino = campo.getBoundingClientRect()
    if (alInicio || destino.top < visible.top || destino.bottom > visible.bottom) {
      cuerpo.scrollTop += destino.top - visible.top - 8
    }
  }
  campo.focus({ preventScroll: true })
}

export function DialogoOperacionRapida({ titulo, descripcion, abierto, cambiarApertura, enviando, pendiente, deshabilitado, children }: {
  titulo: string
  descripcion: string
  abierto: boolean
  cambiarApertura: (abierto: boolean) => void
  enviando: boolean
  pendiente?: boolean
  deshabilitado?: boolean
  children: ReactNode
}) {
  return <Dialog open={abierto} onOpenChange={cambiarApertura}>
    <DialogTrigger asChild><Button className="min-h-11" disabled={deshabilitado}>{titulo}</Button></DialogTrigger>
    <DialogContent showCloseButton={false} onInteractOutside={e => e.preventDefault()}
      className="flex h-[100dvh] max-h-[100dvh] max-w-none min-w-0 flex-col gap-0 overflow-hidden rounded-none border-0 p-0 motion-reduce:animate-none sm:h-[min(50rem,calc(100dvh-2rem))] sm:max-w-[calc(100%-2rem)] sm:rounded-2xl sm:border lg:max-w-5xl">
      <header className="flex shrink-0 items-start justify-between gap-3 border-b border-border px-4 py-3 sm:px-6 sm:py-4">
        <div className="min-w-0 space-y-1">
          <DialogTitle className="font-serif text-2xl font-normal">{titulo}</DialogTitle>
          <DialogDescription className="hidden sm:block">{descripcion}</DialogDescription>
        </div>
        <Button type="button" variant="ghost" className="size-11 shrink-0" aria-label={pendiente ? "Volver al historial" : "Cerrar"}
          disabled={enviando} onClick={() => cambiarApertura(false)}><X aria-hidden /></Button>
      </header>
      {children}
    </DialogContent>
  </Dialog>
}

export function FormularioOperacionRapida({ nombre, tituloRevision, formulario, enviar, selector, resumen, datos, error, productosSeleccionados, total, etiquetaTotal, totalEnSeleccion = false, totalParcial = false, confirmar, enviando, bloqueado, disabled }: {
  nombre: string
  tituloRevision: string
  formulario: React.RefObject<HTMLFormElement | null>
  enviar: (evento: FormEvent<HTMLFormElement>) => void
  selector: ReactNode
  resumen: ReactNode
  datos: ReactNode
  error: ReactNode
  productosSeleccionados: number
  total: string
  etiquetaTotal: string
  totalEnSeleccion?: boolean
  totalParcial?: boolean
  confirmar: string
  enviando: boolean
  bloqueado: boolean
  disabled: boolean
}) {
  const [paso, setPaso] = useState<"seleccion" | "revision">(bloqueado ? "revision" : "seleccion")
  const revisando = paso === "revision"
  const cuerpo = useRef<HTMLDivElement>(null)
  const encabezado = useRef<HTMLHeadingElement>(null)
  const posicionCatalogo = useRef(0)
  const cabecera = revisando ? tituloRevision : "Elegí los productos"

  useEffect(() => {
    if (esEscritorio()) return
    if (cuerpo.current) cuerpo.current.scrollTop = revisando ? 0 : posicionCatalogo.current
    encabezado.current?.focus({ preventScroll: true })
  }, [revisando])

  function revisar() {
    if (cuerpo.current) posicionCatalogo.current = cuerpo.current.scrollTop
    setPaso("revision")
  }

  function registrar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (disabled || (!revisando && !esEscritorio())) return
    if (!revisando) setPaso("revision")
    enviar(e)
  }

  return <form ref={formulario} aria-label={nombre} noValidate onSubmit={registrar}
    onKeyDown={e => { if (e.key === "Enter" && e.target instanceof HTMLInputElement) e.preventDefault() }}
    className="flex min-h-0 grow flex-col">
    <div className="shrink-0 px-4 pt-2 sm:px-6 lg:hidden">
      <p className="text-xs font-semibold text-muted-foreground">Paso {revisando ? 2 : 1} de 3</p>
      <h3 tabIndex={-1} ref={encabezado} className="font-serif text-xl focus:outline-none">{cabecera}</h3>
    </div>
    <div ref={cuerpo} data-cuerpo-operacion className="min-h-0 grow overflow-y-auto overscroll-contain px-4 pb-4 sm:px-6 lg:pt-4">
      <fieldset disabled={bloqueado} className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:gap-6">
        <legend className="sr-only">Datos de la operación</legend>
        <div className={cn("min-w-0 space-y-3", revisando && "hidden lg:block")}>{selector}</div>
        <section aria-label="Resumen de productos"
          className={cn("min-w-0 space-y-3 pt-3 lg:rounded-xl lg:border lg:border-border lg:bg-card/35 lg:p-4", !revisando && "hidden lg:block")}>
          <h3 className="hidden text-sm font-semibold lg:block">Selección</h3>
          {datos}
          {resumen}
        </section>
      </fieldset>
    </div>
    <footer className="shrink-0 space-y-2 border-t border-border bg-background px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6">
      {error && <div className={cn(!revisando && "hidden lg:block")}>{error}</div>}
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div role="status" className={cn("min-w-0 text-sm font-medium lg:hidden", revisando && "hidden")}>
          {productosSeleccionados} {productosSeleccionados === 1 ? "producto seleccionado" : "productos seleccionados"}
        </div>
        <div role="status" aria-label={etiquetaTotal} className={cn("min-w-0 break-words", !revisando && !totalEnSeleccion && "hidden lg:block")}>
          <p className="text-xs text-muted-foreground">{totalParcial ? "Total parcial · faltan costos" : etiquetaTotal}</p>
          <p className="text-2xl font-semibold leading-tight tabular-nums [overflow-wrap:anywhere]">{formatearPrecioPublico(total)}</p>
        </div>
        {!revisando && <Button type="button" className={cn("min-h-11 w-full lg:hidden", totalEnSeleccion && "min-h-12")} disabled={!productosSeleccionados || bloqueado} onClick={revisar}>
          Continuar <ArrowRight aria-hidden />
        </Button>}
        <div className={cn("w-full flex-wrap gap-2 lg:ml-auto lg:w-auto", revisando ? "flex" : "hidden lg:flex")}>
          <Button type="button" variant="outline" className={cn("min-h-11 flex-1 lg:hidden", totalEnSeleccion && "min-h-12")} disabled={bloqueado} onClick={() => setPaso("seleccion")}>
            <ArrowLeft aria-hidden /> Agregar productos
          </Button>
          <PendingButton type="submit" className={cn("min-h-11", totalEnSeleccion && "min-h-12 max-[359px]:w-full")} pending={enviando} pendingLabel="Guardando…" disabled={disabled}>{confirmar}</PendingButton>
        </div>
      </div>
    </footer>
  </form>
}

export function ConfirmacionOperacion({ titulo, importe, detalle, unidades, nueva, alReiniciar, alCerrar }: {
  titulo: string
  importe: string
  detalle: string
  unidades: number
  nueva: string
  alReiniciar: () => void
  alCerrar: () => void
}) {
  const encabezado = useRef<HTMLHeadingElement>(null)
  useEffect(() => { encabezado.current?.focus() }, [])
  return <section className="flex min-h-0 grow flex-col items-center gap-3 overflow-y-auto px-5 pb-6 pt-10 text-center sm:justify-center">
    <p className="text-xs font-medium text-muted-foreground lg:hidden">Paso 3 de 3</p>
    <CheckCircle2 className="size-9 text-success" aria-hidden />
    <h3 ref={encabezado} tabIndex={-1} className="font-serif text-3xl">{titulo}</h3>
    <p className="max-w-full text-2xl font-semibold tabular-nums [overflow-wrap:anywhere]">{formatearPrecioPublico(importe)}</p>
    <p className="text-sm text-muted-foreground">{unidades} {unidades === 1 ? "unidad" : "unidades"}</p>
    <p className="max-w-md text-sm text-muted-foreground">{detalle}</p>
    <div className="grid w-full max-w-sm gap-2 pt-2 sm:flex sm:justify-center">
      <Button type="button" className="min-h-11" onClick={alReiniciar}>{nueva}</Button>
      <Button type="button" variant="outline" className="min-h-11" onClick={alCerrar}>Volver al historial</Button>
    </div>
  </section>
}

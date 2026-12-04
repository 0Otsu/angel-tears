"use client"

import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react"
import { ArrowDown, Check, CheckCircle2, ImageOff, Minus, Plus, Search, Trash2, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { ImagenProducto } from "@/components/ui/imagen-producto"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { PendingButton } from "@/components/ui/pending-button"
import { formatearPrecioPublico } from "@/lib/modulos/catalogo/presentacion"
import { cn } from "@/lib/utils"

const TAMANO_PAGINA = 24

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

export function SelectorProductosOperacion({ productos, seleccionados, alSeleccionar, venta = false, accion }: {
  productos: readonly ProductoSelector[]
  seleccionados: ReadonlyMap<string, number>
  alSeleccionar: (productoId: string) => void
  venta?: boolean
  accion?: ReactNode
}) {
  const id = useId()
  const [busqueda, buscar] = useState("")
  const [categoria, filtrar] = useState("")
  const [pagina, irAPagina] = useState(0)
  const buscador = useRef<HTMLInputElement>(null)
  useEffect(() => { buscador.current?.focus({ preventScroll: true }) }, [])
  const opciones = useMemo(() => productos.map(producto => ({ producto, nombre: normalizarBusqueda(producto.nombre) })), [productos])
  const categorias = useMemo(() => [...new Set(productos.map(p => p.categoriaNombre))].sort((a, b) => a.localeCompare(b, "es")), [productos])
  const consulta = normalizarBusqueda(busqueda)
  const coincidencias = opciones.filter(({ producto, nombre }) => (!categoria || producto.categoriaNombre === categoria) && nombre.includes(consulta))
  const ultimaPagina = Math.max(0, Math.ceil(coincidencias.length / TAMANO_PAGINA) - 1)
  const actual = Math.min(pagina, ultimaPagina)
  const inicio = actual * TAMANO_PAGINA

  return <section aria-label="Selección de productos" className="min-w-0 space-y-3">
    <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(8rem,0.55fr)]">
      <div className={cn("min-w-0 space-y-1", categorias.length < 2 && "sm:col-span-2")}>
        <Label htmlFor={id}>Buscar producto</Label>
        <div className="relative">
          <Search aria-hidden className="pointer-events-none absolute left-3 top-3.5 size-4 text-muted-foreground" />
          <Input ref={buscador} id={id} type="search" value={busqueda} placeholder="Ej. pulsera"
            className="h-11 pl-9" autoComplete="off" onChange={e => { buscar(e.target.value); irAPagina(0) }} />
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
    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
      <p role="status" className="text-xs text-muted-foreground">{coincidencias.length
        ? `${inicio + 1}–${Math.min(inicio + TAMANO_PAGINA, coincidencias.length)} de ${coincidencias.length}`
        : productos.length ? "No hay coincidencias." : "Todavía no hay productos disponibles."}</p>
      {accion}
    </div>
    <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {coincidencias.slice(inicio, inicio + TAMANO_PAGINA).map(({ producto: p }) => {
        const cantidad = seleccionados.get(p.productoId)
        const agotado = venta && p.saldo === 0
        return <li key={p.productoId} className="min-w-0">
          <button type="button" onClick={() => alSeleccionar(p.productoId)} disabled={agotado}
            aria-label={agotado ? `${p.nombre}, sin stock` : `Agregar ${p.nombre}, ${p.saldo} en stock${p.precio !== undefined ? `, ${formatearPrecioPublico(p.precio)}` : ""}${cantidad ? `, ${cantidad} en la selección` : ""}`}
            className={cn("group flex h-full w-full min-w-0 flex-col overflow-hidden rounded-xl border bg-background text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-70", cantidad ? "border-primary" : "border-border hover:border-primary")}>
            <span className="relative flex aspect-[3/2] w-full items-center justify-center overflow-hidden bg-card text-muted-foreground">
              {p.imagenUrl ? <ImagenProducto src={p.imagenUrl} alt="" fill sizes="(max-width: 639px) 45vw, 180px" className="object-cover" /> : <ImageOff className="size-5" aria-hidden />}
              {!!cantidad && <span aria-hidden className="absolute right-1.5 top-1.5 inline-flex items-center gap-1 rounded-full bg-brand px-2 py-1 text-xs font-semibold text-brand-foreground"><Check className="size-3" />{cantidad}</span>}
            </span>
            <span className="grid w-full gap-1 p-2.5">
              <span className="text-sm font-semibold leading-snug [overflow-wrap:anywhere]">{p.nombre}</span>
              {p.precio !== undefined && <span className="text-sm font-medium tabular-nums [overflow-wrap:anywhere]">{formatearPrecioPublico(p.precio)}</span>}
              <span className="text-xs text-muted-foreground">{p.saldo === 0 ? "Sin stock" : `${p.saldo} en stock`}</span>
            </span>
          </button>
        </li>
      })}
    </ul>
    {ultimaPagina > 0 && <div className="flex flex-wrap gap-2">
      <Button type="button" variant="outline" className="min-h-11" disabled={actual === 0} onClick={() => irAPagina(actual - 1)}>Anterior</Button>
      <Button type="button" variant="outline" className="min-h-11" disabled={actual === ultimaPagina} onClick={() => irAPagina(actual + 1)}>Siguiente</Button>
    </div>}
  </section>
}

export function CantidadOperacion({ nombre, id, valor, cambiar, quitar, error }: {
  nombre: string
  id: string
  valor: string
  cambiar: (cantidad: string) => void
  quitar: () => void
  error?: string
}) {
  const cantidad = cantidadParaVista(valor)
  return <div className="space-y-1">
    <Label htmlFor={id}>Cantidad <span className="sr-only">de {nombre}</span></Label>
    <div className="flex flex-wrap items-center gap-1">
      <Button type="button" variant="outline" className="size-11" aria-label={`Disminuir cantidad de ${nombre}`}
        disabled={cantidad <= 1} onClick={() => cambiar(String(cantidad - 1))}><Minus aria-hidden /></Button>
      <Input id={id} name="cantidad" type="text" inputMode="numeric" value={valor} required className="h-11 w-14 px-1 text-center tabular-nums"
        aria-invalid={Boolean(error)} aria-describedby={error ? id + "-error" : undefined} onChange={e => cambiar(e.target.value)} />
      <Button type="button" variant="outline" className="size-11" aria-label={`Aumentar cantidad de ${nombre}`}
        onClick={() => cambiar(String(cantidad + 1))}><Plus aria-hidden /></Button>
      <Button type="button" variant="ghost" className="size-11 text-destructive" aria-label={`Quitar ${nombre}`}
        onClick={quitar}><Trash2 aria-hidden /></Button>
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

export function FormularioOperacionRapida({ nombre, formulario, enviar, selector, resumen, datos, error, unidades, total, etiquetaTotal, confirmar, enviando, bloqueado, disabled }: {
  nombre: string
  formulario: React.RefObject<HTMLFormElement | null>
  enviar: (evento: FormEvent<HTMLFormElement>) => void
  selector: ReactNode
  resumen: ReactNode
  datos: ReactNode
  error: ReactNode
  unidades: number
  total: string
  etiquetaTotal: string
  confirmar: string
  enviando: boolean
  bloqueado: boolean
  disabled: boolean
}) {
  const seleccion = useRef<HTMLHeadingElement>(null)
  return <form ref={formulario} aria-label={nombre} noValidate onSubmit={enviar}
    onKeyDown={e => { if (e.key === "Enter" && e.target instanceof HTMLInputElement) e.preventDefault() }}
    className="flex min-h-0 grow flex-col">
    <div data-cuerpo-operacion className="min-h-0 grow overflow-y-auto overscroll-contain px-4 py-4 sm:px-6">
      <fieldset disabled={bloqueado} className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:gap-6">
        <legend className="sr-only">Datos de la operación</legend>
        <div className="min-w-0 space-y-4">{selector}</div>
        <section aria-label="Resumen de productos" className="min-w-0 space-y-3 rounded-xl border border-border bg-card/35 p-3 sm:p-4">
          <h3 ref={seleccion} tabIndex={-1} className="text-sm font-semibold">Selección</h3>
          {resumen}
          {datos}
        </section>
      </fieldset>
    </div>
    <footer className="shrink-0 space-y-2 border-t border-border bg-background px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6">
      {error}
      <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-2">
        <div role="status" aria-label={etiquetaTotal} className="min-w-0 break-words">
          <p className="text-xs text-muted-foreground">{etiquetaTotal}</p>
          <p className="text-xl font-semibold tabular-nums [overflow-wrap:anywhere]">{formatearPrecioPublico(total)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {unidades > 0 && <Button type="button" variant="outline" className="min-h-11" onClick={() => { if (seleccion.current) enfocarEnCuerpo(seleccion.current, true) }}>
            <ArrowDown aria-hidden /> Ver selección ({unidades})
          </Button>}
          <PendingButton type="submit" className="min-h-11" pending={enviando} pendingLabel="Guardando…" disabled={disabled}>{confirmar}</PendingButton>
        </div>
      </div>
    </footer>
  </form>
}

export function ConfirmacionOperacion({ titulo, importe, detalle, nueva, alReiniciar, alCerrar }: {
  titulo: string
  importe: string
  detalle: string
  nueva: string
  alReiniciar: () => void
  alCerrar: () => void
}) {
  const encabezado = useRef<HTMLHeadingElement>(null)
  useEffect(() => { encabezado.current?.focus() }, [])
  return <section className="flex min-h-0 grow flex-col items-center justify-center gap-4 overflow-y-auto p-5 text-center">
    <CheckCircle2 className="size-10 text-success" aria-hidden />
    <h3 ref={encabezado} tabIndex={-1} className="font-serif text-3xl">{titulo}</h3>
    <p className="max-w-full text-2xl font-semibold tabular-nums [overflow-wrap:anywhere]">{formatearPrecioPublico(importe)}</p>
    <p className="max-w-md text-sm text-muted-foreground">{detalle}</p>
    <div className="flex flex-wrap justify-center gap-2">
      <Button type="button" className="min-h-11" onClick={alReiniciar}>{nueva}</Button>
      <Button type="button" variant="outline" className="min-h-11" onClick={alCerrar}>Volver al historial</Button>
    </div>
  </section>
}

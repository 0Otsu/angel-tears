"use client"
import { useState } from "react"
import Link from "next/link"
import { ImageOff, Plus, Search } from "lucide-react"
import { ImagenProducto as Image } from "@/components/ui/imagen-producto"
import type { ConsultaAdministrativa, ProductoAdministrativo } from "@/lib/modulos/productos/administracion-contrato"
import { formatearPrecioPublico as formatearPrecio } from "@/lib/modulos/catalogo/presentacion"
import { NavigationButton } from "@/components/ui/navigation-button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { EncabezadoAdmin, PanelAdmin, EtiquetaEstado } from "./piezas-admin"
import { AccionesProducto } from "./acciones-producto"
import { AvisoProductoGuardado } from "./aviso-producto-guardado"
import { EstadoStock } from "./estado-stock"
import { estadoVisualStock, type FiltroStock } from "@/lib/presentacion/inventario"

export function ProductosAdmin({ consulta, disponibilidad = {}, existencias = {}, filtroStockInicial = "", errorCarga = false, aviso }: { consulta: ConsultaAdministrativa; disponibilidad?: Record<string, boolean>; existencias?: Record<string, number>; filtroStockInicial?: FiltroStock; errorCarga?: boolean; aviso?: string }) {
  const [busqueda, buscar] = useState("")
  const [categoria, filtrarCategoria] = useState("")
  const [estado, filtrarEstado] = useState("")
  const [stock, filtrarStock] = useState<FiltroStock>(filtroStockInicial)
  const [confirmados, guardar] = useState<Record<string, ProductoAdministrativo>>({})
  const [avisoAccion, notificar] = useState<{ texto: string; numero: number } | null>(null)
  const actuales = consulta.productos.map(p => confirmados[p.id]?.version >= p.version ? confirmados[p.id] : p)
  const productos = actuales.filter(p => p.nombre.toLocaleLowerCase().includes(busqueda.toLocaleLowerCase()) && (!categoria || p.categoriaCodigo === categoria) && (estado === "archivado" ? p.archivado : !p.archivado && (!estado || (estado === "publicado") === p.publicado)) && (!stock || existencias[p.id] !== undefined && estadoVisualStock(existencias[p.id]) === stock))
  return <>
    <EncabezadoAdmin titulo="Productos" simple>{consulta.productos.length > 0 && <NavigationButton href="/admin/productos/nuevo" className="h-12 gap-2 px-5 text-sm"><Plus aria-hidden="true" className="size-5" />Nuevo producto</NavigationButton>}</EncabezadoAdmin>
    {(avisoAccion || aviso) && <AvisoProductoGuardado key={avisoAccion?.numero ?? aviso} texto={avisoAccion?.texto ?? aviso!} />}
    {errorCarga ? <PanelAdmin className="space-y-3 p-5"><p role="alert">No pudimos consultar los productos.</p><Link href="/admin/productos" className="underline">Reintentar consulta</Link></PanelAdmin> : actuales.length === 0 ? <PanelAdmin className="flex min-h-56 flex-col items-center justify-center gap-5 p-6 text-center"><h2 className="font-serif text-2xl">Todavía no hay productos</h2><NavigationButton href="/admin/productos/nuevo" className="h-12 gap-2 px-5"><Plus aria-hidden="true" />Crear primer producto</NavigationButton></PanelAdmin> : <>
      <div role="search" aria-label="Filtrar productos" className="grid gap-3 min-[390px]:grid-cols-2 xl:grid-cols-[minmax(0,1.5fr)_repeat(3,minmax(0,1fr))]">
        <div className="min-w-0 space-y-2 min-[390px]:col-span-2 sm:col-span-1"><Label htmlFor="productos-busqueda">Buscar por nombre</Label><div className="relative"><Search aria-hidden="true" className="pointer-events-none absolute left-3.5 top-3.5 size-4 text-muted-foreground" /><Input id="productos-busqueda" className="h-11 pl-10" placeholder="Ej: Pulsera" value={busqueda} onChange={e => buscar(e.target.value)} /></div></div>
        <div className="min-w-0 space-y-2"><Label htmlFor="productos-categoria">Categoría</Label><select id="productos-categoria" className="h-11 w-full rounded-md border bg-background px-3 text-sm focus-visible:outline-2 focus-visible:outline-primary" value={categoria} onChange={e => filtrarCategoria(e.target.value)}><option value="">Todas</option>{consulta.categorias.map(c => <option key={c.codigo} value={c.codigo}>{c.nombre}</option>)}</select></div>
        <div className="min-w-0 space-y-2"><Label htmlFor="productos-stock">Estado de stock</Label><select id="productos-stock" className="h-11 w-full rounded-md border bg-background px-3 text-sm focus-visible:outline-2 focus-visible:outline-primary" value={stock} onChange={e => filtrarStock(e.target.value as FiltroStock)}><option value="">Todo el stock</option><option value="sin_stock">Sin stock</option><option value="pocas">Pocas unidades</option><option value="disponible">Disponible</option></select></div>
        <div className="min-w-0 space-y-2 min-[390px]:col-span-2 sm:col-span-1"><Label htmlFor="productos-estado">Estado</Label><select id="productos-estado" className="h-11 w-full rounded-md border bg-background px-3 text-sm focus-visible:outline-2 focus-visible:outline-primary" value={estado} onChange={e => filtrarEstado(e.target.value)}><option value="">Activos (publicados y ocultos)</option><option value="publicado">Publicado</option><option value="oculto">Oculto</option><option value="archivado">Archivados</option></select></div>
      </div>
      <p role="status" className="text-xs text-muted-foreground">{productos.length} {productos.length === 1 ? "producto" : "productos"}</p>
      {Object.keys(existencias).length < actuales.length && <p role="status" className="text-sm text-muted-foreground">No pudimos confirmar todas las existencias. <Link href="/admin/productos" className="underline">Reintentar consulta</Link></p>}
      {productos.length === 0 ? <PanelAdmin className="space-y-3 p-6 text-center"><p>No hay productos que coincidan con estos filtros.</p><Button variant="outline" className="min-h-11" onClick={() => { buscar(""); filtrarCategoria(""); filtrarEstado(""); filtrarStock("") }}>Limpiar filtros</Button></PanelAdmin>
        : <ul aria-label="Productos registrados" className="grid min-w-0 grid-cols-1 gap-3 min-[390px]:grid-cols-2 md:grid-cols-3 md:gap-4 xl:grid-cols-4">
          {productos.map(p => {
            const saldo = existencias[p.id]
            const editor = `/admin/productos/${p.id}/editar`
            const principal = p.publicado ? `/catalogo/${p.slug}` : p.tieneImagen ? `${editor}?paso=vista-previa` : editor
            const contenido = <>
              <div className="relative flex aspect-[5/4] w-full items-center justify-center overflow-hidden bg-card text-muted-foreground">
                {p.imagen ? <Image src={p.imagen.urlSegura} alt="" fill sizes="(max-width: 389px) 100vw, (max-width: 767px) 47vw, 300px" className="object-cover" />
                  : <span className="inline-flex items-center gap-2 text-xs"><ImageOff className="size-4" aria-hidden />Sin imagen</span>}
              </div>
              <h2 className="px-3 pt-3 font-medium leading-snug [overflow-wrap:anywhere] sm:px-4">{p.nombre}</h2>
            </>
            return <li key={p.id} className="flex min-w-0 flex-col rounded-2xl border border-border bg-background shadow-sm">
              {p.archivado ? <div className="overflow-hidden rounded-t-2xl">{contenido}</div> : <Link href={principal} prefetch={false}
                target={p.publicado ? "_blank" : undefined} rel={p.publicado ? "noopener noreferrer" : undefined}
                aria-label={p.publicado ? `${p.nombre} (abre otra pestaña)` : p.tieneImagen ? `Vista previa de ${p.nombre}` : `Editar ${p.nombre}`}
                className="block overflow-hidden rounded-t-2xl hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
                {contenido}
              </Link>}
              <div className="flex grow flex-col gap-2 p-3 pt-1 sm:p-4 sm:pt-1">
                <p className="text-xs text-muted-foreground [overflow-wrap:anywhere]">{p.categoriaNombre}</p>
                <p className="font-semibold tabular-nums [overflow-wrap:anywhere]">{formatearPrecio(p.precio)}</p>
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  {saldo === undefined ? <span className="text-muted-foreground">Stock sin confirmar</span> : <>
                    <span className="whitespace-nowrap tabular-nums"><span className="sr-only">Existencias: </span>{saldo} un.</span>
                    <EstadoStock estado={estadoVisualStock(saldo)} />
                  </>}
                </div>
                <div className="mt-auto flex items-end justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap gap-1">
                      <EtiquetaEstado tono={p.publicado ? "oliva" : "neutro"}>{p.archivado ? "Archivado" : p.publicado ? "Publicado" : "Oculto"}</EtiquetaEstado>
                      {p.destacado && <EtiquetaEstado tono="oliva">Destacado</EtiquetaEstado>}
                    </div>
                    {p.publicado && disponibilidad[p.id] === false && <p className="text-xs text-muted-foreground">Fuera del listado</p>}
                  </div>
                  {!p.archivado && <AccionesProducto producto={p} enlaceVisible={p.publicado || p.tieneImagen} alGuardar={siguiente => guardar(prev => ({ ...prev, [siguiente.id]: siguiente }))}
                    alNotificar={texto => notificar(prev => ({ texto, numero: (prev?.numero ?? 0) + 1 }))} />}
                </div>
              </div>
            </li>
          })}
        </ul>}
    </>}
  </>
}

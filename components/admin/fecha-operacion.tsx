"use client"

import { useId, useRef, useState } from "react"
import { CalendarDays, X } from "lucide-react"
import { DateLib, DayPicker } from "react-day-picker"
import { es } from "react-day-picker/locale/es"
import { Button } from "@/components/ui/button"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { fechaComercialIso } from "@/lib/presentacion/fecha-operacion"
import { formatearFechaOperacion } from "@/lib/presentacion/ventas"

const flecha = "grid size-10 cursor-pointer place-items-center rounded-lg hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-40"
const fechasCalendario = new DateLib({ locale: es })

function aFechaCalendario(iso: string) {
  const [anio, mes, dia] = iso.split("-").map(Number)
  // DayPicker lee estos campos civiles. No se interpreta el ISO como un instante UTC.
  return new Date(anio, mes - 1, dia, 12)
}

export function FechaOperacion({ etiqueta, valor, cambiar, error }: {
  etiqueta: string
  valor: string
  cambiar: (fecha: string) => void
  error?: string
}) {
  const [abierto, abrir] = useState(false)
  const idError = useId()
  const calendario = useRef<HTMLDivElement>(null)
  const seleccion = valor ? aFechaCalendario(valor) : undefined
  const hoy = aFechaCalendario(fechaComercialIso())

  function elegir(fecha: Date) {
    // La grilla ya interpreta este valor como fecha civil en su propio calendario.
    cambiar(fechasCalendario.format(fecha, "yyyy-MM-dd"))
    abrir(false)
  }

  return <div className="min-w-0">
    <Dialog open={abierto} onOpenChange={abrir}>
      <DialogTrigger asChild>
        <Button variant="outline" type="button" className="h-auto min-h-11 w-full justify-start gap-3 rounded-xl px-3 py-2"
          aria-label={`${etiqueta}, ${valor ? formatearFechaOperacion(valor) : "elegir fecha"}`}
          aria-invalid={Boolean(error)} aria-describedby={error ? idError : undefined}>
          <CalendarDays aria-hidden className="size-4 text-muted-foreground" />
          <span className="min-w-0 flex-1 whitespace-normal text-left">{etiqueta}</span>
          <span className="tabular-nums">{valor ? formatearFechaOperacion(valor) : "Elegir"}</span>
        </Button>
      </DialogTrigger>
      <DialogContent ref={calendario} showCloseButton={false}
        className="max-h-[calc(100dvh-1rem)] max-w-[min(22rem,calc(100%-0.75rem))] gap-2 overflow-y-auto rounded-2xl p-3 sm:max-w-[22rem] sm:p-4"
        onOpenAutoFocus={evento => {
          const diaSeleccionado = calendario.current?.querySelector<HTMLButtonElement>('[aria-selected="true"] button')
          if (diaSeleccionado) {
            evento.preventDefault()
            diaSeleccionado.focus()
          }
        }}>
        <div className="flex items-center justify-between gap-2 border-b border-border pb-1">
          <DialogTitle className="pl-2 font-serif text-xl font-normal">{etiqueta}</DialogTitle>
          <DialogDescription className="sr-only">Elegí un día del calendario.</DialogDescription>
          <DialogClose asChild><Button type="button" size="icon" variant="ghost" className="size-11" aria-label="Cerrar calendario"><X aria-hidden /></Button></DialogClose>
        </div>
        <DayPicker locale={es} lang="es-AR" mode="single" required
          selected={seleccion} defaultMonth={seleccion ?? hoy} today={hoy} onSelect={elegir} navLayout="around" fixedWeeks
          labels={{
            labelNav: () => "Navegación del calendario",
            labelNext: () => "Mes siguiente",
            labelPrevious: () => "Mes anterior",
            labelGrid: fecha => fechasCalendario.format(fecha, "LLLL 'de' yyyy"),
            labelWeekday: fecha => fechasCalendario.format(fecha, "cccc"),
            labelDayButton: (fecha, estado) => `${fechasCalendario.format(fecha, "PPPP")}${estado.today ? ", hoy" : ""}${estado.selected ? ", seleccionado" : ""}`,
          }}
          formatters={{
            formatCaption: fecha => fechasCalendario.format(fecha, "LLLL 'de' yyyy").replace(/^./u, letra => letra.toLocaleUpperCase("es-AR")),
          }}
          classNames={{
            month: "relative min-w-0",
            month_caption: "grid h-10 place-items-center px-10 text-center text-sm font-semibold",
            button_previous: `absolute top-0 left-0 ${flecha}`,
            button_next: `absolute top-0 right-0 ${flecha}`,
            chevron: "size-4 fill-current",
            month_grid: "mt-1 w-full table-fixed border-collapse text-center",
            weekday: "h-8 text-xs font-medium capitalize text-muted-foreground",
            day: "p-0 text-center",
            day_button: "mx-auto grid h-10 w-full cursor-pointer place-items-center rounded-lg text-sm tabular-nums hover:bg-accent focus-visible:relative focus-visible:z-10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:h-11",
            today: "[&>button]:font-semibold [&>button]:underline [&>button]:underline-offset-4",
            selected: "[&>button]:bg-brand [&>button]:font-semibold [&>button]:text-brand-foreground [&>button:hover]:bg-brand-hover",
          }} />
        <div className="flex justify-end border-t border-border pt-1">
          <Button type="button" variant="ghost" className="min-h-11" onClick={() => elegir(hoy)}>Elegir hoy</Button>
        </div>
      </DialogContent>
    </Dialog>
    {error && <p id={idError} className="mt-1 text-sm text-destructive">{error}</p>}
  </div>
}

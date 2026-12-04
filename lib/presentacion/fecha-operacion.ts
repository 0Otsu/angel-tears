const formatoIso = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "America/Argentina/Buenos_Aires", year: "numeric", month: "2-digit", day: "2-digit",
})

export function fechaComercialIso(ahora = new Date()) {
  return formatoIso.format(ahora)
}

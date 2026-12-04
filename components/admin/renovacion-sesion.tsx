"use client"

import { useEffect } from "react"
import { authClient } from "@/lib/infraestructura/auth-cliente"

const INTERVALO_ENTRE_SOLICITUDES_MS = 60_000

export function RenovacionSesion() {
  useEffect(() => {
    let proximoIntento = 0

    function registrarActividad(evento: Event) {
      if (!evento.isTrusted || document.visibilityState !== "visible") return
      const ahora = performance.now()
      if (ahora < proximoIntento) return
      proximoIntento = ahora + INTERVALO_ENTRE_SOLICITUDES_MS
      // Better Auth decide si corresponde renovar y entrega Set-Cookie en la misma respuesta.
      void authClient.$fetch("/get-session", { method: "POST", body: {} }).catch(() => undefined)
    }

    document.addEventListener("click", registrarActividad, true)
    document.addEventListener("keydown", registrarActividad, true)
    return () => {
      document.removeEventListener("click", registrarActividad, true)
      document.removeEventListener("keydown", registrarActividad, true)
    }
  }, [])

  return null
}

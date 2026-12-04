## Context

Ventas y Compras usan acciones separadas y el contrato de Inventario. Productos conserva la visibilidad y el editor. A nivel de lectura, ambos selectores ya consultan los productos internos por lote.

## Goals / Non-Goals

**Objetivos.** Permitir selección directa y seguimiento del total, conservar el borrador ante rechazo y mostrar una acción de reinicio al confirmar. Abrir la ficha pública de un publicado y la vista privada o editor de un oculto.

**Fuera de alcance.** Cambios de schema, transacciones financieras y política para operar con archivados. La versión publicada exige los mismos datos comerciales.

## Decisions

- En móvil el diálogo muestra selección, revisión y confirmación como pasos separados. Buscar y filtrar queda visible al recorrer el catálogo. El pie mantiene accesible la acción del paso. En escritorio se conservan los dos paneles con un solo formulario y el mismo estado. El selector limita las tarjetas renderizadas a 24 por página y reutiliza ImagenProducto. La imagen se proyecta al cliente autenticado como URL opcional del mismo lote, sin identificadores internos del proveedor.
- Ventas agrupa los toques de un producto en una cantidad. Compras conserva una acción explícita para agregar una línea con otro costo. Ambos usan estimación decimal existente y sus acciones originales.
- Fecha visible y editable en revisión. El registro habitual de Ventas usa comprador vacío. El contrato y el historial siguen admitiendo compradores. En Compras, proveedor y nota permanecen en Datos de la compra, y un costo incompleto se señala como pendiente hasta intentar registrar.
- Ante una respuesta incierta se conserva el envío y su clave. El formulario permite repetir el mismo contenido aunque se cierre y reabra el diálogo dentro de la misma página. Ante un rechazo definitivo el nuevo envío usa otra clave.
- El precio de venta se relee en servidor al confirmar. Si el total difiere del visto al enviar, el comprobante muestra ambos importes y solicita revisar el cobro. Una reconfirmación previa con cotización necesitaría aprobación del contrato.
- El alta desde Compras reutiliza el formulario con campos obligatorios, crea un saldo de cero y retorna a la operación conservada en memoria. El producto oculto queda persistido aunque se abandone la compra.
- La tarjeta abre la PDP en otra pestaña para conservar filtros y desplazamiento. Oculto con foto abre vista previa privada. Oculto sin foto abre el editor. El menú conserva las mutaciones y el archivado conserva la tarjeta de solo lectura.

## Risks / Trade-offs

El importe cobrado fuera del sistema puede diferir si el precio cambia entre consulta y envío. Un saldo proyectado refleja el saldo consultado, y el servidor decide con locks. El borrador de compra vive en la pantalla abierta. Una recarga o navegación lo descarta. El filtro de Archivados de Productos conserva la política vigente de los selectores internos.

## Migration Plan

El cambio de aplicación no requiere migración. Las operaciones creadas siguen siendo compatibles con el código anterior.

Para una publicación futura, registrar el SHA y el artefacto vigente antes de promover esta rama. Si se necesita volver atrás, restaurar ese artefacto desde el historial del despliegue. Si se revierte en Git, revertir el merge o los commits de implementación en orden inverso y validar el build de esa revisión antes de promoverla. Verificar acceso, lectura de Productos, historial de Compras y Ventas y saldos. Conservar la base y los registros comerciales; la reversión es de código.

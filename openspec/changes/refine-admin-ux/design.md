## Context

Ventas y Compras usan acciones separadas y el contrato de Inventario. Productos conserva la visibilidad y el editor. A nivel de lectura, ambos selectores ya consultan los productos internos por lote.

## Goals / Non-Goals

**Objetivos.** Permitir selección directa y seguimiento del total, conservar el borrador ante rechazo y mostrar una acción de reinicio al confirmar. Abrir la ficha pública de un publicado y la vista privada o editor de un oculto.

**Fuera de alcance.** Cambios de schema, transacciones financieras y política para operar con archivados. La versión publicada exige los mismos datos comerciales.

## Decisions

- En móvil el diálogo muestra selección, revisión y confirmación como pasos separados. Buscar y filtrar queda visible al recorrer el catálogo. El pie mantiene accesible la acción del paso. En escritorio se conservan los dos paneles con un solo formulario y el mismo estado. El selector limita las tarjetas renderizadas a 24 por página y reutiliza ImagenProducto. La imagen se proyecta al cliente autenticado como URL opcional del mismo lote, sin identificadores internos del proveedor.
- Ventas agrupa los toques de un producto en una cantidad. La revisión muestra miniatura cuando hay imagen, precio unitario y subtotal. Compras agrupa visualmente por producto y presenta el saldo actual y el proyectado una sola vez. «Agregar unidades con otro costo» está en las opciones del producto. Cada línea conserva cantidad, costo y subtotal independientes y su posición original de registro. Ambos módulos usan la estimación decimal y sus acciones originales.
- Fecha visible y editable en revisión. Se adopta React DayPicker 10.0.2 para la grilla, localización y navegación por teclado. Se tomó como referencia la composición de calendario y capa emergente de [shadcn/ui](https://ui.shadcn.com/docs/components/radix/date-picker). Se reutiliza `Dialog` de Radix con foco acotado para que el calendario entre a 320 px y quede fuera del área desplazable del formulario. DayPicker incorpora `date-fns` y `@date-fns/tz` como dependencias transitivas. [Calendarios accesibles de DayPicker](https://daypicker.dev/guides/accessibility).
- La fecha inicial y el marcador de hoy usan `America/Argentina/Buenos_Aires`. Se muestra `DD/MM/AAAA` y se envía `YYYY-MM-DD`. La validación vigente exige una fecha que exista en el calendario, sin limitar fechas antiguas o futuras. Se conserva el comportamiento y cualquier límite nuevo requeriría una decisión de producto.
- El registro habitual de Ventas usa comprador vacío. El contrato y el historial siguen admitiendo compradores. En Compras, proveedor y observaciones quedan en una sección plegable y un costo incompleto se señala como pendiente hasta intentar registrar.
- Ante una respuesta incierta se conserva el envío y su clave. El formulario permite repetir el mismo contenido aunque se cierre y reabra el diálogo dentro de la misma página. Ante un rechazo definitivo el nuevo envío usa otra clave.
- La revisión de Ventas envía los precios unitarios mostrados. El servidor vuelve a leer y bloquear los productos en la transacción. Si cambia algún precio unitario, devuelve los importes anteriores y actuales sin registrar ni descontar stock, incluso cuando el total coincide. La interfaz conserva el borrador y exige confirmar con los precios actualizados. Un reintento de una venta ya confirmada devuelve su resultado original.
- «Crear producto nuevo» permanece junto a la búsqueda, incluso sin coincidencias. El alta desde Compras reutiliza el guardado y los campos obligatorios del formulario con una presentación propia. Al cancelar o volver del alta se conservan el filtro, la selección y las líneas de la compra. El producto se crea oculto y con saldo cero. La compra registrada suma el stock y el producto queda guardado si se abandona la operación.
- La [auditoría de sesiones](../../../docs/features/AUDITORIA_SESIONES_ADMIN.md) documenta Better Auth, evidencia local y alternativas pendientes de aprobación. El cambio de interfaz conserva la política actual.
- La tarjeta abre la PDP en otra pestaña para conservar filtros y desplazamiento. Oculto con foto abre vista previa privada. Oculto sin foto abre el editor. El menú conserva las mutaciones y el archivado conserva la tarjeta de solo lectura.

## Risks / Trade-offs

El importe cobrado fuera del sistema puede diferir si el precio cambia entre consulta y envío. Un saldo proyectado refleja el saldo consultado, y el servidor decide con locks. El borrador de compra vive en la pantalla abierta. Una recarga o navegación lo descarta. El filtro de Archivados de Productos conserva la política vigente de los selectores internos.

## Migration Plan

El cambio de aplicación no requiere migración. Las operaciones creadas siguen siendo compatibles con el código anterior.

Para una publicación futura, registrar el SHA y el artefacto vigente antes de promover esta rama. Si se necesita volver atrás, restaurar ese artefacto desde el historial del despliegue. Si se revierte en Git, revertir el merge o los commits de implementación en orden inverso y validar el build de esa revisión antes de promoverla. Verificar acceso, lectura de Productos, historial de Compras y Ventas y saldos. Conservar la base y los registros comerciales; la reversión es de código.

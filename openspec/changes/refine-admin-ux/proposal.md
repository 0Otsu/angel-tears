## Why

Reducir la interacción necesaria para operar desde un teléfono mientras la administradora atiende. El registro actual repite selectores por línea y Productos prioriza una presentación tabular. El responsable autorizó el rediseño a partir de la auditoría de main en 2f78b47.

## What Changes

- Selección visual, cantidades rápidas, revisión, confirmación y reinicio en Ventas y Compras.
- Alta desde Compras con el formulario existente, datos requeridos y saldo inicial cero.
- Grilla de Productos con enlace de ficha y acciones existentes en controles independientes.
- Validación con PostgreSQL aislado y datos ficticios.

## Capabilities

### New Capabilities

- `experiencia-admin`: interacción administrativa de registro y listado. Los módulos existentes conservan sus reglas de negocio.

### Modified Capabilities

## Impact

Afecta los componentes de administración y la proyección de lectura por lote de Productos. No requiere migración. Sigue vigente la separación de dominios del [blueprint](../../../docs/BLUEPRINT_IMPLEMENTACION_MVP.md) y las [reglas de dominio](../../../docs/REGLAS_DOMINIO.md).

Mantenimiento comercial autorizado por el responsable del producto en esta tarea. Trazabilidad exacta de RF/CU pendiente de cotejar con SRS/RUP validados. Los prototipos pueden usar este flujo y fixtures. Los ADR existentes siguen aplicando. No forman parte de esta entrega recepción con datos parciales, variantes, cambios de Finanzas o cambios en archivo, pagos y publicación.

## ADDED Requirements

### Requirement: Selección visual y registro de operaciones

Ventas y Compras SHALL ofrecer búsqueda, selección directa y cantidades de los productos admitidos por sus reglas actuales, con total visible al registrar. Los flujos SHALL conservar la validación y el registro transaccional en servidor.

#### Scenario: Confirmación y nueva operación

- **WHEN** la administradora confirma una operación válida
- **THEN** se presenta el resultado confirmado y puede iniciar otra desde el mismo diálogo

#### Scenario: Error de disponibilidad o resultado incierto

- **WHEN** falla la validación de stock o no se conoce el resultado de la solicitud
- **THEN** se conserva la selección y se muestra una acción de corrección o reintento según la respuesta del servidor

### Requirement: Ingreso con costos separados y alta de producto

Compras SHALL mantener costos por línea y permitir crear un producto con los datos comerciales vigentes y stock inicial cero desde la operación abierta.

#### Scenario: Dos costos para el mismo producto

- **WHEN** el mismo producto se recibe en dos líneas con costos distintos
- **THEN** se conserva cada costo y el saldo suma la cantidad de ambas líneas al confirmar

#### Scenario: Alta durante una compra

- **WHEN** la administradora confirma el alta de un producto nuevo desde el registro
- **THEN** el producto queda oculto con saldo cero y se agrega a la selección conservando las otras líneas

### Requirement: Tarjetas y acciones de Productos

Productos SHALL mostrar tarjetas con los filtros actuales y conservar la autorización y las acciones contextuales existentes.

#### Scenario: Abrir un producto publicado

- **WHEN** se activa el enlace de un producto publicado
- **THEN** se abre la PDP del producto y el listado permanece disponible con sus filtros

#### Scenario: Producto oculto o archivado

- **WHEN** se consulta un producto oculto o archivado en el panel
- **THEN** un oculto ofrece su vista privada o editor y un archivado permanece en el filtro de lectura sin enlace público ni acciones

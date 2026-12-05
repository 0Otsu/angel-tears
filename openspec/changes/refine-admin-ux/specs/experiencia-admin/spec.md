## ADDED Requirements

### Requirement: Selección visual y registro de operaciones

Ventas y Compras SHALL ofrecer búsqueda, selección directa y cantidades de los productos admitidos por sus reglas actuales, con total visible al registrar. Los flujos SHALL conservar la validación y el registro transaccional en servidor.

#### Scenario: Selección y revisión en móvil

- **WHEN** la administradora selecciona productos en un teléfono y elige Continuar
- **THEN** se muestra solo la revisión con cantidades, subtotales, fecha y acción de registro
- **AND** al volver se conserva la selección y al regresar se conservan las cantidades, la fecha y los costos ingresados

#### Scenario: Registro habitual de una venta

- **WHEN** se registra una venta desde el nuevo flujo
- **THEN** el comprador queda vacío y las ventas históricas conservan sus datos

#### Scenario: Fecha comercial localizada

- **WHEN** la administradora inicia una venta o compra y abre el calendario en revisión
- **THEN** la fecha inicial corresponde al día comercial argentino y el calendario presenta días, meses y controles en español
- **AND** puede elegir y guardar otra fecha admitida y el foco vuelve al control de fecha

#### Scenario: Confirmación y nueva operación

- **WHEN** la administradora confirma una operación válida
- **THEN** se presenta el resultado confirmado y puede iniciar otra desde el mismo diálogo

#### Scenario: Cambio del precio revisado en una venta

- **WHEN** un precio unitario vigente difiere del mostrado en la revisión
- **THEN** la venta no se confirma y no genera movimientos de stock ni importes registrados
- **AND** se conservan los productos y cantidades, se muestra la diferencia y se exige una nueva confirmación con los precios vigentes

#### Scenario: Error de disponibilidad o resultado incierto

- **WHEN** falla la validación de stock o no se conoce el resultado de la solicitud
- **THEN** se conserva la selección y se muestra una acción de corrección o reintento según la respuesta del servidor

### Requirement: Ingreso con costos separados y alta de producto

Compras SHALL mantener costos por línea y permitir crear un producto con los datos comerciales vigentes y stock inicial cero desde la operación abierta.

#### Scenario: Dos costos para el mismo producto

- **WHEN** el mismo producto se recibe en dos líneas con costos distintos
- **THEN** se conserva cada costo y el saldo suma la cantidad de ambas líneas al confirmar
- **AND** la revisión agrupa las líneas bajo el producto y la opción para agregar otro costo se muestra en el menú de ese producto

#### Scenario: Costo aún sin completar

- **WHEN** la administradora selecciona un producto y abre la revisión
- **THEN** puede completar el costo sin que se indique un error antes del intento de registro

#### Scenario: Alta durante una compra

- **WHEN** la administradora confirma el alta de un producto nuevo desde el registro
- **THEN** el producto queda oculto con saldo cero y se agrega a la selección conservando las otras líneas

#### Scenario: Crear producto a partir de una búsqueda vacía

- **WHEN** la búsqueda de productos no tiene coincidencias
- **THEN** «Crear producto nuevo» permanece disponible junto al buscador
- **AND** al cancelar el alta se conservan la búsqueda y el borrador de compra

### Requirement: Tarjetas y acciones de Productos

Productos SHALL mostrar tarjetas con los filtros actuales y conservar la autorización y las acciones contextuales existentes.

#### Scenario: Abrir un producto publicado

- **WHEN** se activa el enlace de un producto publicado
- **THEN** se abre la PDP del producto y el listado permanece disponible con sus filtros

#### Scenario: Producto oculto o archivado

- **WHEN** se consulta un producto oculto o archivado en el panel
- **THEN** un oculto ofrece su vista privada o editor y un archivado permanece en el filtro de lectura sin enlace público ni acciones

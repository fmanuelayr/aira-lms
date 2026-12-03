/// <reference path="../pb_data/types.d.ts" />

// AIRA · Etapa 3 — Trazabilidad e idempotencia de eventos.
//
// Colección `aira_event_log`: registra cada evento de cumplimiento recibido
// (desde el Ecommerce, un hook o infraestructura futura) y su resultado.
// Sirve a dos propósitos:
//   1. Idempotencia: el índice único sobre `event_id` impide que un mismo
//      evento se procese dos veces. Antes de procesar se comprueba si el
//      `event_id` ya fue registrado con resultado `processed`.
//   2. Trazabilidad: conserva el identificador del evento, pedido y pago
//      asociados, estado anterior y nuevo, motivo, resultado y fecha.
//
// Reglas: solo ADMIN puede leer; la creación es exclusiva del superusuario
// (servidor), nunca del frontend. No almacena credenciales ni datos de
// tarjetas — solo identificadores y estados.
//
// No modifica ni elimina colecciones existentes.
migrate(
  (app) => {
    const users = app.findCollectionByNameOrId("users");
    const courses = app.findCollectionByNameOrId("aira_courses");
    const orders = app.findCollectionByNameOrId("aira_orders");
    const payments = app.findCollectionByNameOrId("aira_payments");

    const eventLog = new Collection({
      type: "base",
      name: "aira_event_log",
      listRule: "@request.auth.role = 'admin'",
      viewRule: "@request.auth.role = 'admin'",
      createRule: null, // solo superusuario (servidor)
      updateRule: null,
      deleteRule: "@request.auth.role = 'admin'",
      fields: [
        { name: "event_id", type: "text", required: true, max: 200 },
        { name: "event_type", type: "text", required: true, max: 100 },
        { name: "ecommerce_order_id", type: "text", max: 200 },
        { name: "ecommerce_payment_id", type: "text", max: 200 },
        {
          name: "student",
          type: "relation",
          maxSelect: 1,
          collectionId: users.id,
        },
        {
          name: "course",
          type: "relation",
          maxSelect: 1,
          collectionId: courses.id,
        },
        {
          name: "order",
          type: "relation",
          maxSelect: 1,
          collectionId: orders.id,
        },
        {
          name: "payment",
          type: "relation",
          maxSelect: 1,
          collectionId: payments.id,
        },
        { name: "previous_state", type: "json", maxSize: 2000000 },
        { name: "new_state", type: "json", maxSize: 2000000 },
        { name: "reason", type: "text", max: 1000 },
        {
          name: "result",
          type: "select",
          required: true,
          maxSelect: 1,
          values: [
            "processed",
            "skipped_duplicate",
            "skipped_no_course",
            "skipped_no_student",
            "ignored",
            "error",
          ],
        },
        { name: "processed_at", type: "date" },
        { name: "created", type: "autodate", onCreate: true, onUpdate: false },
        { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
      ],
      indexes: [
        "CREATE UNIQUE INDEX idx_aira_event_log_event_id ON aira_event_log (event_id) WHERE event_id != ''",
        "CREATE INDEX idx_aira_event_log_student ON aira_event_log (student)",
        "CREATE INDEX idx_aira_event_log_ecommerce_order_id ON aira_event_log (ecommerce_order_id)",
      ],
    });
    app.save(eventLog);
  },
  (app) => {
    try {
      app.delete(app.findCollectionByNameOrId("aira_event_log"));
    } catch (_) {}
  },
);

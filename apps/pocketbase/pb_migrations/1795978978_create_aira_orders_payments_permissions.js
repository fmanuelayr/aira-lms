/// <reference path="../pb_data/types.d.ts" />

// AIRA · Etapa 2 — Pedidos, pagos y permisos de acceso.
//
// Tres colecciones nuevas con estados independientes:
//   - aira_orders            (pedido: pending/confirmed/cancelled/refunded)
//   - aira_payments          (pago:   pending/paid/failed/refunded)
//   - aira_access_permissions (permiso: granted/revoked)
//
// El flujo de cumplimiento (compra confirmada → matrícula activa → permiso
// concedido) lo orquesta la ruta /api/aira/fulfill-order, que solo un ADMIN
// puede invocar. Las reglas de creación de pedidos, pagos y permisos son
// exclusivas de ADMIN, de modo que un alumno no puede registrarse un pedido
// ni otorgarse acceso a sí mismo. Los índices únicos impiden duplicados.
//
// No modifica ni elimina colecciones, usuarios ni datos existentes.
migrate(
  (app) => {
    const users = app.findCollectionByNameOrId("users");
    const courses = app.findCollectionByNameOrId("aira_courses");

    // aira_orders — pedido vinculado a una compra del Ecommerce.
    const orders = new Collection({
      type: "base",
      name: "aira_orders",
      listRule:
        "@request.auth.id != '' && (student = @request.auth.id || @request.auth.role = 'admin')",
      viewRule:
        "@request.auth.id != '' && (student = @request.auth.id || @request.auth.role = 'admin')",
      createRule: "@request.auth.role = 'admin'",
      updateRule: "@request.auth.role = 'admin'",
      deleteRule: "@request.auth.role = 'admin'",
      fields: [
        {
          name: "student",
          type: "relation",
          required: true,
          maxSelect: 1,
          collectionId: users.id,
          cascadeDelete: true,
        },
        {
          name: "course",
          type: "relation",
          required: true,
          maxSelect: 1,
          collectionId: courses.id,
          cascadeDelete: true,
        },
        { name: "ecommerce_order_id", type: "text", max: 200 },
        { name: "amount", type: "number", min: 0 },
        { name: "currency", type: "text", max: 10 },
        {
          name: "status",
          type: "select",
          required: true,
          maxSelect: 1,
          values: ["pending", "confirmed", "cancelled", "refunded"],
        },
        { name: "created", type: "autodate", onCreate: true, onUpdate: false },
        { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
      ],
      indexes: [
        "CREATE UNIQUE INDEX idx_aira_orders_ecommerce_order_id ON aira_orders (ecommerce_order_id) WHERE ecommerce_order_id != ''",
        "CREATE INDEX idx_aira_orders_student ON aira_orders (student)",
      ],
    });
    app.save(orders);

    // aira_payments — estado del pago, separado del pedido.
    const payments = new Collection({
      type: "base",
      name: "aira_payments",
      listRule:
        "@request.auth.id != '' && (student = @request.auth.id || @request.auth.role = 'admin')",
      viewRule:
        "@request.auth.id != '' && (student = @request.auth.id || @request.auth.role = 'admin')",
      createRule: "@request.auth.role = 'admin'",
      updateRule: "@request.auth.role = 'admin'",
      deleteRule: "@request.auth.role = 'admin'",
      fields: [
        {
          name: "order",
          type: "relation",
          required: true,
          maxSelect: 1,
          collectionId: orders.id,
        },
        {
          name: "student",
          type: "relation",
          required: true,
          maxSelect: 1,
          collectionId: users.id,
          cascadeDelete: true,
        },
        {
          name: "course",
          type: "relation",
          required: true,
          maxSelect: 1,
          collectionId: courses.id,
          cascadeDelete: true,
        },
        { name: "ecommerce_payment_id", type: "text", max: 200 },
        { name: "amount", type: "number", min: 0 },
        { name: "currency", type: "text", max: 10 },
        {
          name: "status",
          type: "select",
          required: true,
          maxSelect: 1,
          values: ["pending", "paid", "failed", "refunded"],
        },
        { name: "created", type: "autodate", onCreate: true, onUpdate: false },
        { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
      ],
      indexes: [
        "CREATE UNIQUE INDEX idx_aira_payments_ecommerce_payment_id ON aira_payments (ecommerce_payment_id) WHERE ecommerce_payment_id != ''",
        "CREATE INDEX idx_aira_payments_order ON aira_payments (order)",
      ],
    });
    app.save(payments);

    // aira_access_permissions — permiso de acceso a un curso, separado de la
    // matrícula. Solo ADMIN puede crearlo/revocarlo: un alumno no puede
    // otorgarse acceso a sí mismo. Único por (student, course).
    const permissions = new Collection({
      type: "base",
      name: "aira_access_permissions",
      listRule:
        "@request.auth.id != '' && (student = @request.auth.id || @request.auth.role = 'admin')",
      viewRule:
        "@request.auth.id != '' && (student = @request.auth.id || @request.auth.role = 'admin')",
      createRule: "@request.auth.role = 'admin'",
      updateRule: "@request.auth.role = 'admin'",
      deleteRule: "@request.auth.role = 'admin'",
      fields: [
        {
          name: "student",
          type: "relation",
          required: true,
          maxSelect: 1,
          collectionId: users.id,
          cascadeDelete: true,
        },
        {
          name: "course",
          type: "relation",
          required: true,
          maxSelect: 1,
          collectionId: courses.id,
          cascadeDelete: true,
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
        {
          name: "status",
          type: "select",
          required: true,
          maxSelect: 1,
          values: ["granted", "revoked"],
        },
        {
          name: "source",
          type: "select",
          maxSelect: 1,
          values: ["purchase", "manual", "enrollment"],
        },
        { name: "created", type: "autodate", onCreate: true, onUpdate: false },
        { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
      ],
      indexes: [
        "CREATE UNIQUE INDEX idx_aira_access_permissions_student_course ON aira_access_permissions (student, course)",
        "CREATE INDEX idx_aira_access_permissions_student ON aira_access_permissions (student)",
      ],
    });
    app.save(permissions);
  },
  (app) => {
    // Orden inverso de dependencias: permisos → pagos → pedidos.
    try {
      app.delete(app.findCollectionByNameOrId("aira_access_permissions"));
    } catch (_) {}
    try {
      app.delete(app.findCollectionByNameOrId("aira_payments"));
    } catch (_) {}
    try {
      app.delete(app.findCollectionByNameOrId("aira_orders"));
    } catch (_) {}
  },
);

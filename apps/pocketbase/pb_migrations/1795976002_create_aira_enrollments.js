/// <reference path="../pb_data/types.d.ts" />

// AIRA · Etapa 1 — Inscripciones.
// Relación alumno ↔ curso (única por par). El alumno gestiona la suya; el
// ADMIN gestiona todo. Base para después añadir progreso, evaluaciones y
// certificados.
migrate(
  (app) => {
    const users = app.findCollectionByNameOrId("users");
    const courses = app.findCollectionByNameOrId("aira_courses");

    const enrollments = new Collection({
      type: "base",
      name: "aira_enrollments",
      listRule:
        "@request.auth.id != '' && (student = @request.auth.id || @request.auth.role = 'admin')",
      viewRule:
        "@request.auth.id != '' && (student = @request.auth.id || @request.auth.role = 'admin')",
      createRule:
        "@request.auth.id != '' && (student = @request.auth.id || @request.auth.role = 'admin')",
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
          name: "status",
          type: "select",
          required: true,
          maxSelect: 1,
          values: ["active", "completed", "cancelled"],
        },
        { name: "enrolled_at", type: "date" },
        { name: "created", type: "autodate", onCreate: true, onUpdate: false },
        { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
      ],
      indexes: [
        "CREATE UNIQUE INDEX idx_aira_enrollments_student_course ON aira_enrollments (student, course)",
        "CREATE INDEX idx_aira_enrollments_student ON aira_enrollments (student)",
      ],
    });
    app.save(enrollments);
  },
  (app) => {
    try {
      app.delete(app.findCollectionByNameOrId("aira_enrollments"));
    } catch (_) {}
  },
);

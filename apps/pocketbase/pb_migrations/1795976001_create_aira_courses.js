/// <reference path="../pb_data/types.d.ts" />

// AIRA · Etapa 1 — Cursos LMS.
// Catálogo público de cursos publicados; ADMIN crea y el docente edita los
// suyos (vía teacher.user). Incluye price/currency como base para futuras
// compras y pagos.
migrate(
  (app) => {
    const categories = app.findCollectionByNameOrId("aira_categories");
    const teachers = app.findCollectionByNameOrId("aira_teachers");

    const courses = new Collection({
      type: "base",
      name: "aira_courses",
      listRule:
        "status = 'published' || @request.auth.role = 'admin' || teacher.user = @request.auth.id",
      viewRule:
        "status = 'published' || @request.auth.role = 'admin' || teacher.user = @request.auth.id",
      createRule: "@request.auth.role = 'admin'",
      updateRule:
        "@request.auth.role = 'admin' || teacher.user = @request.auth.id",
      deleteRule: "@request.auth.role = 'admin'",
      fields: [
        { name: "title", type: "text", required: true, max: 200 },
        { name: "slug", type: "text", required: true, max: 200 },
        { name: "summary", type: "text", max: 1000 },
        { name: "description", type: "text", max: 15000 },
        {
          name: "category",
          type: "relation",
          maxSelect: 1,
          collectionId: categories.id,
        },
        {
          name: "teacher",
          type: "relation",
          maxSelect: 1,
          collectionId: teachers.id,
        },
        {
          name: "cover",
          type: "file",
          maxSelect: 1,
          maxSize: 5242880,
          mimeTypes: ["image/jpeg", "image/png", "image/webp"],
        },
        { name: "price", type: "number", min: 0 },
        { name: "currency", type: "text", max: 10 },
        {
          name: "status",
          type: "select",
          required: true,
          maxSelect: 1,
          values: ["draft", "published", "archived"],
        },
        { name: "order", type: "number", onlyInt: true },
        { name: "created", type: "autodate", onCreate: true, onUpdate: false },
        { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
      ],
      indexes: [
        "CREATE UNIQUE INDEX idx_aira_courses_slug ON aira_courses (slug)",
        "CREATE INDEX idx_aira_courses_status ON aira_courses (status)",
      ],
    });
    app.save(courses);
  },
  (app) => {
    try {
      app.delete(app.findCollectionByNameOrId("aira_courses"));
    } catch (_) {}
  },
);

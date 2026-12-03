/// <reference path="../pb_data/types.d.ts" />

// AIRA · Etapa 1 — Estructura de contenido: módulos, lecciones y recursos.
// El contenido es visible para ADMIN o para alumnos inscritos al curso
// (comprobación vía @collection.aira_enrollments). La escritura es de ADMIN
// en esta etapa. Las lecciones y recursos guardan el curso desnormalizado
// para consultas y reglas eficientes.
migrate(
  (app) => {
    const courses = app.findCollectionByNameOrId("aira_courses");

    // aira_modules — módulos de un curso.
    const modules = new Collection({
      type: "base",
      name: "aira_modules",
      listRule:
        "@request.auth.role = 'admin' || (@request.auth.id != '' && @collection.aira_enrollments:e.course ?= course && @collection.aira_enrollments:e.student ?= @request.auth.id)",
      viewRule:
        "@request.auth.role = 'admin' || (@request.auth.id != '' && @collection.aira_enrollments:e.course ?= course && @collection.aira_enrollments:e.student ?= @request.auth.id)",
      createRule: "@request.auth.role = 'admin'",
      updateRule: "@request.auth.role = 'admin'",
      deleteRule: "@request.auth.role = 'admin'",
      fields: [
        { name: "title", type: "text", required: true, max: 200 },
        { name: "description", type: "text", max: 5000 },
        {
          name: "course",
          type: "relation",
          required: true,
          maxSelect: 1,
          collectionId: courses.id,
          cascadeDelete: true,
        },
        { name: "order", type: "number", onlyInt: true },
        { name: "created", type: "autodate", onCreate: true, onUpdate: false },
        { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
      ],
      indexes: [
        "CREATE INDEX idx_aira_modules_course ON aira_modules (course)",
      ],
    });
    app.save(modules);

    // aira_lessons — lecciones dentro de un módulo.
    const lessons = new Collection({
      type: "base",
      name: "aira_lessons",
      listRule:
        "@request.auth.role = 'admin' || (@request.auth.id != '' && @collection.aira_enrollments:e.course ?= course && @collection.aira_enrollments:e.student ?= @request.auth.id)",
      viewRule:
        "@request.auth.role = 'admin' || (@request.auth.id != '' && @collection.aira_enrollments:e.course ?= course && @collection.aira_enrollments:e.student ?= @request.auth.id)",
      createRule: "@request.auth.role = 'admin'",
      updateRule: "@request.auth.role = 'admin'",
      deleteRule: "@request.auth.role = 'admin'",
      fields: [
        { name: "title", type: "text", required: true, max: 200 },
        { name: "body", type: "text", max: 50000 },
        {
          name: "module",
          type: "relation",
          required: true,
          maxSelect: 1,
          collectionId: modules.id,
          cascadeDelete: true,
        },
        {
          name: "course",
          type: "relation",
          required: true,
          maxSelect: 1,
          collectionId: courses.id,
        },
        { name: "order", type: "number", onlyInt: true },
        { name: "published", type: "bool" },
        { name: "created", type: "autodate", onCreate: true, onUpdate: false },
        { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
      ],
      indexes: [
        "CREATE INDEX idx_aira_lessons_module ON aira_lessons (module)",
        "CREATE INDEX idx_aira_lessons_course ON aira_lessons (course)",
      ],
    });
    app.save(lessons);

    // aira_resources — recursos y archivos adjuntos (protegidos).
    const resources = new Collection({
      type: "base",
      name: "aira_resources",
      listRule:
        "@request.auth.role = 'admin' || (@request.auth.id != '' && @collection.aira_enrollments:e.course ?= course && @collection.aira_enrollments:e.student ?= @request.auth.id)",
      viewRule:
        "@request.auth.role = 'admin' || (@request.auth.id != '' && @collection.aira_enrollments:e.course ?= course && @collection.aira_enrollments:e.student ?= @request.auth.id)",
      createRule: "@request.auth.role = 'admin'",
      updateRule: "@request.auth.role = 'admin'",
      deleteRule: "@request.auth.role = 'admin'",
      fields: [
        { name: "title", type: "text", required: true, max: 200 },
        { name: "description", type: "text", max: 2000 },
        {
          name: "file",
          type: "file",
          maxSelect: 1,
          maxSize: 104857600,
          protected: true,
        },
        {
          name: "resource_type",
          type: "select",
          maxSelect: 1,
          values: ["pdf", "video", "audio", "document", "image", "other"],
        },
        {
          name: "lesson",
          type: "relation",
          maxSelect: 1,
          collectionId: lessons.id,
        },
        {
          name: "module",
          type: "relation",
          maxSelect: 1,
          collectionId: modules.id,
        },
        {
          name: "course",
          type: "relation",
          required: true,
          maxSelect: 1,
          collectionId: courses.id,
        },
        { name: "created", type: "autodate", onCreate: true, onUpdate: false },
        { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
      ],
      indexes: [
        "CREATE INDEX idx_aira_resources_course ON aira_resources (course)",
        "CREATE INDEX idx_aira_resources_lesson ON aira_resources (lesson)",
      ],
    });
    app.save(resources);
  },
  (app) => {
    try {
      app.delete(app.findCollectionByNameOrId("aira_resources"));
    } catch (_) {}
    try {
      app.delete(app.findCollectionByNameOrId("aira_lessons"));
    } catch (_) {}
    try {
      app.delete(app.findCollectionByNameOrId("aira_modules"));
    } catch (_) {}
  },
);

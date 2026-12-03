/// <reference path="../pb_data/types.d.ts" />

migrate(
  (app) => {
    // Cursos: contenedores de lecciones. Solo ADMIN puede gestionarlos.
    const courses = new Collection({
      type: "base",
      name: "courses",
      listRule: "@request.auth.role = 'admin'",
      viewRule: "@request.auth.role = 'admin'",
      createRule: "@request.auth.role = 'admin'",
      updateRule: "@request.auth.role = 'admin'",
      deleteRule: "@request.auth.role = 'admin'",
      fields: [
        { name: "title", type: "text", required: true, max: 200 },
        { name: "summary", type: "text", max: 1000 },
        { name: "published", type: "bool" },
        {
          name: "cover",
          type: "file",
          maxSelect: 1,
          maxSize: 5242880,
          mimeTypes: ["image/jpeg", "image/png", "image/webp"],
        },
        { name: "created", type: "autodate", onCreate: true, onUpdate: false },
        { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
      ],
    });
    app.save(courses);

    // Lecciones: materiales de un curso (texto, video y PDF). Solo ADMIN.
    const lessons = new Collection({
      type: "base",
      name: "lessons",
      listRule: "@request.auth.role = 'admin'",
      viewRule: "@request.auth.role = 'admin'",
      createRule: "@request.auth.role = 'admin'",
      updateRule: "@request.auth.role = 'admin'",
      deleteRule: "@request.auth.role = 'admin'",
      fields: [
        { name: "title", type: "text", required: true, max: 200 },
        { name: "body", type: "text", max: 15000 },
        { name: "video_url", type: "url" },
        {
          name: "file",
          type: "file",
          maxSelect: 1,
          maxSize: 52428800,
          mimeTypes: ["application/pdf"],
          protected: true,
        },
        { name: "order", type: "number", onlyInt: true },
        { name: "published", type: "bool" },
        {
          name: "course",
          type: "relation",
          required: true,
          maxSelect: 1,
          collectionId: courses.id,
          cascadeDelete: true,
        },
        { name: "created", type: "autodate", onCreate: true, onUpdate: false },
        { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
      ],
    });
    app.save(lessons);
  },
  (app) => {
    try {
      app.delete(app.findCollectionByNameOrId("lessons"));
    } catch (_) {}
    try {
      app.delete(app.findCollectionByNameOrId("courses"));
    } catch (_) {}
  },
);

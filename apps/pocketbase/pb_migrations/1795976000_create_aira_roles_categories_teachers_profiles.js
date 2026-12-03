/// <reference path="../pb_data/types.d.ts" />

// AIRA · Etapa 1 — Infraestructura LMS inicial.
// Colecciones de referencia y actores: roles/permisos, categorías, docentes
// y perfiles extendidos de usuario. No toca colecciones ni usuarios existentes.
migrate(
  (app) => {
    const users = app.findCollectionByNameOrId("users");

    // aira_roles — definiciones de roles y permisos (tabla de referencia, ADMIN).
    const roles = new Collection({
      type: "base",
      name: "aira_roles",
      listRule: "@request.auth.role = 'admin'",
      viewRule: "@request.auth.role = 'admin'",
      createRule: "@request.auth.role = 'admin'",
      updateRule: "@request.auth.role = 'admin'",
      deleteRule: "@request.auth.role = 'admin'",
      fields: [
        { name: "name", type: "text", required: true, max: 100 },
        { name: "key", type: "text", required: true, max: 50 },
        { name: "description", type: "text", max: 1000 },
        { name: "permissions", type: "json", maxSize: 2000000 },
        { name: "created", type: "autodate", onCreate: true, onUpdate: false },
        { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
      ],
      indexes: [
        "CREATE UNIQUE INDEX idx_aira_roles_key ON aira_roles (key) WHERE key != ''",
      ],
    });
    app.save(roles);

    // aira_categories — categorías de cursos (catálogo público, ADMIN gestiona).
    const categories = new Collection({
      type: "base",
      name: "aira_categories",
      listRule: "",
      viewRule: "",
      createRule: "@request.auth.role = 'admin'",
      updateRule: "@request.auth.role = 'admin'",
      deleteRule: "@request.auth.role = 'admin'",
      fields: [
        { name: "name", type: "text", required: true, max: 200 },
        { name: "slug", type: "text", required: true, max: 200 },
        { name: "description", type: "text", max: 1000 },
        { name: "order", type: "number", onlyInt: true },
        { name: "created", type: "autodate", onCreate: true, onUpdate: false },
        { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
      ],
      indexes: [
        "CREATE UNIQUE INDEX idx_aira_categories_slug ON aira_categories (slug)",
      ],
    });
    app.save(categories);

    // aira_teachers — docentes vinculados a users (1:1). Lectura pública,
    // edición propia o ADMIN.
    const teachers = new Collection({
      type: "base",
      name: "aira_teachers",
      listRule: "",
      viewRule: "",
      createRule: "@request.auth.role = 'admin'",
      updateRule: "@request.auth.role = 'admin' || user = @request.auth.id",
      deleteRule: "@request.auth.role = 'admin'",
      fields: [
        {
          name: "user",
          type: "relation",
          required: true,
          maxSelect: 1,
          collectionId: users.id,
          cascadeDelete: true,
        },
        { name: "title", type: "text", max: 100 },
        { name: "bio", type: "text", max: 5000 },
        { name: "specialty", type: "text", max: 200 },
        { name: "created", type: "autodate", onCreate: true, onUpdate: false },
        { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
      ],
      indexes: [
        "CREATE UNIQUE INDEX idx_aira_teachers_user ON aira_teachers (user)",
      ],
    });
    app.save(teachers);

    // aira_profiles — perfiles extendidos de usuario (1:1). Solo el dueño o ADMIN.
    const profiles = new Collection({
      type: "base",
      name: "aira_profiles",
      listRule:
        "@request.auth.id != '' && (user = @request.auth.id || @request.auth.role = 'admin')",
      viewRule:
        "@request.auth.id != '' && (user = @request.auth.id || @request.auth.role = 'admin')",
      createRule: "@request.auth.id != '' && user = @request.auth.id",
      updateRule:
        "@request.auth.id != '' && (user = @request.auth.id || @request.auth.role = 'admin')",
      deleteRule: "@request.auth.role = 'admin'",
      fields: [
        {
          name: "user",
          type: "relation",
          required: true,
          maxSelect: 1,
          collectionId: users.id,
          cascadeDelete: true,
        },
        { name: "bio", type: "text", max: 5000 },
        { name: "phone", type: "text", max: 50 },
        { name: "country", type: "text", max: 100 },
        { name: "city", type: "text", max: 100 },
        { name: "profession", type: "text", max: 200 },
        { name: "created", type: "autodate", onCreate: true, onUpdate: false },
        { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
      ],
      indexes: [
        "CREATE UNIQUE INDEX idx_aira_profiles_user ON aira_profiles (user)",
      ],
    });
    app.save(profiles);
  },
  (app) => {
    try {
      app.delete(app.findCollectionByNameOrId("aira_profiles"));
    } catch (_) {}
    try {
      app.delete(app.findCollectionByNameOrId("aira_teachers"));
    } catch (_) {}
    try {
      app.delete(app.findCollectionByNameOrId("aira_categories"));
    } catch (_) {}
    try {
      app.delete(app.findCollectionByNameOrId("aira_roles"));
    } catch (_) {}
  },
);

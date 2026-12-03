/// <reference path="../pb_data/types.d.ts" />

// AIRA · Etapa 4 — Campus virtual integrado.
//
// 1. Crea las colecciones de seguimiento del aprendizaje:
//    - aira_lesson_progress  (una fila por alumno + lección)
//    - aira_course_progress  (resumen por alumno + curso, cache de avance)
//    Ambas son owner-scoped: el alumno solo lee/modifica las suyas; el admin
//    y el docente del curso pueden leer para seguimiento.
//
// 2. Actualiza las reglas de aira_modules, aira_lessons y aira_resources para
//    que el docente asignado al curso (course.teacher.user = auth.id) pueda
//    leer y gestionar el contenido, además del admin y los alumnos inscritos.
//
// 3. Añade video_url y duration_minutes a aira_lessons, y url y
//    duration_minutes a aira_resources, para soportar video incrustado
//    (YouTube/Vimeo) y duración estimada.
//
// No modifica ni elimina colecciones, usuarios ni datos existentes.
migrate(
  (app) => {
    const users = app.findCollectionByNameOrId("users");
    const courses = app.findCollectionByNameOrId("aira_courses");
    const lessonsCol = app.findCollectionByNameOrId("aira_lessons");

    // --- 3. Campos nuevos en aira_lessons y aira_resources ---
    const hasField = (col, name) => {
      try {
        col.fields.getByName(name);
        return true;
      } catch (_) {
        return false;
      }
    };

    if (!hasField(lessonsCol, "video_url")) {
      lessonsCol.fields.add(new URLField({ name: "video_url" }));
    }
    if (!hasField(lessonsCol, "duration_minutes")) {
      lessonsCol.fields.add(new NumberField({ name: "duration_minutes", min: 0 }));
    }

    const resourcesCol = app.findCollectionByNameOrId("aira_resources");
    if (!hasField(resourcesCol, "url")) {
      resourcesCol.fields.add(new URLField({ name: "url" }));
    }
    if (!hasField(resourcesCol, "duration_minutes")) {
      resourcesCol.fields.add(new NumberField({ name: "duration_minutes", min: 0 }));
    }

    // --- 2. Reglas con docente ---
    // Lectura: admin, docente del curso o alumno inscrito.
    const teacherRead =
      "@request.auth.role = 'admin' || course.teacher.user = @request.auth.id || (@request.auth.id != '' && @collection.aira_enrollments:e.course ?= course && @collection.aira_enrollments:e.student ?= @request.auth.id)";
    // Escritura: admin o docente del curso.
    const teacherWrite =
      "@request.auth.role = 'admin' || course.teacher.user = @request.auth.id";

    const modulesCol = app.findCollectionByNameOrId("aira_modules");
    modulesCol.listRule = teacherRead;
    modulesCol.viewRule = teacherRead;
    modulesCol.createRule = teacherWrite;
    modulesCol.updateRule = teacherWrite;
    modulesCol.deleteRule = teacherWrite;
    app.save(modulesCol);

    lessonsCol.listRule = teacherRead;
    lessonsCol.viewRule = teacherRead;
    lessonsCol.createRule = teacherWrite;
    lessonsCol.updateRule = teacherWrite;
    lessonsCol.deleteRule = teacherWrite;
    app.save(lessonsCol);

    resourcesCol.listRule = teacherRead;
    resourcesCol.viewRule = teacherRead;
    resourcesCol.createRule = teacherWrite;
    resourcesCol.updateRule = teacherWrite;
    resourcesCol.deleteRule = teacherWrite;
    app.save(resourcesCol);

    // --- 1. Colecciones de progreso ---

    // aira_lesson_progress — estado por lección.
    const lessonProgress = new Collection({
      type: "base",
      name: "aira_lesson_progress",
      listRule:
        "@request.auth.id != '' && (student = @request.auth.id || @request.auth.role = 'admin' || course.teacher.user = @request.auth.id)",
      viewRule:
        "@request.auth.id != '' && (student = @request.auth.id || @request.auth.role = 'admin' || course.teacher.user = @request.auth.id)",
      createRule: "@request.auth.id != '' && student = @request.auth.id",
      updateRule: "@request.auth.id != '' && student = @request.auth.id",
      deleteRule: "@request.auth.id != '' && student = @request.auth.id",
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
          name: "lesson",
          type: "relation",
          required: true,
          maxSelect: 1,
          collectionId: lessonsCol.id,
          cascadeDelete: true,
        },
        {
          name: "status",
          type: "select",
          required: true,
          maxSelect: 1,
          values: ["started", "completed"],
        },
        { name: "started_at", type: "date" },
        { name: "completed_at", type: "date" },
        { name: "last_activity", type: "date" },
        { name: "created", type: "autodate", onCreate: true, onUpdate: false },
        { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
      ],
      indexes: [
        "CREATE UNIQUE INDEX idx_aira_lesson_progress_student_lesson ON aira_lesson_progress (student, lesson)",
        "CREATE INDEX idx_aira_lesson_progress_student_course ON aira_lesson_progress (student, course)",
      ],
    });
    app.save(lessonProgress);

    // aira_course_progress — resumen de avance por curso (cache).
    const courseProgress = new Collection({
      type: "base",
      name: "aira_course_progress",
      listRule:
        "@request.auth.id != '' && (student = @request.auth.id || @request.auth.role = 'admin' || course.teacher.user = @request.auth.id)",
      viewRule:
        "@request.auth.id != '' && (student = @request.auth.id || @request.auth.role = 'admin' || course.teacher.user = @request.auth.id)",
      createRule: "@request.auth.id != '' && student = @request.auth.id",
      updateRule: "@request.auth.id != '' && student = @request.auth.id",
      deleteRule: "@request.auth.id != '' && student = @request.auth.id",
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
        { name: "percent", type: "number", min: 0, max: 100 },
        { name: "completed_count", type: "number", onlyInt: true, min: 0 },
        { name: "total_lessons", type: "number", onlyInt: true, min: 0 },
        {
          name: "last_lesson",
          type: "relation",
          maxSelect: 1,
          collectionId: lessonsCol.id,
        },
        { name: "last_activity", type: "date" },
        {
          name: "status",
          type: "select",
          maxSelect: 1,
          values: ["in_progress", "completed"],
        },
        { name: "created", type: "autodate", onCreate: true, onUpdate: false },
        { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
      ],
      indexes: [
        "CREATE UNIQUE INDEX idx_aira_course_progress_student_course ON aira_course_progress (student, course)",
        "CREATE INDEX idx_aira_course_progress_student ON aira_course_progress (student)",
      ],
    });
    app.save(courseProgress);
  },
  (app) => {
    try {
      app.delete(app.findCollectionByNameOrId("aira_course_progress"));
    } catch (_) {}
    try {
      app.delete(app.findCollectionByNameOrId("aira_lesson_progress"));
    } catch (_) {}

    // Revertir reglas a admin-only para escritura y mantener lectura inscripción.
    const restore = (name) => {
      try {
        const col = app.findCollectionByNameOrId(name);
        const read =
          "@request.auth.role = 'admin' || (@request.auth.id != '' && @collection.aira_enrollments:e.course ?= course && @collection.aira_enrollments:e.student ?= @request.auth.id)";
        col.listRule = read;
        col.viewRule = read;
        col.createRule = "@request.auth.role = 'admin'";
        col.updateRule = "@request.auth.role = 'admin'";
        col.deleteRule = "@request.auth.role = 'admin'";
        app.save(col);
      } catch (_) {}
    };
    restore("aira_modules");
    restore("aira_lessons");
    restore("aira_resources");

    // Quitar campos añadidos.
    const removeField = (colName, fieldName) => {
      try {
        const col = app.findCollectionByNameOrId(colName);
        col.fields.removeByName(fieldName);
        app.save(col);
      } catch (_) {}
    };
    removeField("aira_lessons", "video_url");
    removeField("aira_lessons", "duration_minutes");
    removeField("aira_resources", "url");
    removeField("aira_resources", "duration_minutes");
  },
);

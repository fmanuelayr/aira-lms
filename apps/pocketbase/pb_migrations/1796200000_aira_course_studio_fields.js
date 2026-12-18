/// <reference path="../pb_data/types.d.ts" />

// AIRA · Panel de cursos (fase 1) — campos para el creador de cursos.
//
// - aira_courses:   gallery (imágenes, hasta 12) y promo_video_url (Vimeo/YouTube).
// - aira_lessons:   is_preview (clase de muestra, se usará en la ficha pública).
// - aira_resources: el tipo "gift" (obsequio) y unlock ("enroll" | "complete"),
//                   que indica si el obsequio se entrega al inscribirse o al
//                   completar el curso. Los obsequios son recursos: heredan las
//                   reglas de acceso endurecidas (solo alumnos con acceso).
//
// Idempotente: solo añade lo que falta. No modifica reglas ni datos.
migrate(
  (app) => {
    const has = (col, name) => {
      try {
        return Boolean(col.fields.getByName(name));
      } catch (_) {
        return false;
      }
    };

    const courses = app.findCollectionByNameOrId("aira_courses");
    let changed = false;
    if (!has(courses, "gallery")) {
      courses.fields.add(new FileField({
        name: "gallery",
        maxSelect: 12,
        maxSize: 10485760,
        mimeTypes: ["image/jpeg", "image/png", "image/webp"],
      }));
      changed = true;
    }
    if (!has(courses, "promo_video_url")) {
      courses.fields.add(new URLField({ name: "promo_video_url" }));
      changed = true;
    }
    if (changed) app.save(courses);

    const lessons = app.findCollectionByNameOrId("aira_lessons");
    if (!has(lessons, "is_preview")) {
      lessons.fields.add(new BoolField({ name: "is_preview" }));
      app.save(lessons);
    }

    const resources = app.findCollectionByNameOrId("aira_resources");
    const type = resources.fields.getByName("resource_type");
    if (type && type.values.indexOf("gift") === -1) {
      type.values = type.values.concat(["gift"]);
    }
    if (!has(resources, "unlock")) {
      resources.fields.add(new SelectField({
        name: "unlock",
        maxSelect: 1,
        values: ["enroll", "complete"],
      }));
    }
    app.save(resources);
  },
  (app) => {
    const drop = (colName, fieldName) => {
      try {
        const col = app.findCollectionByNameOrId(colName);
        if (col.fields.getByName(fieldName)) {
          col.fields.removeByName(fieldName);
          app.save(col);
        }
      } catch (_) {}
    };
    drop("aira_courses", "gallery");
    drop("aira_courses", "promo_video_url");
    drop("aira_lessons", "is_preview");
    drop("aira_resources", "unlock");
  },
);

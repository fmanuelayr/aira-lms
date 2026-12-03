/// <reference path="../pb_data/types.d.ts" />

// AIRA · Etapa 4 (parche) — Añade los campos de video y duración que la
// migración 1795985000 no llegó a crear porque su comprobación de existencia
// usaba getByName (que devuelve undefined, no lanza, cuando el campo falta).
//
// - aira_lessons:   video_url (url), duration_minutes (number)
// - aira_resources: url (url), duration_minutes (number)
//
// Idempotente: solo añade si el campo no existe todavía.
migrate(
  (app) => {
    const hasField = (col, name) => {
      try {
        return Boolean(col.fields.getByName(name));
      } catch (_) {
        return false;
      }
    };

    const lessons = app.findCollectionByNameOrId("aira_lessons");
    let changed = false;
    if (!hasField(lessons, "video_url")) {
      lessons.fields.add(new URLField({ name: "video_url" }));
      changed = true;
    }
    if (!hasField(lessons, "duration_minutes")) {
      lessons.fields.add(new NumberField({ name: "duration_minutes", min: 0 }));
      changed = true;
    }
    if (changed) app.save(lessons);

    const resources = app.findCollectionByNameOrId("aira_resources");
    changed = false;
    if (!hasField(resources, "url")) {
      resources.fields.add(new URLField({ name: "url" }));
      changed = true;
    }
    if (!hasField(resources, "duration_minutes")) {
      resources.fields.add(new NumberField({ name: "duration_minutes", min: 0 }));
      changed = true;
    }
    if (changed) app.save(resources);
  },
  (app) => {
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

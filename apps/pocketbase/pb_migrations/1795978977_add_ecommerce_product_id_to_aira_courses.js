/// <reference path="../pb_data/types.d.ts" />

// AIRA · Etapa 2 — Vínculo curso ↔ producto de la tienda.
// Añade `ecommerce_product_id` a `aira_courses` para poder relacionar una
// compra confirmada del Ecommerce con el curso correspondiente. El índice
// único parcial impide que dos cursos reclamen el mismo producto de la tienda.
// No toca datos ni colecciones existentes más allá de este campo.
migrate(
  (app) => {
    const courses = app.findCollectionByNameOrId("aira_courses");

    courses.fields.add(new TextField({ name: "ecommerce_product_id", max: 200 }));

    courses.addIndex(
      "idx_aira_courses_ecommerce_product_id",
      true,
      "ecommerce_product_id",
      "ecommerce_product_id != ''",
    );

    app.save(courses);
  },
  (app) => {
    const courses = app.findCollectionByNameOrId("aira_courses");

    try {
      courses.removeIndex("idx_aira_courses_ecommerce_product_id");
    } catch (_) {}

    try {
      courses.fields.removeByName("ecommerce_product_id");
    } catch (_) {}

    app.save(courses);
  },
);

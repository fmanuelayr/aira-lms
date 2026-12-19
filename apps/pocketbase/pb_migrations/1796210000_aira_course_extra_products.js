/// <reference path="../pb_data/types.d.ts" />

// AIRA · Panel de cursos — un curso puede venderse con más de un producto de la
// tienda (por ejemplo, plan normal y plan premium del mismo curso).
//
// - aira_courses.extra_product_ids: ids de productos adicionales, separados por
//   comas. `ecommerce_product_id` sigue siendo el producto principal.
//
// Idempotente: solo añade el campo si falta. No modifica reglas ni datos.
migrate(
  (app) => {
    const courses = app.findCollectionByNameOrId("aira_courses");
    let exists = false;
    try {
      exists = Boolean(courses.fields.getByName("extra_product_ids"));
    } catch (_) {}
    if (!exists) {
      courses.fields.add(new TextField({ name: "extra_product_ids", max: 2000 }));
      app.save(courses);
    }
  },
  (app) => {
    try {
      const courses = app.findCollectionByNameOrId("aira_courses");
      if (courses.fields.getByName("extra_product_ids")) {
        courses.fields.removeByName("extra_product_ids");
        app.save(courses);
      }
    } catch (_) {}
  },
);

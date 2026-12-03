/// <reference path="../pb_data/types.d.ts" />

// AIRA · Etapa 4.3 — Endurecimiento del acceso al contenido del curso.
//
// VULNERABILIDAD CORREGIDA:
// Las reglas de lectura (list/view) de `aira_modules`, `aira_lessons` y
// `aira_resources` comprobaban la inscripción del alumno con:
//   @collection.aira_enrollments:e.course ?= course
//   && @collection.aira_enrollments:e.student ?= @request.auth.id
// pero NUNCA verificaban `status = "active"`. En consecuencia, un alumno con
// una matrícula CANCELADA o COMPLETADA seguía pudiendo listar y ver módulos,
// lecciones y recursos de ese curso usando identificadores directos (no
// necesitaba el slug ni la interfaz). Tampoco se consultaba
// `aira_access_permissions`, por lo que un permiso revocado no impedía el
// acceso al contenido.
//
// CORRECCIÓN:
// La lectura de contenido ahora exige, para un alumno:
//   - autenticación, Y
//   - matrícula ACTIVA en el curso (status = "active"), O
//   - permiso de acceso VIGENTE (status = "granted") en `aira_access_permissions`.
// El ADMIN y el docente asignado al curso (course.teacher.user) conservan su
// acceso de lectura y escritura.
//
// El acceso se evalúa por el campo `course` del propio registro de contenido,
// no por el slug ni por la interfaz: un identificador directo de módulo,
// lección o recurso de un curso en el que el alumno no tiene matrícula activa
// ni permiso vigente se rechaza con 403/404.
//
// No modifica ni elimina colecciones, campos, índices ni datos. Solo ajusta
// las reglas list/view de las tres colecciones de contenido. Las reglas de
// escritura (create/update/delete) se conservan intactas (admin o docente
// asignado), por lo que un alumno nunca puede crear ni modificar contenido.
migrate(
  (app) => {
    // Cláusula de lectura endurecida: admin, docente asignado, alumno con
    // matrícula activa o alumno con permiso vigente.
    const hardenedRead =
      "@request.auth.role = 'admin' || course.teacher.user = @request.auth.id || " +
      "(@request.auth.id != '' && @collection.aira_enrollments:e.course ?= course && @collection.aira_enrollments:e.student ?= @request.auth.id && @collection.aira_enrollments:e.status ?= 'active') || " +
      "(@request.auth.id != '' && @collection.aira_access_permissions:p.course ?= course && @collection.aira_access_permissions:p.student ?= @request.auth.id && @collection.aira_access_permissions:p.status ?= 'granted')";

    const apply = (name) => {
      const col = app.findCollectionByNameOrId(name);
      col.listRule = hardenedRead;
      col.viewRule = hardenedRead;
      // create/update/delete se conservan: solo admin o docente asignado.
      app.save(col);
    };

    apply("aira_modules");
    apply("aira_lessons");
    apply("aira_resources");
  },
  (app) => {
    // Restaura las reglas de lectura anteriores (etapa 4 / 1795985000):
    // admin, docente asignado o alumno inscrito (sin comprobar status).
    const previousRead =
      "@request.auth.role = 'admin' || course.teacher.user = @request.auth.id || (@request.auth.id != '' && @collection.aira_enrollments:e.course ?= course && @collection.aira_enrollments:e.student ?= @request.auth.id)";

    const restore = (name) => {
      try {
        const col = app.findCollectionByNameOrId(name);
        col.listRule = previousRead;
        col.viewRule = previousRead;
        app.save(col);
      } catch (_) {}
    };

    restore("aira_modules");
    restore("aira_lessons");
    restore("aira_resources");
  },
);

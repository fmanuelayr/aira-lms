/// <reference path="../pb_data/types.d.ts" />

// AIRA · Etapa 5 — Endurecimiento de reglas de acceso (seguridad backend).
//
// Problemas reales corregidos:
//
// 1. SELF-ENROLLMENT (crítico): `aira_enrollments.createRule` permitía que
//    cualquier alumno autenticado creara su propia inscripción
//    (`student = @request.auth.id`) en CUALQUIER curso, concediéndose acceso
//    a contenido pago sin compra. Se restringe a ADMIN. El flujo de
//    cumplimiento usa superusuario (bypass) y la inscripción manual la hace el
//    ADMIN desde /admin, así que ningún camino legítimo de alumno crea
//    inscripciones.
//
// 2. DOCENTE SIN VISIBILIDAD DE ALUMNOS: `aira_enrollments.listRule/viewRule`
//    no incluían al docente del curso, por lo que un docente (no admin) no
//    podía listar las inscripciones de su curso. Se añade la cláusula
//    `course.teacher.user = @request.auth.id` (coherente con las reglas de
//    progreso y contenido).
//
// 3. ALUMNO MATRICULADO EN CURSO DESPUBLICADO: `aira_courses.listRule/viewRule`
//    ocultaban los cursos no publicados a todo alumno, incluso a los
//    matriculados. Esto rompía el `expand: 'course'` del campus (el curso
//    expandido llegaba vacío y la tarjeta fallaba) e impedía que un alumno
//    con acceso legítimo siguiera aprendiendo si el curso se despublicaba.
//    Se añade una cláusula de inscripción activa (mismo patrón que
//    módulos/lecciones/recursos).
//
// No modifica ni elimina colecciones, campos, índices ni datos. Solo reglas.
migrate(
  (app) => {
    // 1 + 2. aira_enrollments.
    const enrollments = app.findCollectionByNameOrId("aira_enrollments");
    enrollments.listRule =
      "@request.auth.id != '' && (student = @request.auth.id || @request.auth.role = 'admin' || course.teacher.user = @request.auth.id)";
    enrollments.viewRule =
      "@request.auth.id != '' && (student = @request.auth.id || @request.auth.role = 'admin' || course.teacher.user = @request.auth.id)";
    enrollments.createRule = "@request.auth.role = 'admin'";
    app.save(enrollments);

    // 3. aira_courses — el alumno matriculado puede ver su curso aunque no esté
    //    publicado (acceso por matrícula).
    const courses = app.findCollectionByNameOrId("aira_courses");
    const courseRead =
      "status = 'published' || @request.auth.role = 'admin' || teacher.user = @request.auth.id || (@request.auth.id != '' && @collection.aira_enrollments:e.course ?= id && @collection.aira_enrollments:e.student ?= @request.auth.id)";
    courses.listRule = courseRead;
    courses.viewRule = courseRead;
    app.save(courses);
  },
  (app) => {
    // Restaurar las reglas anteriores exactas.
    try {
      const enrollments = app.findCollectionByNameOrId("aira_enrollments");
      enrollments.listRule =
        "@request.auth.id != '' && (student = @request.auth.id || @request.auth.role = 'admin')";
      enrollments.viewRule =
        "@request.auth.id != '' && (student = @request.auth.id || @request.auth.role = 'admin')";
      enrollments.createRule =
        "@request.auth.id != '' && (student = @request.auth.id || @request.auth.role = 'admin')";
      app.save(enrollments);
    } catch (_) {}

    try {
      const courses = app.findCollectionByNameOrId("aira_courses");
      const courseRead =
        "status = 'published' || @request.auth.role = 'admin' || teacher.user = @request.auth.id";
      courses.listRule = courseRead;
      courses.viewRule = courseRead;
      app.save(courses);
    } catch (_) {}
  },
);

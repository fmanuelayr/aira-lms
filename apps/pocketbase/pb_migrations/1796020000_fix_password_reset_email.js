/// <reference path="../pb_data/types.d.ts" />

// Recuperación de contraseña.
//
// PROBLEMA: el mail de recuperación de `users` traía el enlace por defecto de
// PocketBase ({APP_URL}/_/#/auth/confirm-password-reset/{TOKEN}), que apunta al
// panel interno de PocketBase y no a una página del sitio. Además, {APP_NAME}
// era el dominio de vista previa. El sitio no tenía ninguna página para
// confirmar la nueva contraseña, así que el ciclo nunca se completaba.
//
// CORRECCIÓN: el mail ahora está en español y enlaza a
// /restablecer-contrasena?token=..., página que llama a confirmPasswordReset.
migrate((app) => {
    const settings = app.settings()
    settings.meta.appName = "FRANCISCOMAYR"
    app.save(settings)

    const users = app.findCollectionByNameOrId("users")

    users.resetPasswordTemplate.subject = "Restablecé tu contraseña de {APP_NAME}"
    users.resetPasswordTemplate.body =
        "<p>Hola,</p>\n" +
        "<p>Recibimos un pedido para cambiar tu contraseña. Tocá el botón para elegir una nueva:</p>\n" +
        "<p><a class=\"btn\" href=\"https://proyectoaira.com/restablecer-contrasena?token={TOKEN}\" target=\"_blank\" rel=\"noopener\">Cambiar mi contraseña</a></p>\n" +
        "<p>El enlace vence en 30 minutos.</p>\n" +
        "<p><i>Si no lo pediste vos, ignorá este mail: tu contraseña sigue igual.</i></p>\n" +
        "<p>Gracias,<br/>Equipo {APP_NAME}</p>"

    app.save(users)
}, (app) => {
    // Sin reversión: el texto anterior era el de fábrica de PocketBase.
})

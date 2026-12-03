/// <reference path="../pb_data/types.d.ts" />

migrate(
  (app) => {
    // Promote existing users to the admin role so the site owner can access the
    // creator area (/creador). On a fresh or newly published database there are
    // no users yet, so this is a no-op there; the owner's admin account is
    // seeded separately under their email (see final confirmation).
    const records = app.findRecordsByFilter("users", "id != ''");
    let promoted = 0;
    for (const record of records) {
      if (record.get("role") !== "admin") {
        record.set("role", "admin");
        app.save(record);
        promoted += 1;
      }
    }
    if (promoted > 0) {
      console.log("Promoted " + promoted + " user(s) to admin");
    }
  },
  (app) => {
    const records = app.findRecordsByFilter("users", "id != ''");
    for (const record of records) {
      record.set("role", "member");
      app.save(record);
    }
  },
);

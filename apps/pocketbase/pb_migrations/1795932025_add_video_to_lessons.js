/// <reference path="../pb_data/types.d.ts" />

migrate(
  (app) => {
    // Add a protected video file field to lessons so the admin can upload
    // course videos directly (in addition to pasting an external video URL).
    const lessons = app.findCollectionByNameOrId("lessons");
    lessons.fields.add(
      new FileField({
        name: "video",
        maxSelect: 1,
        maxSize: 104857600,
        mimeTypes: ["video/mp4", "video/webm"],
        protected: true,
      }),
    );
    app.save(lessons);
  },
  (app) => {
    const lessons = app.findCollectionByNameOrId("lessons");
    lessons.fields.removeByName("video");
    app.save(lessons);
  },
);

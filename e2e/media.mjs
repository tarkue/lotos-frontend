import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";

// Server Components forward a bearer token, not the browser cookie jar.
const sessions = new Map();

// Isolated course for manual Browser QA and server-rendered Playwright pages.
export function mediaFixture(req, res, path, send) {
  if (path === "/api/media-demo" || path === "/api/media-student") {
    const student = path.endsWith("student");
    const params = new URL(req.url, "http://localhost").searchParams;
    const start = params.get("start");
    const token = "media-" + randomUUID();
    if (sessions.size >= 100) sessions.delete(sessions.keys().next().value);
    sessions.set("Bearer " + token, {
      student,
      state: params.get("state"),
      completed: new Set(),
    });
    res.writeHead(302, {
      "Set-Cookie": [
        `access_token=${token}; Path=/`,
        "refresh_token=refresh_token-test; Path=/",
        `role=${student ? 1 : 2}; Path=/`,
        "media_retry=; Max-Age=0; Path=/",
      ],
      Location:
        start === "courses"
          ? student
            ? "/catalog/my"
            : "/catalog/created"
          : student
            ? "/catalog/courses/717/71/702"
            : "/catalog/courses/717/71/701",
    });
    res.end();
    return true;
  }
  const demo = sessions.get(req.headers.authorization);
  const student = demo?.student;
  const state = demo?.state;
  if (!demo && req.headers.authorization !== "Bearer access_token-test")
    return false;
  const reply = (data, status = 200) => {
    send(status, data);
    return true;
  };
  if (demo && path === "/api/users/profile")
    return reply({
      id: 2,
      first_name: "Анна",
      last_name: "Лотова",
      email: "anna@example.test",
      role_id: student ? 1 : 2,
      created_at: "2026-01-01T00:00:00Z",
    });
  if (demo && path === "/api/notifications/unread-count")
    return reply({ unread: 0 });
  if (student && path.startsWith("/api/teacher/")) return reply({}, 403);
  const file = (id, name) => ({
    id,
    file_id: id,
    file: {
      id,
      original_filename: name,
      file_url: `/api/files/${id}/download`,
    },
  });
  const materials = [
    {
      id: 701,
      module_id: 71,
      title: "Круговорот воды",
      type: "presentation",
      position: 1,
      files: [
        file(711, "Лекция.mp3"),
        file(712, "Облака.pptx"),
        file(713, "Практикум.pdf"),
      ],
    },
    {
      id: 702,
      module_id: 71,
      title: "Видеоурок",
      type: "video",
      position: 3,
      files: [file(714, "Осадки.mp4")],
      transcript: "Прежний текст",
    },
  ];
  for (const lesson of materials) {
    lesson.is_completed = demo?.completed.has(lesson.id) ?? false;
    if (state === "test") {
      lesson.type = "document";
      lesson.has_tests = true;
      lesson.files = [];
      lesson.transcript = null;
    }
    if (state === "empty") {
      lesson.files = [];
      lesson.transcript = null;
    }
    if (state === "long") {
      lesson.title += " · " + "осадки".repeat(25);
      for (const { file } of lesson.files)
        file.original_filename =
          "практикум".repeat(24) + file.original_filename;
    }
  }
  const studentView = path.startsWith("/api/students/");
  const courseModule = {
    id: 71,
    course_id: 717,
    title: "Гидросфера",
    position: 1,
    materials: studentView
      ? materials.map(
          ({ id, title, type, position, is_completed, has_tests }) => ({
            id,
            title,
            type,
            position,
            is_completed,
            has_tests,
          }),
        )
      : materials,
    completed_materials: demo?.completed.size ?? 0,
    total_materials: materials.length,
    progress_percentage: (demo?.completed.size ?? 0) * 50,
  };
  const course = {
    id: 717,
    title: "География",
    description: "Гидросфера, круговорот воды и осадки.",
    created_at: "2026-01-01T00:00:00Z",
    img_url: null,
    modules: [courseModule],
    overall_progress: (demo?.completed.size ?? 0) * 50,
    total_materials: 2,
    completed_materials: demo?.completed.size ?? 0,
    progress_percentage: (demo?.completed.size ?? 0) * 50,
  };
  if (
    demo &&
    [
      "/api/teacher/courses",
      "/api/students/my-courses",
      "/api/students/courses",
    ].includes(path)
  )
    return reply({
      courses: [course],
      page: 1,
      page_size: 10,
      total: 1,
      total_pages: 1,
    });
  if (
    ["/api/teacher/courses/717", "/api/students/my-courses/717"].includes(path)
  )
    return reply(course);
  if (path === "/api/courses/717/theme") return reply({ is_default: true });
  if (
    req.method === "POST" &&
    /^\/api\/students\/my-courses\/717\/modules\/71\/materials\/70[12]\/complete$/.test(
      path,
    )
  ) {
    if (demo && !student) return reply({}, 403);
    const lesson_id = Number(path.split("/").at(-2));
    demo?.completed.add(lesson_id);
    return reply({
      id: lesson_id + 1000,
      lesson_id,
      completed_at: new Date().toISOString(),
    });
  }
  const match = path.match(
    /^\/api\/(?:teacher\/courses|students\/my-courses)\/717\/modules\/71(?:\/materials\/(701|702)(?:\/(comments|homework))?)?$/,
  );
  if (match)
    return reply(
      match[2] === "comments"
        ? { comments: [], total_pages: 1 }
        : match[2] === "homework"
          ? []
          : match[1]
            ? {
                ...materials.find((m) => m.id === Number(match[1])),
                module_id: studentView ? undefined : courseModule.id,
                has_tests: state === "test",
                has_homework: false,
                tests:
                  state === "test"
                    ? [
                        {
                          id: 7171,
                          title: "Гидросфера",
                          num_questions: 1,
                          pass_threshold: 70,
                        },
                      ]
                    : [],
                content_url: null,
                text_content: null,
                module: {
                  id: 71,
                  course_id: 717,
                  title: "Гидросфера",
                  position: 1,
                },
              }
            : courseModule,
    );
  if (
    state === "denied" &&
    (path.startsWith("/api/jobs/") || /^\/api\/files\/71[1-4]\//.test(path))
  )
    return reply({ detail: "Access denied" }, 403);
  if (state === "slow" && path.endsWith("/transcription")) {
    setTimeout(
      () =>
        reply({ status: "done", result: { language: "ru", segment_count: 2 } }),
      2400,
    );
    return true;
  }
  const binary = (name, type) => {
    res.writeHead(200, {
      "Content-Type": type,
      "Cache-Control": "private, no-store",
    });
    res.end(readFileSync(name));
    return true;
  };
  if (path === "/api/files/714/download")
    return binary("stories/static/player-sample.mp4", "video/mp4");
  if (path === "/api/files/711/download")
    return binary("e2e/media/sample.mp3", "audio/mpeg");
  if (path === "/api/files/712/download")
    return binary(
      "e2e/media/sample.pptx",
      "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    );
  if (
    path === "/api/files/713/download" ||
    path === "/api/files/712/presentation/pdf"
  )
    return binary("stories/static/document.pdf", "application/pdf");
  if (
    student &&
    (path.startsWith("/api/jobs/") ||
      path.startsWith("/api/files/713/document") ||
      (path.startsWith("/api/files/") && req.method === "POST"))
  )
    return reply({}, 403);
  const task_id = "12345678-1234-4567-8123-123456789012";
  const done = { status: "done", task_id };
  if (
    req.method === "POST" &&
    /^\/api\/jobs\/files\/71[1-4]\/inspect$/.test(path)
  )
    return reply({ ...done, status: "pending" }, 202);
  if (path === "/api/jobs/" + task_id) return reply(done);
  if (req.method === "POST" && path === "/api/jobs/" + task_id + "/retry") {
    res.setHeader("Set-Cookie", "media_retry=1; Path=/; HttpOnly");
    return reply({ ...done, status: "pending" }, 202);
  }
  if (
    path === "/api/files/713/document" &&
    req.headers.cookie?.includes("media_retry=1")
  )
    return reply(done);
  if (path === "/api/files/713/document")
    return reply({
      ...done,
      status: "failed",
      error: "Не удалось прочитать документ.",
    });
  if (path === "/api/files/713/document/result") {
    res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Выпишите виды облаков.");
    return true;
  }
  if (path === "/api/files/712/presentation") return reply(done);
  if (!/^\/api\/files\/(711|714)\//.test(path)) return false;
  if (path.endsWith("/transcription"))
    return reply({
      ...done,
      result: { language: "ru", segment_count: 2, duration_seconds: 5 },
    });
  if (path.endsWith("/summary")) return reply(done);
  if (path.endsWith("/transcription/result"))
    return reply({
      language: "ru",
      duration_seconds: 5,
      text: "Вода испаряется с поверхности океана. В атмосфере пар охлаждается и образует облака.",
      segments: [
        { start: 0, end: 2, text: "Вода испаряется с поверхности океана." },
        {
          start: 2,
          end: 5,
          text: "В атмосфере пар охлаждается и образует облака.",
        },
      ],
    });
  if (path.endsWith("/summary/result"))
    return reply({
      title: "Вода в природе",
      summary: "Вода меняет своё состояние.",
      key_points: ["Испарение"],
      chapters: [
        {
          start: 2,
          title: "Облака",
          summary: "Водяной пар конденсируется.",
          key_points: ["Конденсация"],
        },
      ],
    });
  if (path.includes("/subtitles.")) {
    if (path.endsWith(".vtt")) {
      res.writeHead(200, { "Content-Type": "text/vtt" });
      res.end(
        "WEBVTT\n\n00:00:00.000 --> 00:00:02.000\nВода испаряется.\n\n00:00:02.000 --> 00:00:05.000\nОбразуются облака.",
      );
      return true;
    }
    res.writeHead(200, { "Content-Type": "application/x-subrip" });
    res.end(
      "1\n00:00:00,000 --> 00:00:02,000\nВода испаряется.\n\n2\n00:00:02,000 --> 00:00:05,000\nОбразуются облака.",
    );
    return true;
  }
  return false;
}

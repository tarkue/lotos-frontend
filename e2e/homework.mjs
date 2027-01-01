import { randomUUID } from "node:crypto";

// The old Lumi server and the standalone H5P player use different origins.
process.env.NEXT_PUBLIC_H5P_LUMI_ORIGIN = "https://lumi.example.test";
const sessions = new Map();
const runtime = { language: "Python", version: "3.12", profile: "default" };
const moduleInfo = {
  id: 91,
  course_id: 912,
  title: "Программирование",
  position: 1,
};
const materials = ["Сумма чисел", "Знаки слагаемых", "Ввод данных"].map(
  (title, index) => ({
    id: 901 + index,
    title,
    module_id: 91,
    type: "text",
    position: index + 1,
    files: [],
    has_homework: index !== 2,
    text_content:
      index === 2 ? "Считайте два целых числа из одной строки." : "",
  }),
);
const course = {
  id: 912,
  title: "Основы Python",
  created_at: "2026-01-01T00:00:00Z",
  description: "Операции с целыми числами",
  img_url: null,
  modules: [{ ...moduleInfo, materials }],
  overall_progress: 0,
  progress_percentage: 0,
  completed_materials: 0,
  total_materials: 3,
  total_lessons: 3,
};
const base = {
  course_id: 912,
  module_id: 91,
  deadline: "2027-01-12T12:00:00Z",
  created_at: "2026-12-12T12:00:00Z",
};
const written = {
  ...base,
  material_id: 902,
  id: 94,
  allowed_formats: ["text"],
  description:
    "Объясните, как получить сумму двух чисел с разными знаками. Приведите пример.",
};
const returned = {
  status: "reviewed",
  review_result: "no_credit",
  review_comment:
    "Проверьте случай, когда сумма отрицательная. Знак нужно сохранить.",
};
function submission(assignment, id, fields) {
  return {
    id,
    assignment_id: assignment,
    student_id: id,
    status: "pending_review",
    submitted_at: base.created_at,
    updated_at: base.created_at,
    files: [],
    ...fields,
  };
}
function assignments(session, materialId) {
  const { mode, teacher } = session;
  if (mode === "empty" || materialId === 903) return [];
  if (mode === "lumi")
    return [
      {
        ...written,
        description: "Сравните числа.",
        allowed_formats: [],
        h5p_activity: { id: "321", title: "Тренажёр сравнения чисел" },
      },
    ];
  if (mode === "practice")
    return [
      {
        ...written,
        description:
          'Проверьте себя.\n\n```h5p\n{"type":"true-false","question":"Сумма двух отрицательных чисел отрицательна.","correct":true}\n```',
      },
    ];
  if (materialId === 902) {
    const previous =
      session.answer ??
      (mode === "retry" || mode === "comment"
        ? submission(94, 1, {
            ...returned,
            ...(session.commented && {
              review_comment: "Теперь проверьте знак ещё раз.",
              updated_at: "2026-12-27T00:00:00Z",
            }),
            text_answer: "Нужно взять модуль суммы.",
          })
        : undefined);
    const item = teacher
      ? written
      : {
          ...written,
          submission: previous,
          status: previous?.status,
          can_resubmit: previous?.review_result === "no_credit",
        };
    if (mode === "multi" || mode === "teacher-multi")
      return [
        item,
        {
          ...written,
          id: 95,
          allowed_formats: ["photo"],
          description: "Прикрепите фото решения.",
          submission: session.photo,
          status: session.photo?.status,
        },
      ];
    return [item];
  }
  const saved = mode === "saved";
  const retry = mode === "code-retry";
  const previous =
    saved || retry
      ? submission(92, 1, {
          text_answer: saved
            ? "print(42)"
            : "a, b = map(int, input().split())\nprint(abs(a + b))",
          code_results: [
            saved
              ? { hidden: false, status: "wrong_answer", stdout: "42" }
              : { hidden: false, status: "passed" },
            {
              hidden: false,
              status: "wrong_answer",
              stdout: saved ? "42" : "2",
            },
          ],
          ...(retry ? returned : {}),
        })
      : null;
  return [
    {
      ...base,
      id: 92,
      material_id: 901,
      description: saved
        ? "```h5p\nfractions\n```"
        : "Сложите два целых числа и выведите сумму.",
      allowed_formats: ["code"],
      code_config: {
        runtime,
        starter: "a, b = map(int, input().split())",
        public: [
          { stdin: "2 3", stdout: "5" },
          { stdin: "-5 3", stdout: "-2" },
        ],
      },
      ...(!teacher && {
        submission: previous,
        status: previous?.status,
        can_resubmit: retry,
      }),
    },
  ];
}

async function receive(req, action) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const body = new Response(Buffer.concat(chunks), {
    headers: { "Content-Type": req.headers["content-type"] },
  });
  return action(body);
}

export function homeworkFixture(req, res, path, send) {
  const mode = path.match(
    /^\/api\/homework-(demo|teacher|saved|code-retry|text|retry|multi|teacher-multi|review|empty|denied|error|lumi|practice|comment|admin|admin-readonly|admin-error)$/,
  )?.[1];
  if (mode) {
    const teacher = [
      "teacher",
      "review",
      "teacher-multi",
      "admin",
      "admin-readonly",
      "admin-error",
    ].includes(mode);
    const role = mode.startsWith("admin") ? 3 : teacher ? 2 : 1;
    const token = "homework-" + randomUUID();
    if (sessions.size >= 256) sessions.delete(sessions.keys().next().value);
    sessions.set(token, { mode, teacher, role });
    const material = ["demo", "teacher", "saved", "code-retry"].includes(mode)
      ? 901
      : 902;
    res.writeHead(302, {
      "Set-Cookie": [
        `access_token=${token}; Path=/`,
        "refresh_token=refresh_token-test; Path=/",
        `role=${role}; Path=/`,
      ],
      Location: "/catalog/courses/912/91/" + material,
    });
    res.end();
    return true;
  }
  const session = sessions.get(
    req.headers.authorization?.replace(/^Bearer /, ""),
  );
  if (!session) return false;
  const { teacher, role } = session;
  const reply = (data, status = 200) => {
    send(status, data);
    return true;
  };
  const denied = () => reply({ detail: "Нет доступа." }, 403);
  if (path === "/api/notifications/unread-count") return reply({ unread: 0 });
  if (path === "/api/users/profile")
    return reply({
      id: 1,
      first_name: "Анна",
      last_name: "Лотова",
      email: "anna@example.test",
      role_id: role,
      created_at: "2026-01-01T00:00:00Z",
    });
  if (path === "/api/teacher/code-homework/runtimes" && teacher)
    return reply([runtime]);
  const root = teacher ? "/api/teacher/courses" : "/api/students/my-courses";
  if (path === root || path === "/api/students/courses")
    return reply({
      courses: [course],
      total: 1,
      page: 1,
      page_size: 20,
      total_pages: 1,
    });
  if (path === root + "/912") return reply(course);
  if (path === root + "/912/modules/91") return reply(course.modules[0]);
  if (
    path === "/api/h5p/courses/912/homework/94/player-session" &&
    session.mode === "lumi"
  )
    return reply({ ticket: "local-fixture" });
  const fileId = path.match(/^\/api\/files\/(\d+)\/download$/)?.[1];
  if (fileId && session.images?.has(fileId)) {
    res.writeHead(200, { "Content-Type": "application/octet-stream" });
    res.end(session.images.get(fileId));
    return true;
  }
  if (!path.startsWith(root + "/912/modules/91/materials/")) return false;
  const material = materials.find(
    (item) => item.id === Number(path.split("/")[8]),
  );
  if (!material) return reply({}, 404);
  if (path.endsWith("/" + material.id))
    return reply({ ...material, module: moduleInfo });
  if (path.endsWith("/comments"))
    return reply({ comments: [], total_pages: 1 });
  if (path.endsWith("/complete") && !teacher)
    return reply({ is_completed: true });
  if (path.endsWith("/homework")) {
    if (session.mode === "denied") return denied();
    if (session.mode === "error")
      return reply({ detail: "Временно недоступно" }, 503);
    if (session.mode === "comment" && material.id === 903)
      session.commented = true;
    return reply(assignments(session, material.id));
  }
  if (
    !teacher &&
    path.endsWith("/homework/94/submit") &&
    req.method === "POST"
  ) {
    return receive(req, async (body) => {
      const form = await body.formData();
      session.answer = submission(94, 1, {
        text_answer: form.get("text_answer"),
      });
      return reply(session.answer, 201);
    });
  }
  if (
    session.mode === "multi" &&
    path.endsWith("/homework/95/submit") &&
    req.method === "POST"
  ) {
    return receive(req, async (body) => {
      const form = await body.formData();
      const images = form.getAll("files");
      if (
        !images.length ||
        images.some((file) => !file.type?.startsWith("image/"))
      )
        return reply({ detail: "Выберите фотографии." }, 422);
      if (images.reduce((sum, file) => sum + file.size, 0) > 1024 * 1024)
        return reply(
          { detail: "Для примера выберите фото общим размером до 1 МБ." },
          413,
        );
      session.images = new Map();
      const files = await Promise.all(
        images.map(async (file, index) => {
          const id = 911 + index;
          session.images.set(String(id), Buffer.from(await file.arrayBuffer()));
          return {
            id,
            filename: String(id),
            original_filename: file.name,
            file_url: "/api/files/" + id + "/download",
            mime_type: file.type,
            file_size: file.size,
            uploaded_at: base.created_at,
          };
        }),
      );
      session.photo = submission(95, 2, { student_id: 1, files });
      return reply(session.photo, 201);
    });
  }
  if (session.mode === "admin-readonly") return denied();
  if (teacher && path.endsWith("/submissions")) {
    if (session.mode === "admin-error" && !session.failed) {
      session.failed = true;
      return reply({ detail: "Временно недоступно" }, 503);
    }
    const all = path.endsWith("/94/submissions")
      ? [
          submission(94, 96, {
            full_name: "Дарья Соколова",
            group_name: "ПИ-101",
            text_answer: "Из большего модуля вычтем меньший.",
            ...session.review,
          }),
          submission(94, 97, {
            full_name: "Александр Чернышёв-Воскресенский",
            group_name: "ПИ-101",
            status: "reviewed",
            review_result: "credit",
            text_answer: "−5 + 3 = −2",
          }),
        ]
      : [];
    const search =
      new URL(req.url, "http://localhost").searchParams
        .get("search")
        ?.toLowerCase() || "";
    const submissions = all.filter((item) =>
      item.full_name.toLowerCase().includes(search),
    );
    return reply({
      submissions,
      total: submissions.length,
      total_pages: submissions.length ? 1 : 0,
      page: 1,
      page_size: 50,
    });
  }
  if (
    teacher &&
    path.endsWith("/94/submissions/96/review") &&
    req.method === "POST"
  )
    return receive(req, async (body) => {
      session.review = { ...(await body.json()), status: "reviewed" };
      return reply(submission(94, 96, session.review));
    });
  return denied();
}

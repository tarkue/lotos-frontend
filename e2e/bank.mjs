// A new demo login resets the manual QA dataset. Automated sessions stay stateless.
let demoQuestions;
let revision = 7;
let demoTests = [];
export function bankFixture(req, res, path, send) {
  if (path === "/api/bank-demo") {
    demoQuestions = undefined;
    demoTests = [];
    revision = 7;
    res.writeHead(302, {
      "Set-Cookie": [
        "access_token=bank-demo; Path=/",
        "refresh_token=refresh_token-test; Path=/",
        "role=2; Path=/",
        "bank_qa=1; Path=/api/courses/811; HttpOnly; SameSite=Strict",
        "bank_qa=1; Path=/api/teacher/courses/811; HttpOnly; SameSite=Strict",
      ],
      Location: "/catalog/bank/811",
    });
    res.end();
    return true;
  }
  // Cookies on 127.0.0.1 are shared by all parallel Next dev ports.
  const demo =
    req.headers.authorization === "Bearer bank-demo" ||
    /(?:^|; )bank_qa=1(?:;|$)/.test(req.headers.cookie ?? "");
  if (!demo && req.headers.authorization !== "Bearer access_token-test")
    return false;
  const reply = (data, status = 200) => {
    send(status, data);
    return true;
  };
  if (demo && path === "/api/notifications/unread-count")
    return reply({ unread: 0 });
  if (demo && path === "/api/users/profile")
    return reply({
      id: 2,
      first_name: "Анна",
      last_name: "Лотова",
      email: "anna@example.test",
      role_id: 2,
      created_at: "2026-01-01T00:00:00Z",
    });
  const root = "/api/courses/811";
  const mod = {
    id: 21,
    title: "Основы географии",
    position: 2,
    materials: [
      {
        position: 3,
        title: "Океаны Земли",
        text_content: "Тихий океан — крупнейший на планете.",
      },
    ],
  };
  const material = {
    ...mod.materials[0],
    id: 123,
    module_id: 21,
    type: "text",
    files: [],
  };
  const courseModule = { ...mod, course_id: 811, materials: [material] };
  const modulePath = "/api/teacher/courses/811/modules/21";
  const lessonPath = modulePath + "/materials/123";
  if (path === "/api/teacher/courses/811")
    return reply({
      id: 811,
      title: "География",
      created_at: "2026-01-01T00:00:00Z",
      modules: [courseModule],
    });
  if (path === modulePath) return reply(courseModule);
  if (path === lessonPath) return reply(material);
  if (path === lessonPath + "/comments")
    return reply({ comments: [], total_pages: 1 });
  if (path === lessonPath + "/homework") return reply([]);
  if (path === modulePath + "/tests")
    return reply({ tests: [{ id: 31, title: "Гидросфера" }], total_pages: 1 });
  const draft = {
    course_id: 811,
    revision: demo ? revision : 7,
    content: {
      modules: [
        {
          ...mod,
          materials: [{ ...mod.materials[0], tests: demo ? demoTests : [] }],
        },
      ],
    },
  };
  if (path === root + "/draft") return reply(draft);
  const question = {
    id: 11,
    text: "Какой океан самый большой?",
    category: "География",
    difficulty: "easy",
    type: "single",
    generated_by_nn: false,
    options: [
      { content: "Тихий", is_correct: true },
      { content: "Индийский", is_correct: false },
    ],
  };
  if (path === root + "/tests/31/analytics")
    return reply({
      completed: 20,
      average_score: 78,
      pass_percent: 75,
      hardest_questions: [
        {
          question_id: 81,
          text: question.text,
          shown: 16,
          correct: 12,
          success_percent: 75,
        },
      ],
    });
  if (!path.startsWith(root + "/question-bank")) return false;
  const seed = [
    question,
    {
      ...question,
      id: 12,
      text: "Какие океаны омывают Африку?",
      difficulty: "medium",
      type: "multiple",
      generated_by_nn: true,
      options: [
        { content: "Атлантический", is_correct: true },
        { content: "Индийский", is_correct: true },
        { content: "Тихий", is_correct: false },
      ],
    },
  ];
  if (demo) demoQuestions ??= [...seed];
  const rows = demo ? demoQuestions : seed;
  if (req.method === "GET") {
    const params = new URL(req.url, "http://localhost").searchParams;
    const start = Number(params.get("offset") || 0);
    return reply(
      rows
        .filter((q) =>
          ["category", "difficulty"].every(
            (k) => !params.get(k) || params.get(k) === q[k],
          ),
        )
        .slice(start, start + Number(params.get("limit") || 50)),
    );
  }
  const id = Number(path.split("/").pop());
  const index = rows.findIndex((q) => q.id === id);
  if (req.method === "DELETE") {
    if (index < 0) return reply({}, 404);
    rows.splice(index, 1);
    return reply(null, 204);
  }
  let body = "";
  req.setEncoding("utf8");
  req.on("data", (chunk) => {
    body += chunk;
  });
  req.on("end", () => {
    let data;
    try {
      data = JSON.parse(body);
    } catch {
      return reply({}, 400);
    }
    if (path.endsWith("/build-test")) {
      if (demo && data.expected_revision !== revision)
        return reply({ detail: "Черновик изменился" }, 409);
      const items = data.question_ids.map((id) =>
        rows.find((q) => q.id === id),
      );
      if (items.some((item) => !item))
        return reply({ detail: "Вопрос не найден" }, 404);
      const { title, pass_threshold, time_limit_seconds, rules } = data;
      const target = draft.content.modules[0];
      if (
        demo &&
        (target.position !== data.module_position ||
          target.materials[0].position !== data.material_position)
      )
        return reply({ detail: "Материал не найден" }, 404);
      target.position = data.module_position;
      target.materials[0].position = data.material_position;
      target.materials[0].tests.push({
        title,
        pass_threshold,
        time_limit_seconds,
        rules,
        num_questions: items.length,
        generated_by_nn: items.some((q) => q.generated_by_nn),
        questions: items.map(({ text, type, options, hint_text }, i) => ({
          position: i + 1,
          text,
          type,
          options,
          hint_text,
        })),
      });
      return reply({
        ...draft,
        revision: demo ? ++revision : data.expected_revision + 1,
      });
    }
    const next = (rows.at(-1)?.id ?? 12) + 1;
    if (path.endsWith("/generate")) {
      const batch = Array.from(
        { length: Math.min(data.num_questions, 20) },
        (_, i) => {
          const source =
            seed[
              data.question_types[i % data.question_types.length] === "multiple"
                ? 1
                : 0
            ];
          return {
            ...source,
            id: next + i,
            category: data.category,
            difficulty: data.difficulty,
            generated_by_nn: true,
            text: source.text + " · " + (i + 1),
          };
        },
      );
      rows.push(...batch);
      return reply(batch, 201);
    }
    if (req.method === "PUT") {
      if (index < 0) return reply({}, 404);
      rows[index] = { ...rows[index], ...data };
      return reply(rows[index]);
    }
    const created = { ...data, id: next, generated_by_nn: false };
    rows.push(created);
    return reply(created, 201);
  });
  return true;
}

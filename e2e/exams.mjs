const moduleInfo = { id: 72, course_id: 71, title: "Астрономия", position: 1 };
const rules = {
  max_attempts: 2,
  sample_size: 1,
  shuffle_questions: true,
  shuffle_options: true,
  opens_at: null,
  closes_at: "2032-06-01T12:00:00Z",
  correct_answers: "after_close",
  hints: "never",
  mistakes: "after_close",
};
const test = {
  id: 74,
  title: "Солнечная система",
  num_questions: 1,
  time_limit_seconds: 900,
  pass_threshold: 70,
  rules,
};
const material = {
  id: 73,
  module: moduleInfo,
  module_id: 72,
  type: "text",
  position: 1,
  title: test.title,
  has_tests: true,
  tests: [test],
  files: [],
};
const question = {
  id: 75,
  type: "single",
  position: 1,
  text: "Какая планета ближе всего к Солнцу?",
  hint_text: null,
  options: [
    { id: 77, content: "Венера" },
    { id: 76, content: "Меркурий" },
  ],
};
const root = "/api/students/my-courses/71/modules/72";
const teacher = "/api/teacher/courses/71/modules/72";
const path = root + "/materials/73/tests/74";
const edit = "/api/test/courses/71/modules/72/materials/73/tests/74";
export function examFixture(req, res, url, send) {
  const reply = (body, status = 200) => {
    send(status, body);
    return true;
  };
  if (
    [
      "/api/exam-session",
      "/api/exam-teacher",
      "/api/exam-short",
      "/api/exam-open",
      "/api/exam-lost",
      "/api/exam-late",
    ].includes(url)
  ) {
    const staff = url.endsWith("teacher");
    res.writeHead(302, {
      "Set-Cookie": [
        "access_token=" + (staff ? "documents-teacher" : "access_token-test"),
        "refresh_token=refresh_token-test",
        "role=" + (staff ? 2 : 1),
        "exam=preview",
        "scenario=" + url.split("-").pop(),
      ].map((c) => c + "; Path=/; SameSite=Lax"),
      Location: "/catalog/courses/71/72/73" + (staff ? "" : "/74"),
    });
    res.end();
    return true;
  }
  if (url === root || url === teacher)
    return reply({ ...moduleInfo, materials: [material] });
  if (url === teacher + "/materials/73" || url === root + "/materials/73")
    return reply(material);
  if (url === edit || url.startsWith(edit + "/")) {
    if (req.headers.authorization !== "Bearer documents-teacher")
      return reply({ detail: "Нет доступа" }, 403);
    if (url === edit && req.method === "PUT") {
      let data = "";
      req.on("data", (chunk) => {
        data += chunk;
      });
      req.on("end", () => {
        try {
          const update = JSON.parse(data);
          res.setHeader(
            "Set-Cookie",
            "examSettings=" + encodeURIComponent(data) + "; Path=/",
          );
          reply({ ...test, ...update });
        } catch {
          reply({ detail: "Некорректные настройки" }, 400);
        }
      });
      return true;
    }
    const saved = req.headers.cookie?.match(/examSettings=([^;]+)/)?.[1];
    return reply({
      ...test,
      ...(saved ? JSON.parse(decodeURIComponent(saved)) : {}),
      status: "published",
      questions: [
        {
          ...question,
          options: question.options.map((o) => ({
            ...o,
            is_correct: o.id === 76,
          })),
        },
      ],
    });
  }
  if (url === path + "9") return reply({ detail: "Нет доступа" }, 403);
  const active = req.headers.cookie?.includes("exam=active");
  const finished = req.headers.cookie?.includes("exam=done");
  const selected = Number(req.headers.cookie?.match(/exam=done(76|77)/)?.[1]);
  const passed = selected === 76;
  const score = passed ? 100 : 0;
  const open = req.headers.cookie?.includes("scenario=open");
  const short = req.headers.cookie?.includes("scenario=short");
  const fixedClose =
    short && Number(req.headers.cookie?.match(/examClose=(\d+)/)?.[1]);
  const deadline =
    Number(req.headers.cookie?.match(/exam=active(\d+)/)?.[1]) ||
    fixedClose ||
    Date.now() + (short ? 12000 : 900000);
  if (short && !fixedClose && url === path)
    res.setHeader("Set-Cookie", "examClose=" + deadline + "; Path=/");
  const attempt = {
    id: 78,
    test_id: 74,
    attempt_number: 1,
    started_at: new Date().toISOString(),
    finished_at: null,
    deadline_at: new Date(deadline).toISOString(),
  };
  if (url === path)
    return reply({
      ...test,
      ...(open
        ? {
            rules: {
              ...rules,
              hints: "immediate",
              correct_answers: "after_finish",
              mistakes: "after_finish",
            },
          }
        : {}),
      ...(short
        ? {
            time_limit_seconds: null,
            rules: { ...rules, closes_at: attempt.deadline_at },
          }
        : {}),
      attempt_id: active ? 78 : null,
      deadline_at: active ? attempt.deadline_at : null,
      questions: active
        ? [
            {
              ...question,
              hint_text: open ? "Это самая маленькая планета." : null,
            },
          ]
        : [],
    });
  if (url === path + "/attempts")
    return reply(
      finished
        ? [
            {
              ...attempt,
              finished_at: attempt.started_at,
              score,
              passed,
            },
          ]
        : active
          ? [attempt]
          : [],
    );
  if (url === path + "/start" && req.method === "POST") {
    if (Date.now() >= deadline)
      return reply({ detail: "Приём ответов завершён" }, 409);
    res.setHeader("Set-Cookie", "exam=active" + deadline + "; Path=/");
    return reply(attempt);
  }
  if (
    url === path + "/attempts/78/submit" ||
    url === path + "/attempts/78/submit-with-feedback"
  ) {
    let data = "";
    req.on("data", (chunk) => {
      data += chunk;
    });
    req.on("end", () => {
      try {
        const { answers } = JSON.parse(data);
        const choice = answers[0].answer.selected_option_ids;
        if (
          !active ||
          answers.length !== 1 ||
          answers[0].question_id !== 75 ||
          choice.length !== 1 ||
          ![76, 77].includes(choice[0])
        )
          return reply({ detail: "Проверьте ответ" }, 400);
        if (
          Date.now() >= deadline ||
          req.headers.cookie?.includes("scenario=late")
        ) {
          res.setHeader("Set-Cookie", "exam=done; Path=/");
          return reply({ detail: "Время попытки истекло" }, 409);
        }
        res.setHeader("Set-Cookie", "exam=done" + choice[0] + "; Path=/");
        if (req.headers.cookie?.includes("scenario=lost"))
          return reply({ detail: "Gateway timeout" }, 504);
        reply({
          ...attempt,
          finished_at: new Date().toISOString(),
          score: choice[0] === 76 ? 100 : 0,
          passed: choice[0] === 76,
        });
      } catch {
        reply({ detail: "Проверьте ответ" }, 400);
      }
    });
    return true;
  }
  if (url === "/api/students/test-attempts/78/result" && !finished)
    return reply({ detail: "Попытка не завершена" }, 403);
  if (url === "/api/students/test-attempts/78/result")
    return reply({
      attempt_id: 78,
      test_id: 74,
      test_title: test.title,
      attempt_number: 1,
      score,
      passed,
      questions_results: [
        {
          question_id: 75,
          question_text: question.text,
          options: question.options,
          student_answer: selected ? { selected_option_ids: [selected] } : null,
          is_correct: open ? passed : null,
          correct_option_ids: open ? [76] : null,
          hint_text: null,
          partial_score: open ? score : null,
        },
      ],
    });
  return false;
}

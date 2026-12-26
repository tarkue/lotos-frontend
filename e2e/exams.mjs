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
      "/api/exam-mixed",
      "/api/exam-closed",
      "/api/exam-long",
      "/api/exam-lesson",
      "/api/exam-empty",
      "/api/exam-denied",
    ].includes(url)
  ) {
    const staff = url.endsWith("teacher");
    res.writeHead(302, {
      "Set-Cookie": [
        "access_token=" + (staff ? "documents-teacher" : "access_token-test"),
        "refresh_token=refresh_token-test",
        "role=" + (staff ? 2 : 1),
        "exam=preview",
        "examHistory=; Max-Age=0",
        "examQuestion=; Max-Age=0",
        "examSettings=; Max-Age=0",
        "examClose=; Max-Age=0",
        "scenario=" + url.split("-").pop(),
      ].map((c) => c + "; Path=/; SameSite=Lax"),
      Location:
        "/catalog/courses/71/72/73" +
        (staff || url.endsWith("lesson") ? "" : "/74"),
    });
    res.end();
    return true;
  }
  if (req.method === "GET" && url === "/api/courses/71/theme")
    return reply({
      course_id: 71,
      schema_version: 1,
      palette: { primary: "#1D4ED8", background: "#FFFFFF", accent: "#7E22CE" },
      text_colors: {
        primary: "#FFFFFF",
        background: "#000000",
        accent: "#FFFFFF",
      },
      logo_file_id: null,
      logo_url: null,
      updated_at: null,
      updated_by: null,
      is_default: true,
    });
  if (
    url === "/api/users/profile" &&
    req.headers.authorization === "Bearer exam-unavailable"
  )
    return reply({
      id: 1,
      role_id: 1,
      first_name: "Анна",
      last_name: "Лотова",
      email: "anna@example.test",
      created_at: "2026-01-01T00:00:00Z",
    });
  const enrolled = [
    "/api/students/my-courses/71",
    root,
    root + "/materials/73",
  ].includes(url);
  const managed = [
    "/api/teacher/courses/71",
    teacher,
    teacher + "/materials/73",
  ].includes(url);
  if (req.method === "GET" && (enrolled || managed)) {
    if (url === root && req.headers.authorization === "Bearer exam-unavailable")
      return reply({ detail: "Service unavailable" }, 503);
    const token = enrolled ? "access_token-test" : "documents-teacher";
    if (!req.headers.authorization)
      return reply({ detail: "Not authenticated" }, 401);
    if (req.headers.authorization !== "Bearer " + token)
      return reply({ detail: "Нет доступа" }, 403);
    if (url.endsWith("/materials/73"))
      return reply({
        ...material,
        content_url: null,
        text_content: null,
        transcript: null,
        ...(enrolled && { is_completed: false, completed_at: null }),
      });
    const lesson = {
      id: material.id,
      title: material.title,
      type: material.type,
      position: material.position,
    };
    const progress = { completed_materials: 0, total_materials: 1 };
    const moduleData = enrolled
      ? {
          ...progress,
          progress_percentage: 0,
          materials: [
            {
              ...lesson,
              is_completed: false,
              has_tests: true,
              is_locked: false,
            },
          ],
        }
      : {
          materials: [
            {
              ...lesson,
              module_id: moduleInfo.id,
              content_url: null,
              text_content: null,
              transcript: null,
              files: [],
            },
          ],
        };
    if (url === root || url === teacher)
      return reply({ ...moduleInfo, ...moduleData });
    return reply({
      id: 71,
      title: "Основы астрономии",
      description: "Планеты и звёзды",
      created_at: "2026-01-01T00:00:00Z",
      img_url: null,
      creator: null,
      modules: [{ ...moduleInfo, ...moduleData }],
      ...(enrolled && { ...progress, overall_progress: 0 }),
    });
  }
  if (url === edit || url.startsWith(edit + "/")) {
    if (req.headers.authorization !== "Bearer documents-teacher")
      return reply({ detail: "Нет доступа" }, 403);
    const updateQuestion = url === edit + "/questions/75";
    if (url !== edit && !updateQuestion)
      return reply({ detail: "Question not found" }, 404);
    const savedQuestion =
      req.headers.cookie?.match(/examQuestion=([^;]+)/)?.[1];
    const current = savedQuestion
      ? JSON.parse(decodeURIComponent(savedQuestion))
      : {
          ...question,
          test_id: 74,
          options: question.options.map((o) => ({
            ...o,
            question_id: 75,
            is_correct: o.id === 76,
          })),
        };
    if (req.method === "PUT") {
      let data = "";
      req.on("data", (chunk) => {
        data += chunk;
      });
      req.on("end", () => {
        try {
          const update = JSON.parse(data);
          if (updateQuestion) {
            const { option_updates: options, ...changes } = update;
            if (options != null) {
              const ids = new Set(options.map((o) => o.id));
              if (
                ids.size !== options.length ||
                ids.size !== current.options.length ||
                current.options.some((o) => !ids.has(o.id))
              )
                return reply(
                  {
                    detail:
                      "Answer options have changed. Reload the question before editing.",
                  },
                  409,
                );
              const correct = options.filter((o) => o.is_correct).length;
              const type = changes.type ?? current.type;
              if (
                (type === "single" && correct !== 1) ||
                (type === "multiple" && correct < 1)
              )
                return reply(
                  {
                    detail:
                      "Select the correct answer(s) for this question type.",
                  },
                  400,
                );
            }
            const updated = {
              ...current,
              ...changes,
              options: current.options.map((o) => ({
                ...o,
                ...options?.find((item) => item.id === o.id),
              })),
            };
            res.setHeader(
              "Set-Cookie",
              "examQuestion=" +
                encodeURIComponent(JSON.stringify(updated)) +
                "; Path=/",
            );
            return reply(updated);
          }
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
    if (updateQuestion || req.method !== "GET")
      return reply({ detail: "Method not allowed" }, 405);
    const saved = req.headers.cookie?.match(/examSettings=([^;]+)/)?.[1];
    return reply({
      ...test,
      ...(saved ? JSON.parse(decodeURIComponent(saved)) : {}),
      status: "published",
      questions: [current],
    });
  }
  if (
    !url.startsWith(path) &&
    !/^\/api\/students\/test-attempts\/(78|88)\/result$/.test(url)
  )
    return false;
  const cookies = Object.fromEntries(
    (req.headers.cookie ?? "").split("; ").map((pair) => pair.split("=")),
  );
  const scenario = cookies.scenario;
  if (
    url === path + "9" ||
    scenario === "denied" ||
    req.headers.authorization !== "Bearer access_token-test"
  )
    return reply({ detail: "Нет доступа" }, 403);

  const closed = scenario === "closed";
  const mixed = scenario === "mixed" || scenario === "long";
  const short = scenario === "short";
  const open = ["open", "lesson", "mixed", "long"].includes(scenario);
  const close = Number(cookies.examClose) || Date.now() + 12000;
  if (short && !cookies.examClose && url === path)
    res.setHeader("Set-Cookie", "examClose=" + close + "; Path=/");
  const questions = [
    { ...question, hint_text: open ? "Это самая маленькая планета." : null },
  ];
  if (mixed)
    questions.push(
      {
        id: 82,
        type: "text",
        position: 2,
        text: "Как называется спутник Земли?",
        hint_text: null,
        options: [],
      },
      {
        id: 79,
        type: "multiple",
        position: 3,
        text: "Какие планеты относятся к газовым гигантам?",
        hint_text: null,
        options: [
          { id: 81, content: "Юпитер" },
          { id: 83, content: "Земля" },
          { id: 80, content: "Сатурн" },
        ],
      },
    );
  const title =
    scenario === "long"
      ? "Солнечная система и " + "планеты".repeat(30)
      : test.title;
  if (scenario === "long")
    questions[0].options = [
      { id: 77, content: "Венера".repeat(45) },
      question.options[1],
    ];
  const history = closed
    ? [{ id: 78, choice: 77, score: 0, ended: Date.now() - 60000 }]
    : cookies.examHistory
      ? JSON.parse(decodeURIComponent(cookies.examHistory))
      : [];
  const active = cookies.exam?.startsWith("active");
  const deadline =
    Number(cookies.exam?.slice(6)) || (short ? close : Date.now() + 900000);
  const currentId = history.length ? 88 : 78;
  const attempt = {
    id: currentId,
    test_id: 74,
    user_id: 1,
    attempt_number: history.length + 1,
    started_at: new Date(deadline - (short ? 12000 : 900000)).toISOString(),
    deadline_at: new Date(deadline).toISOString(),
    finished_at: null,
    score: null,
    passed: null,
    blocked_until: null,
    current_question_id: null,
  };
  const summary = (item) => ({
    id: item.id,
    test_id: 74,
    test_title: title,
    attempt_number: item.id === 78 ? 1 : 2,
    started_at: new Date(item.ended - 60000).toISOString(),
    finished_at: new Date(item.ended).toISOString(),
    deadline_at: new Date(item.deadline ?? item.ended).toISOString(),
    score: item.score,
    passed: item.score >= 70,
  });
  const save = () =>
    res.setHeader("Set-Cookie", [
      "exam=done; Path=/",
      "examHistory=" + encodeURIComponent(JSON.stringify(history)) + "; Path=/",
    ]);
  if (active && Date.now() >= deadline && url === path + "/attempts") {
    history.unshift({ id: currentId, score: 0, ended: deadline });
    save();
  }
  if (url === path + "/attempts")
    return reply([
      ...(active && Date.now() < deadline
        ? [{ ...attempt, test_title: title }]
        : []),
      ...history.map(summary),
    ]);
  if (url === path || url === path + "/start") {
    if (closed || (short && Date.now() >= close))
      return reply({ detail: "Приём ответов завершён" }, 403);
    if (url === path + "/start" && req.method === "POST") {
      if (active)
        return reply(
          {
            detail: "You have an active test attempt. Please finish it first.",
          },
          400,
        );
      if (history.length >= 2)
        return reply({ detail: "Попытки исчерпаны" }, 403);
      res.setHeader("Set-Cookie", "exam=active" + deadline + "; Path=/");
      return reply(attempt, 201);
    }
    return reply({
      ...test,
      title,
      num_questions: scenario === "empty" ? 0 : questions.length,
      time_limit_seconds: short ? null : 900,
      rules: {
        ...rules,
        sample_size: scenario === "empty" ? null : questions.length,
        ...(open
          ? {
              hints: "immediate",
              correct_answers: mixed ? "after_close" : "after_finish",
              mistakes: "after_finish",
            }
          : {}),
        ...(short ? { closes_at: attempt.deadline_at } : {}),
      },
      attempt_id: active ? currentId : null,
      deadline_at: active ? attempt.deadline_at : null,
      questions: active ? questions : [],
    });
  }
  if (
    url === path + "/attempts/" + currentId + "/submit-with-feedback" &&
    req.method === "POST"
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
          answers.length !== questions.length ||
          !questions.every((q, i) => q.id === answers[i].question_id) ||
          choice.length !== 1 ||
          ![76, 77].includes(choice[0])
        )
          return reply({ detail: "Проверьте ответ" }, 400);
        if (Date.now() >= deadline || scenario === "late") {
          history.unshift({
            id: currentId,
            score: 0,
            ended: Date.now(),
            deadline,
          });
          save();
          return reply({ detail: "Время попытки истекло" }, 409);
        }
        const points = answers.map((a, i) => {
          if (i === 0) return choice[0] === 76 ? 100 : 0;
          if (i === 1) return 0;
          const selected = a.answer.selected_option_ids;
          return Math.max(
            0,
            selected.filter((id) => [80, 81].includes(id)).length * 50 -
              (selected.includes(83) ? 25 : 0),
          );
        });
        const score = Math.round(
          points.reduce((sum, point) => sum + point, 0) / points.length,
        );
        const item = {
          id: currentId,
          answers,
          score,
          points,
          ended: Date.now(),
          deadline,
        };
        history.unshift(item);
        save();
        if (scenario === "lost")
          return reply({ detail: "Gateway timeout" }, 504);
        reply({
          ...attempt,
          ...summary(item),
          blocked: false,
          consecutive_fails: score >= 70 ? 0 : 1,
          feedback_text: null,
          message: score >= 70 ? "Тест успешно пройден" : "Тест не пройден",
        });
      } catch {
        reply({ detail: "Проверьте ответ" }, 400);
      }
    });
    return true;
  }
  const item = history.find(
    (a) => url === "/api/students/test-attempts/" + a.id + "/result",
  );
  if (!item)
    return active && url.endsWith("/" + currentId + "/result")
      ? reply({ detail: "Test not finished yet" }, 400)
      : reply({ detail: "Нет доступа" }, 403);
  return reply({
    ...summary(item),
    attempt_id: item.id,
    total_questions: questions.length,
    questions_results: questions.map((q, i) => {
      const answer = item.answers?.[i];
      const points = item.points?.[i] ?? 0;
      return {
        question_id: q.id,
        question_text: q.text,
        options: q.options,
        student_answer:
          answer?.answer ??
          (item.choice ? { selected_option_ids: [item.choice] } : null),
        hint_used: answer?.hint_used ?? false,
        is_correct: open || closed ? points === 100 : null,
        correct_option_ids: closed || (open && !mixed) ? [76] : null,
        hint_text: open && points !== 100 ? q.hint_text : null,
        partial_score: open || closed ? points : null,
      };
    }),
  });
}

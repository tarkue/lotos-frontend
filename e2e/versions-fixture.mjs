// Dedicated local browser demo, isolated by token and course ID.
export function versionsFixture(req, res, send, pathname) {
  if (pathname === "/api/notifications/unread-count")
    return send(200, { unread: 0 });
  if (pathname === "/api/users/profile")
    return send(200, {
      id: 18,
      role_id: 3,
      first_name: "Анна",
      last_name: "Лотова",
      email: "admin@example.test",
    });
  const content = {
    title: "История архитектуры",
    description: "От античности до модернизма",
    modules: [
      {
        title: "Античность",
        position: 2,
        materials: [
          {
            title: "Греческий храм",
            position: 3,
            type: "text",
            text_content:
              "Дорический, ионический и коринфский ордера отличаются формой колонн и капителей.",
            tests: [],
          },
        ],
      },
    ],
  };
  const revision = Number(
    req.headers.cookie?.match(/(?:^|; *)versions818=(\d{1,6})(?:;|$)/)?.[1] ??
      4,
  );
  const draft = { course_id: 818, revision, content };
  const version = {
    id: 15,
    number: 2,
    created_at: "2026-12-17T10:00:00Z",
    message: "Добавлен раздел об античности",
    restored_from: null,
  };
  const path = pathname.replace("/api/courses/818/", "");
  if (path === "versions") return send(200, [version]);
  if (path === "versions/15") return send(200, content);
  if (path === "draft" && req.method === "GET") return send(200, draft);
  if (path === "draft" && req.method === "PUT") {
    res.setHeader(
      "Set-Cookie",
      "versions818=" +
        (revision + 1) +
        "; Path=/api/courses/818; HttpOnly; SameSite=Strict",
    );
    return send(409, { detail: "The draft changed" });
  }
  return send(404, { detail: "No fixture" });
}

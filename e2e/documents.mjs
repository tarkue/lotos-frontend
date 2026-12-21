// In-memory contract fixture for manual Orca Browser checks on the local E2E server.
export function documentFixture(req, res, path, send) {
  if (path === "/api/documents-qa") {
    res.writeHead(302, {
      "Set-Cookie": [
        "access_token=documents-admin; Path=/",
        "refresh_token=refresh_token-test; Path=/",
        "role=3; Path=/",
      ],
      Location: "/profile/documents",
    });
    return res.end();
  }
  if (req.method !== "GET")
    return send(403, { detail: "Действие недоступно в режиме просмотра" });
  const item = {
    id: 7,
    title: "Согласие на практику",
    description: "Скачайте шаблон, подпишите его и отправьте в формате PDF.",
  };
  const submitted_at = "2026-12-15T11:30:00Z";
  const page = (items) => send(200, { items, total: items.length });
  switch (path) {
    case "/mine":
      return page([
        { ...item, submitted_at: null },
        { ...item, id: 8, title: "Заявление на стипендию", submitted_at },
      ]);
    case "/admin":
      return page([item]);
    case "/admin/groups":
      return send(200, ["РИ-32", "РИ-33, вечерняя"]);
    case "/admin/7/recipients":
      return page([
        {
          student_id: 1,
          first_name: "Ирина",
          last_name: "Соколова",
          group_name: "РИ-32",
          submitted_at,
        },
        {
          student_id: 2,
          first_name: "Александр",
          last_name: "Волков",
          group_name: "РИ-33, вечерняя",
          submitted_at: null,
        },
      ]);
    default:
      return send(403, { detail: "Действие недоступно в режиме просмотра" });
  }
}

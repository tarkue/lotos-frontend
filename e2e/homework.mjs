export function homeworkFixture(req, res, path, send) {
  if (
    [
      "/api/homework-demo",
      "/api/homework-teacher",
      "/api/homework-saved",
    ].includes(path)
  ) {
    const teacher = path.endsWith("teacher");
    res.writeHead(302, {
      "Set-Cookie": [
        `access_token=homework-${teacher ? "teacher" : path.endsWith("saved") ? "saved" : "student"}; Path=/`,
        "refresh_token=refresh_token-test; Path=/",
        `role=${teacher ? 2 : 1}; Path=/`,
      ],
      Location: "/catalog/courses/912/91/901",
    });
    res.end();
    return true;
  }
  const teacher = req.headers.authorization === "Bearer homework-teacher";
  const saved = req.headers.authorization === "Bearer homework-saved";
  if (
    !saved &&
    !teacher &&
    req.headers.authorization !== "Bearer homework-student"
  )
    return false;
  const reply = (data, status = 200) => {
    send(status, data);
    return true;
  };
  if (path === "/api/notifications/unread-count") return reply({ unread: 0 });
  if (path === "/api/users/profile")
    return reply({
      id: 1,
      first_name: "Анна",
      last_name: "Лотова",
      email: "anna@example.test",
      role_id: teacher ? 2 : 1,
      created_at: "2026-01-01T00:00:00Z",
    });
  const runtime = { language: "Python", version: "3.12", profile: "default" };
  if (path === "/api/teacher/code-homework/runtimes" && teacher)
    return reply([runtime]);
  if (!path.includes("/912/modules/91")) return false;
  const material = {
    id: 901,
    module_id: 91,
    title: "Сумма чисел",
    type: "text",
    position: 1,
    files: [],
    text_content: "",
  };
  if (path.endsWith("/91"))
    return reply({
      id: 91,
      course_id: 912,
      title: "Программирование",
      position: 1,
      materials: [material],
    });
  if (path.endsWith("/901")) return reply(material);
  if (path.endsWith("/comments"))
    return reply({ comments: [], total_pages: 1 });
  if (path.endsWith("/homework"))
    return reply([
      {
        id: 92,
        course_id: 912,
        module_id: 91,
        material_id: 901,
        description: saved
          ? "```h5p\nfractions\n```"
          : "Сложите два целых числа и выведите сумму.",
        ...(saved
          ? {
              status: "pending_review",
              can_resubmit: false,
              submission: {
                id: 93,
                assignment_id: 92,
                student_id: 1,
                status: "pending_review",
                text_answer: "print(42)",
                code_results: [{ hidden: false, status: "passed" }],
                files: [],
                updated_at: "2026-12-12T12:00:00Z",
                submitted_at: "2026-12-12T12:00:00Z",
              },
            }
          : {}),
        allowed_formats: ["code"],
        deadline: "2027-01-12T12:00:00Z",
        created_at: "2026-12-12T12:00:00Z",
        code_config: {
          runtime,
          starter: "a, b = map(int, input().split())",
          public: [{ stdin: "2 3", stdout: "5" }],
        },
      },
    ]);
  if (path.endsWith("/submissions"))
    return reply({ submissions: [], total_pages: 1, total: 0 });
  return reply({ detail: "Нет доступа к проверке решения." }, 403);
}

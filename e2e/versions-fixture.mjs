// Local Next demo. Only /courses/818 or the versions-demo token reach this fixture.
const sessions = new Map();
const course = {
  id: 819,
  title: "История архитектуры",
  description: "От античности до модернизма",
  img_url: null,
  created_at: "2026-12-17T10:00:00Z",
};
const content = {
  title: course.title,
  description: course.description,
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

function sample(id) {
  const published = {
    id: 15,
    course_id: id,
    number: 2,
    created_at: course.created_at,
    message: "Добавлен раздел об античности",
    restored_from: null,
    published_by: 18,
  };
  return {
    draft: { course_id: id, revision: 4, content },
    versions: [
      published,
      {
        ...published,
        id: 14,
        number: 1,
        created_at: "2026-12-10T09:00:00Z",
        message: "Задание Lumi",
      },
    ],
    snapshots: new Map([
      [
        15,
        {
          ...content,
          title: "Архитектура античности",
          description: "Храмы и площади",
        },
      ],
    ]),
  };
}

export async function versionsFixture(req, res, send, pathname) {
  if (pathname === "/api/notifications/unread-count")
    return send(200, { unread: 0 });
  if (pathname === "/api/files/storage" && req.method === "GET")
    return send(200, {
      limit_bytes: 12582912,
      available_bytes: 12582912,
      used_bytes: 0,
      reserved_bytes: 0,
      over_quota: false,
    });
  if (pathname === "/api/users/profile")
    return send(200, {
      id: 18,
      role_id: 3,
      first_name: "Анна",
      last_name: "Лотова",
      email: "admin@example.test",
    });
  if (
    [
      "/api/teacher/courses",
      "/api/students/courses",
      "/api/public/courses",
    ].includes(pathname)
  )
    return send(200, {
      courses: [course],
      total_pages: 1,
      page: 1,
      total: 1,
      page_size: 10,
    });
  const members = pathname.match(
    /^\/api\/teacher\/courses\/(?:81[89]|820|822)\/(editors|applications|students)$/,
  );
  if (req.method === "GET" && members)
    return send(200, {
      [members[1]]: [],
      total: 0,
      page: 1,
      page_size: 10,
      total_pages: 0,
    });
  const unit = {
    ...content.modules[0],
    id: 42,
    course_id: 820,
    materials: [
      { ...content.modules[0].materials[0], id: 63, module_id: 42 },
      {
        id: 64,
        module_id: 42,
        title: "Римский форум",
        position: 4,
        type: "text",
        text_content: "Площадь в центре Рима.",
      },
    ],
  };
  const lesson = pathname.match(
    /^\/api\/teacher\/courses\/820\/modules\/42(?:\/materials\/(63|64)(\/homework)?)?$/,
  );
  if (lesson)
    return send(
      200,
      lesson[2]
        ? []
        : lesson[1]
          ? unit.materials.find((item) => item.id === Number(lesson[1]))
          : unit,
    );
  const overview = pathname.match(
    /^\/api\/(?:teacher\/courses|public\/courses|students\/my-courses)\/(81[89]|820|822)$/,
  );
  if (overview?.[1] === "820" && pathname.startsWith("/api/teacher/"))
    return send(200, {
      ...course,
      id: 820,
      modules: [unit],
    });
  if (overview)
    return send(200, { ...course, id: Number(overview[1]), modules: [] });
  const match = pathname.match(/^\/api\/courses\/(81[89]|82[012])\/(.+)$/);
  const create = pathname === "/api/course-drafts" && req.method === "POST";
  if (!match && !create) return send(404, { detail: "No fixture" });
  const id = create ? 822 : Number(match[1]);
  if (id === 821) return send(403, { detail: "Access denied" });
  const path = match?.[2];
  let session = req.headers.cookie?.match(
    /(?:^|; *)versionsDemo=([\w-]+)/,
  )?.[1];
  if (!session) {
    session = crypto.randomUUID();
    res.setHeader(
      "Set-Cookie",
      "versionsDemo=" + session + "; Path=/api; HttpOnly; SameSite=Strict",
    );
  }
  const key = session + ":" + id;
  if (!sessions.has(key)) sessions.set(key, sample(id));
  const state = sessions.get(key);
  const { draft, versions, snapshots } = state;
  if (req.method === "GET") {
    if (id === 820 && (path === "draft" || path === "versions/15")) {
      const { course_id, ...module } = unit;
      const data = {
        ...content,
        schema_version: 1,
        img_url: null,
        theme: null,
        modules: [
          {
            ...module,
            materials: module.materials.map(({ module_id, ...item }) => ({
              ...item,
              content_url: null,
              transcript: null,
              file_ids: [],
              tests: [],
              homework: [],
            })),
          },
        ],
      };
      return send(200, path === "draft" ? { ...draft, content: data } : data);
    }
    if (path === "draft") return send(200, draft);
    if (path === "versions") return send(200, versions);
    if (path === "versions/14")
      return send(500, { detail: "Internal Server Error" });
    const snapshot = snapshots.get(Number(path.split("/")[1]));
    if (snapshot) return send(200, snapshot);
    return send(404, { detail: "No fixture" });
  }
  let raw = "";
  for await (const chunk of req) raw += chunk;
  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return send(422, {});
  }
  if (create) {
    const next = {
      course_id: id,
      revision: 1,
      content: { title: body.title, modules: [] },
    };
    sessions.set(key, { draft: next, versions: [], snapshots: new Map() });
    return send(201, next);
  }
  if (id === 820) return send(500, { detail: "Internal Server Error" });
  if (id === 818 && draft.revision === 4 && path === "draft") draft.revision++;
  if (body.expected_revision !== draft.revision)
    return send(409, { detail: "The draft changed" });
  if (path === "draft" && req.method === "PUT") {
    draft.content = body.content;
    draft.revision++;
    return send(200, draft);
  }
  if (path === "versions/publish" || /^versions\/\d+\/restore$/.test(path)) {
    const restore = Number(path.split("/")[1]) || null;
    if (restore && !snapshots.has(restore)) return send(500, {});
    if (restore) draft.content = snapshots.get(restore);
    const version = {
      id: (versions[0]?.id ?? 15) + 1,
      course_id: id,
      number: (versions[0]?.number ?? 0) + 1,
      message: body.message,
      created_at: new Date().toISOString(),
      restored_from: restore,
      published_by: 18,
    };
    snapshots.set(version.id, draft.content);
    versions.unshift(version);
    draft.revision++;
    return send(201, version);
  }
  if (path === "draft/generate-test")
    return send(502, {
      detail: "AI generation failed or returned invalid data",
    });
  return send(404, { detail: "No fixture" });
}

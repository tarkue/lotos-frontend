import {
  initialSubscription,
  subscriptionView,
} from "../fixtures/organizations.mjs";

const defaults = {
  course_id: 919,
  schema_version: 1,
  palette: { primary: "#1D4ED8", background: "#FFFFFF", accent: "#7E22CE" },
  logo_file_id: null,
  logo_url: null,
  is_default: true,
  updated_at: null,
};
const sessions = new Map();
const card = {
  id: 919,
  title: "Основы композиции",
  description: "Работа с формой и цветом",
  img_url: null,
  created_at: "2026-01-01T00:00:00Z",
};
const course = { ...card, modules: [] };
const secondCourse = { ...course, id: 920, title: "Рисунок и перспектива" };
const access = { teacher: 2, admin: 3, foreign: 2, student: 1 };
const page = { page: 1, page_size: 10, total: 0, total_pages: 0 };
export function themeFixture(req, res, path, send) {
  if (path === "/api/theme-demo") {
    const key = crypto.randomUUID();
    if (sessions.size >= 64) sessions.delete(sessions.keys().next().value);
    const params = new URL(req.url, "http://localhost").searchParams;
    const selected = params.get("role");
    const role = Object.hasOwn(access, selected) ? selected : "teacher";
    const mode = params.get("mode");
    // Server Component requests forward authorization but not the demo cookie.
    const identity =
      mode === "requests" || mode === "spaced"
        ? "requests-" + key
        : mode === "history" && role === "teacher"
          ? "history"
          : mode === "apply" && role === "student"
            ? "student-" + key
            : role;
    sessions.set(key, {
      theme: defaults,
      revision: 3,
      draftTheme: null,
      files: new Map(),
      mode,
      subscription: subscriptionView({
        ...initialSubscription(1),
        plan: mode === "basic" ? "Default" : "Pro",
      }),
    });
    res.writeHead(302, {
      "Set-Cookie": [
        `theme_demo=${key}; Path=/`,
        `access_token=theme-${identity}; Path=/`,
        "refresh_token=refresh_token-test; Path=/",
        `role=${access[role]}; Path=/`,
      ],
      Location:
        params.get("start") === "catalog"
          ? "/catalog/all?q=theme-demo"
          : "/catalog/courses/919/settings/theme",
    });
    res.end();
    return true;
  }
  const state = sessions.get(
    req.headers.cookie?.match(/theme_demo=([^;]+)/)?.[1],
  );
  const reply = (data, status = 200) => {
    send(status, data);
    return true;
  };
  const token = req.headers.authorization;
  const requests = sessions.get(
    token?.match(/^Bearer theme-requests-(.+)$/)?.[1],
  );
  const student = sessions.get(
    token?.match(/^Bearer theme-student-(.+)$/)?.[1],
  );
  const history = token === "Bearer theme-history";
  const role =
    history || requests
      ? "teacher"
      : student
        ? "student"
        : token?.match(/^Bearer theme-(teacher|admin|student|foreign)$/)?.[1];
  const canEdit = role === "teacher" || role === "admin";
  const denied = () => reply({ detail: "Access denied" }, 403);
  if (
    path === "/api/public/courses" &&
    new URL(req.url, "http://localhost").searchParams.get("search") ===
      "theme-demo"
  )
    return reply({ ...page, courses: [card], total: 1, total_pages: 1 });
  if (
    role === "student" &&
    req.method === "GET" &&
    path === "/api/students/courses"
  ) {
    const params = new URL(req.url, "http://localhost").searchParams;
    const search = params.get("search")?.toLowerCase() || "";
    const matches =
      search === "theme-demo" ||
      [card.title, card.description].some((s) =>
        s.toLowerCase().includes(search),
      );
    const current = Number(params.get("page") || 1);
    return reply({
      page: current,
      page_size: Number(params.get("page_size") || 20),
      total: matches ? 1 : 0,
      total_pages: matches ? 1 : 0,
      courses: matches && current === 1 ? [{ ...card, is_enrolled: true }] : [],
    });
  }
  if (
    student &&
    req.method === "POST" &&
    path === "/api/students/courses/921/apply"
  ) {
    student.application = {
      id: 83,
      course: { id: 921 },
      user: { id: 1 },
      status: "pending",
    };
    return reply(student.application, 201);
  }
  if (role === "student" && path === "/api/students/my-courses/921")
    return denied();
  if (role === "student" && path === "/api/students/courses/921")
    return reply({
      ...card,
      id: 921,
      is_enrolled: false,
      application_status: student?.application?.status ?? "rejected",
    });
  if (role && path === "/api/users/profile")
    return reply({
      id: access[role],
      first_name: "Анна",
      last_name: "Лотова",
      email: "anna@example.test",
      role_id: access[role],
      created_at: course.created_at,
    });
  if (role && path === "/api/teacher/courses" && canEdit) {
    const courses = history ? [course, secondCourse] : [course];
    return reply({ ...page, courses, total: courses.length, total_pages: 1 });
  }
  const settings = path.match(
    /^\/api\/teacher\/courses\/(919|920)(?:\/(editors|applications|students))?$/,
  );
  if (requests) {
    if (path === "/api/teacher/courses/919") {
      if (req.method === "PUT") {
        let body = "";
        req.on("data", (chunk) => (body += chunk));
        req.on("end", () => {
          requests.course = { ...course, ...JSON.parse(body) };
          reply(requests.course);
        });
        return true;
      }
      return reply(
        requests.course ??
          (requests.mode === "spaced"
            ? { ...course, title: "  Геометрия  " }
            : course),
      );
    }
    const person = {
      id: 61,
      first_name: "Анна",
      last_name: "Лотова",
      email: "a@example.test",
      group_name: "",
    };
    const rows = (requests.rows ??= [
      { id: 71, user: person, status: "rejected" },
      { id: 72, user: person, status: "pending" },
      {
        id: 73,
        user: { ...person, id: 62, last_name: "Макова" },
        status: "pending",
      },
    ].map((row) => ({ ...row, course: card, applied_at: card.created_at })));
    const list = settings?.[2];
    if (list === "editors") return denied();
    if (list === "applications" || list === "students") {
      const status = new URL(req.url, "http://localhost").searchParams.get(
        "status",
      );
      const data =
        list === "applications"
          ? rows.filter((row) => !status || row.status === status)
          : rows
              .filter((row) => row.status === "approved")
              .map(({ user }) => ({ user, progress: null }));
      return reply({
        ...page,
        [list]: data,
        total: data.length,
        total_pages: data.length ? 1 : 0,
      });
    }
    const decision = path.match(
      /^\/api\/teacher\/applications\/(\d+)\/(approve|reject)$/,
    );
    if (decision && req.method === "POST") {
      const row = rows.find((item) => item.id === Number(decision[1]));
      if (!row || row.status !== "pending")
        return reply(
          { detail: "Application status is already 'rejected'" },
          400,
        );
      row.status = decision[2] === "approve" ? "approved" : "rejected";
      return reply(row);
    }
  }
  if (settings && req.method === "GET") {
    const [, id, list] = settings;
    if (id === "920" && !history) return false;
    if (!canEdit) return denied();
    return reply(
      list ? { ...page, [list]: [] } : id === "920" ? secondCourse : course,
    );
  }
  if (
    path === "/api/students/my-courses/919" &&
    (role === "student" || token === "Bearer access_token-test")
  )
    return reply(course);
  if (!state) return false;
  if (role && path === "/api/organization/subscription")
    return req.method === "GET"
      ? reply(state.subscription)
      : reply({ detail: "Method not allowed" }, 405);
  if (canEdit && path === "/api/files/storage")
    return reply({
      available_bytes: 12582912,
      limit_bytes: 12582912,
      reserved_bytes: 0,
      used_bytes: 0,
      over_quota: false,
    });
  if (path === "/api/organization")
    return reply({
      id: 1,
      name: "Лотос",
      plan: state.subscription.effective_plan,
      features: state.subscription.features,
    });
  const root = "/api/courses/919";
  if (path === root + "/theme") {
    if (req.method === "GET") return reply(state.theme);
    if (!canEdit || state.mode === "denied") return denied();
    if (req.method === "DELETE") return reply((state.theme = defaults));
    if (req.method === "PUT") {
      let body = "";
      req.on("data", (chunk) => (body += chunk));
      req.on("end", () => {
        const data = JSON.parse(body);
        if (
          data.logo_file_id &&
          state.files.get(data.logo_file_id)?.role !== role
        )
          return reply({ detail: "You cannot attach this file" }, 403);
        state.theme = {
          ...defaults,
          ...data,
          is_default: false,
          logo_url: data.logo_file_id ? root + "/theme/logo" : null,
          updated_at: new Date().toISOString(),
        };
        reply(state.theme);
      });
      return true;
    }
    return reply({}, 405);
  }
  if (path === "/api/teacher/files/upload" && req.method === "POST") {
    if (!canEdit) return denied();
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", async () => {
      const form = await new Response(Buffer.concat(chunks), {
        headers: { "Content-Type": req.headers["content-type"] },
      }).formData();
      const file = form.get("file");
      if (file && !/\.(png|jpe?g|webp|gif)$/i.test(file.name))
        return reply({ detail: "File extension is not allowed" }, 400);
      if (!file || !file.size || file.size > 5 * 1024 * 1024)
        return reply({}, 422);
      const bytes = Buffer.from(await file.arrayBuffer());
      const existing = [...state.files].find(
        ([, stored]) => role === stored.role && bytes.equals(stored.bytes),
      );
      const id = existing?.[0] ?? 33 + state.files.size;
      const stored = existing?.[1] ?? {
        role,
        bytes,
        name: file.name,
        type: file.type,
      };
      state.files.set(id, stored);
      reply(
        {
          id,
          original_filename: stored.name,
          file_url: "/api/files/" + id + "/download",
        },
        201,
      );
    });
    return true;
  }
  if (path === root + "/theme/logo") {
    const file = state.files.get(state.theme.logo_file_id);
    if (!file) return reply({ detail: "Course logo not found" }, 404);
    res.writeHead(200, {
      "Content-Type": file.type,
      "X-Content-Type-Options": "nosniff",
    });
    res.end(file.bytes);
    return true;
  }
  if (!path.startsWith(root + "/")) return false;
  if (!canEdit) return denied();
  if (path === root + "/versions" && req.method === "GET")
    return reply(
      state.mode === "empty"
        ? []
        : [
            { id: 17, number: 2, message: "Весенний курс" },
            { id: 12, number: 1, message: "Первая публикация" },
          ].map((v) => ({
            ...v,
            course_id: 919,
            restored_from: null,
            published_by: 3,
            created_at: course.created_at,
          })),
    );
  const draft = () => ({
    course_id: 919,
    revision: state.revision,
    content: {
      schema_version: 1,
      title: course.title,
      description: course.description,
      img_url: course.img_url,
      modules: [],
      theme: state.draftTheme,
    },
  });
  if (path === root + "/draft" && ["GET", "POST"].includes(req.method))
    return reply(draft());
  const version = [17, 12].find(
    (v) => path === root + "/versions/" + v + "/restore-theme",
  );
  if (version && req.method === "POST") {
    if (state.mode === "basic" || state.mode === "denied") return denied();
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      if (JSON.parse(body).expected_revision !== state.revision) {
        send(409, { detail: "The draft changed" });
        return;
      }
      state.draftTheme =
        version === 17
          ? {
              schema_version: 1,
              palette: { ...defaults.palette, primary: "#123456" },
              logo_file_id: null,
            }
          : null;
      state.revision++;
      reply(draft());
    });
    return true;
  }
  return false;
}

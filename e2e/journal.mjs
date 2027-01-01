// Browser QA data is private to each demo login.
import { randomUUID } from "node:crypto";
const demos = new Map();
const course = {
  id: 814,
  title: "География",
  modules: [],
  created_at: "2026-12-01T10:00:00Z",
};
const students = [
  "Ирина Ли",
  "Александр Константинопольский",
  "Вера Орлова",
].map((student_name, i) => ({
  student_id: i + 9,
  student_name,
  is_enrolled: true,
}));
const columns = {
  sessions:
    "id course_id topic starts_at timezone created_by updated_by created_at updated_at deleted_at local_starts_at",
  attendance:
    "id session_id student_id status marked_by marked_at student_name topic starts_at_utc local_starts_at timezone session_deleted",
  grades:
    "id course_id student_id session_id value comment updated_by created_at updated_at deleted_at student_name topic session_deleted",
};
function cell(value) {
  const text = String(value ?? "");
  const prefix = /^[\t\r\n]|^\s*[=+@-]/.test(text) ? "'" : "";
  return '"' + prefix + text.replaceAll('"', '""') + '"';
}
function renderCsv(data, kind) {
  const header = columns[kind].split(" ");
  const lines = data[kind].map((row) => {
    const session =
      kind === "sessions"
        ? row
        : data.sessions.find((s) => s.id === row.session_id);
    const student = students.find((s) => s.student_id === row.student_id);
    const record = {
      course_id: course.id,
      ...row,
      student_name: student?.student_name,
      topic: session?.topic,
      timezone: session?.timezone,
      starts_at_utc: session?.starts_at,
      local_starts_at: session?.local_starts_at,
      session_deleted: session?.deleted_at ? "True" : "False",
    };
    return header.map((name) => record[name]);
  });
  return (
    "\uFEFF" +
    [header, ...lines].map((line) => line.map(cell).join(",")).join("\r\n") +
    "\r\n"
  );
}
function initial() {
  return {
    sessions: ["Океаны Земли", "Климат и природные зоны"].map((topic, i) => ({
      id: i + 1,
      topic,
      timezone: "Asia/Yekaterinburg",
      local_starts_at: "2026-12-2" + (2 - i) + "T15:00:00+05:00",
      starts_at: "2026-12-2" + (2 - i) + "T10:00:00Z",
    })),
    grades: [
      {
        id: 3,
        student_id: 10,
        session_id: 1,
        value: 92,
        comment: "Контурная карта",
      },
    ],
    attendance: [{ id: 4, session_id: 1, student_id: 10, status: "late" }],
    history: [
      {
        id: 5,
        record_id: 3,
        entity_type: "grade",
        action: "create",
        actor_id: 1,
        changed_at: "2026-12-22T11:00:00Z",
        before: null,
        after: { value: 92, student_id: 10, session_id: 1 },
      },
    ],
    next: 6,
  };
}
export function journalFixture(req, res, path, send) {
  const params = new URL(req.url, "http://localhost").searchParams;
  if (path === "/api/journal-demo") {
    const id = randomUUID();
    if (demos.size >= 50) demos.delete(demos.keys().next().value);
    demos.set(id, { ...initial(), state: params.get("state") });
    res.writeHead(302, {
      Location: params.has("course")
        ? "/catalog/courses/814"
        : "/catalog/journal/814",
      "Set-Cookie": [
        "access_token=journal-" + id,
        "refresh_token=demo",
        "role=2",
      ].map((c) => c + "; Path=/; SameSite=Lax"),
    });
    res.end();
    return true;
  }
  const data = demos.get(
    req.headers.authorization?.match(/^Bearer journal-(.+)$/)?.[1],
  );
  if (!data) return false;
  const reply = (body, status = 200) => {
    send(status, body);
    return true;
  };
  if (path === "/api/users/profile")
    return reply({
      id: 1,
      first_name: "Анна",
      last_name: "Лотова",
      email: "anna@example.test",
      role_id: 2,
      created_at: course.created_at,
    });
  const page = { total: 1, page: 1, page_size: 20, total_pages: 1 };
  if (path === "/api/teacher/courses")
    return reply({ ...page, courses: [course] });
  if (path === "/api/teacher/courses/814") return reply(course);
  if (path === "/api/teacher/courses/814/progress")
    return reply({ ...page, students: [] });
  if (path === "/api/notifications/unread-count") return reply({ unread: 0 });
  const root = "/api/courses/814/journal/";
  if (!path.startsWith(root)) return false;
  if (data.state === "denied") return reply({}, 403);
  if (data.state === "error") {
    data.state = null;
    return reply({}, 500);
  }
  if (data.state === "empty") {
    data.sessions = [];
    data.attendance = [];
    data.grades = [];
    data.history = [];
    data.state = null;
  }
  const [resource, key, roster, student] = path.slice(root.length).split("/");
  const kind = roster || resource;
  const rows = kind === "students" ? students : data[kind];
  if (kind === "export") {
    const selected = params.get("kind");
    if (!Object.hasOwn(columns, selected)) return reply({}, 422);
    res.writeHead(200, { "Content-Type": "text/csv;charset=utf-8" });
    res.end(renderCsv(data, selected));
    return true;
  }
  if (!Array.isArray(rows)) return reply({}, 404);
  const session_id = Number(key);
  if (req.method === "GET") {
    let items =
      kind === "sessions" && params.get("include_deleted") !== "true"
        ? rows.filter((r) => !r.deleted_at)
        : rows;
    if (kind === "grades" && params.has("session_id"))
      items = items.filter((r) => r.session_id === Number(params.get("session_id")));
    if (roster)
      items = students.map((s) => ({
        ...s,
        status:
          rows.find(
            (r) => r.session_id === session_id && r.student_id === s.student_id,
          )?.status ?? null,
      }));
    if (kind === "sessions" && params.has("starts_from"))
      items = items.filter(
        (r) =>
          Date.parse(r.starts_at) >= Date.parse(params.get("starts_from")) &&
          Date.parse(r.starts_at) < Date.parse(params.get("starts_before")),
      );
    return reply({ ...page, items, total: items.length });
  }
  let body = "";
  req.on("data", (part) => (body += part));
  req.on("end", () => {
    const input = JSON.parse(body || "{}");
    const activeSession = (id) =>
      data.sessions.some((s) => s.id === id && !s.deleted_at);
    if (
      (resource === "sessions" && key && !activeSession(session_id)) ||
      (kind === "grades" &&
        input.session_id &&
        !activeSession(input.session_id))
    )
      return reply({}, 404);
    function change(old, fields) {
      const after = fields
        ? { id: old?.id ?? data.next++, ...old, ...fields }
        : null;
      if (old) rows.splice(rows.indexOf(old), 1);
      if (after) rows.unshift(after);
      data.history.unshift({
        id: data.next++,
        actor_id: 1,
        record_id: (after ?? old).id,
        changed_at: new Date().toISOString(),
        entity_type: roster
          ? "attendance"
          : resource === "grades"
            ? "grade"
            : "session",
        action: !old
          ? "create"
          : after && !after.deleted_at
            ? "update"
            : "delete",
        before: old ?? null,
        after,
      });
      return after;
    }
    if (req.method === "PUT") {
      for (const entry of input.entries)
        change(
          rows.find(
            (r) =>
              r.session_id === session_id && r.student_id === entry.student_id,
          ),
          { ...entry, session_id },
        );
      return reply({ session_id, changed_count: input.entries.length });
    }
    const old = rows.find((r) =>
      roster
        ? r.session_id === session_id && r.student_id === Number(student)
        : r.id === Number(key),
    );
    if (!old && req.method !== "POST") return reply({}, 404);
    if (kind === "sessions" && req.method === "DELETE")
      return reply(change(old, { deleted_at: new Date().toISOString() }));
    reply(
      change(old, req.method === "DELETE" ? null : input) ?? {
        message: "Deleted",
      },
      old ? 200 : 201,
    );
  });
  return true;
}

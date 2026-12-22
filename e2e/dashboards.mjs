// @ts-check
const courses = [41, 42].map((course_id, i) => ({
  course_id,
  title: i
    ? "Алгебра и начала математического анализа"
    : "Основы графического дизайна",
  enrolled: 20,
  finished: 8,
  completion_percent: 40,
  completed_materials: 7,
  assigned_materials: 10,
  progress_percent: 70,
  average_grade: 85,
  attendance_percent: 90,
}));
/**
 * @param {string} view
 * @param {"day"|"week"|"month"} [bucket]
 * @param {string|null} [course]
 * @returns {import("../src/pages/dashboards").Dashboard}
 */
export function dashboard(view, bucket = "day", course, empty = false) {
  const list = empty
    ? []
    : courses.filter((c) => !course || String(c.course_id) === course);
  const academic = {
    courses: list,
    bucket,
    timezone: "Asia/Yekaterinburg",
    progress_percent: empty ? null : 70,
    average_grade: empty ? null : 85,
    average_test_score: null,
    attendance_percent: empty ? null : 90,
    marked_sessions: empty ? 0 : 10,
    timeline: Array.from({ length: bucket === "day" ? 30 : 12 }, (_, i) => ({
      period: new Date(
        Date.UTC(
          2026,
          bucket === "month" ? i : 0,
          1 + i * (bucket === "month" ? 0 : bucket === "week" ? 7 : 1),
        ),
      )
        .toISOString()
        .slice(0, 10),
      active_students: empty ? 0 : view === "teacher" ? i + 2 : i % 2,
      average_test_score: !empty && i % 2 ? 80 : null,
      average_grade: !empty && i % 2 ? 65 + i : null,
    })),
  };
  const material = {
    course_id: list[0]?.course_id ?? 41,
    material_id: 1,
    title: "Композиция и цвет",
  };
  const time = "2026-12-24T10:00:00Z";
  const task = {
    ...material,
    entity_id: 2,
    kind: /** @type {const} */ ("homework"),
    due_at: time,
    revision_required: false,
    exhausted: false,
  };
  const person = {
    course_id: material.course_id,
    user_id: 3,
    full_name: "Ирина Орлова",
  };
  const work = {
    ...person,
    ...material,
    assignment_id: 1,
    deadline: time,
    submitted_at: null,
    submission_id: null,
  };
  if (view === "organization")
    return {
      tenant_id: 1,
      students: empty ? 0 : 120,
      teachers: empty ? 0 : 9,
      courses: empty ? 0 : 3,
      published_courses: empty ? 0 : 2,
      popular_courses: list,
      completion_percent: empty ? null : 40,
      ai_usage: {
        tests: empty ? 0 : 10,
        bank_generations: empty ? 0 : 3,
        feedback: empty ? 0 : 6,
        summaries: empty ? 0 : 2,
        summary_requests: empty ? 0 : 4,
      },
      plan: "Pro",
      effective_plan: "Pro",
      subscription_status: "active",
      features: { lecture_summaries: true, theme_versions: true },
      storage: {
        used_bytes: empty ? 0 : 120000,
        reserved_bytes: empty ? 0 : 10000,
        available_bytes: empty ? 1000000 : 870000,
        limit_bytes: 1000000,
        over_quota: false,
      },
    };
  if (view === "teacher" && empty)
    return {
      ...academic,
      students: 0,
      groups: [],
      behind_count: 0,
      behind: [],
      pending_count: 0,
      pending: [],
      overdue_count: 0,
      overdue: [],
      possible_stops: [],
      grade_distribution: [],
    };
  if (view === "teacher")
    return {
      ...academic,
      students: 20,
      groups: [
        {
          group_name: "А-1",
          students: 20,
          progress_percent: 70,
          average_grade: 85,
          attendance_percent: 90,
        },
      ],
      behind_count: 1,
      behind: [
        {
          ...person,
          group_name: "А-1",
          progress_percent: 20,
          group_percent: 70,
        },
      ],
      pending_count: 1,
      pending: [{ ...work, submitted_at: time, submission_id: 3 }],
      overdue_count: 1,
      overdue: [{ ...work, title: "Перспектива" }],
      possible_stops: [{ ...material, students: 2 }],
      grade_distribution: Array.from({ length: 10 }, (_, i) => ({
        low: i * 10,
        high: i === 9 ? 100 : i * 10 + 9,
        count: i,
      })),
    };
  return {
    ...academic,
    debts: empty
      ? []
      : [
          { ...task, due_at: null, revision_required: true },
          {
            ...task,
            entity_id: 3,
            kind: "test",
            title: "Основы типографики",
            exhausted: true,
          },
        ],
    deadlines: empty ? [] : [{ ...task, title: "Итоговая работа" }],
    upcoming_sessions: empty
      ? []
      : [
          {
            course_id: material.course_id,
            session_id: 1,
            topic: "Практикум",
            starts_at: time,
            timezone: "Asia/Yekaterinburg",
          },
        ],
    topics: empty
      ? []
      : [{ ...material, tests: 2, best_score_average: 85, level: "strong" }],
  };
}
export function overQuotaDashboard() {
  const data = dashboard("organization");
  if (!("storage" in data)) throw Error("Expected organization");
  return {
    ...data,
    storage: {
      ...data.storage,
      over_quota: true,
      available_bytes: 0,
      used_bytes: 1100000,
    },
  };
}
/**
 * @param {import("node:http").IncomingMessage} req
 * @param {import("node:http").ServerResponse} res
 * @param {string} pathname
 * @param {(status:number, data:unknown)=>void} send
 */
export function dashboardFixture(req, res, pathname, send) {
  const params = new URL(req.url || "/", "http://localhost").searchParams;
  const tokens = ["access_token-test", "documents-teacher", "documents-admin"];
  if (pathname === "/api/dashboard-qa") {
    const role = Number(params.get("role") || 1);
    res.writeHead(302, {
      Location: "/dashboards",
      "Set-Cookie": [
        "access_token=" + tokens[role - 1],
        "refresh_token=demo",
        "role=" + role,
        "dash_state=" +
          (params.get("state") === "error"
            ? "error"
            : params.get("state") === "empty"
              ? "empty"
              : "ok"),
      ].map((c) => c + "; Path=/; SameSite=Lax"),
    });
    res.end();
    return true;
  }
  if (!pathname.startsWith("/api/dashboards/")) return false;
  const view = pathname.split("/").pop() || "";
  const bucket = params.get("bucket");
  if (
    req.headers.authorization !==
    "Bearer " + tokens[["student", "teacher", "organization"].indexOf(view)]
  )
    send(403, {});
  else if (req.headers.cookie?.includes("dash_state=error")) send(503, {});
  else
    send(
      200,
      dashboard(
        view,
        bucket === "week" || bucket === "month" ? bucket : "day",
        params.get("course_id"),
        !!req.headers.cookie?.includes("dash_state=empty"),
      ),
    );
  return true;
}

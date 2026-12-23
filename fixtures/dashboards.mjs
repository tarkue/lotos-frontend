// @ts-check
export const courses = [41, 42].map((course_id, i) => ({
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
    courses:
      view === "student"
        ? list.map((c) => ({
            ...c,
            enrolled: 1,
            finished: 0,
            completion_percent: 0,
          }))
        : list,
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
      active_students: empty ? 0 : view === "teacher" ? (i % 19) + 2 : i % 2,
      average_test_score: !empty && i % 2 ? 80 : null,
      average_grade: !empty && i % 2 ? 65 + i : null,
    })),
  };
  const material = {
    course_id: list[0]?.course_id ?? 41,
    material_id: 1,
    title: course === "42" ? "Квадратные уравнения" : "Композиция и цвет",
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
  const distribution = Array.from({ length: 10 }, (_, i) => ({
    low: i * 10,
    high: i === 9 ? 100 : i * 10 + 9,
    count: empty ? 0 : i,
  }));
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
      grade_distribution: distribution,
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
      grade_distribution: distribution,
    };
  return {
    ...academic,
    debts: list.flatMap(({ course_id }) => {
      const algebra = course_id === 42;
      const base = { ...task, course_id, material_id: algebra ? 2 : 1 };
      return [
        {
          ...base,
          entity_id: algebra ? 5 : 2,
          title: algebra ? "Квадратные уравнения" : "Композиция и цвет",
          due_at: null,
          revision_required: true,
        },
        {
          ...base,
          entity_id: algebra ? 6 : 3,
          kind: /** @type {const} */ ("test"),
          title: algebra ? "Свойства функций" : "Основы типографики",
          exhausted: true,
        },
      ];
    }),
    deadlines: empty
      ? []
      : [{ ...task, entity_id: 4, title: "Итоговая работа" }],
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

/** @param {Array<{period:string}>} timeline */
export function inactiveTimeline(timeline) {
  return timeline.map(({ period }) => ({
    period,
    active_students: 0,
    average_grade: null,
    average_test_score: null,
  }));
}

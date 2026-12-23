// @ts-check
import { courses, dashboard } from "../fixtures/dashboards.mjs";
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
  const match = pathname.match(
    /^\/api\/(students\/my-courses|teacher\/courses)\/(41|42)$/,
  );
  if (match && req.method === "GET") {
    const token = tokens.findIndex(
      (t) => req.headers.authorization === "Bearer " + t,
    );
    if (token < 0 || (match[1] === "students/my-courses") !== (token === 0))
      return false;
    const course = courses.find((c) => c.course_id === Number(match[2]));
    if (!course) return false;
    send(200, {
      id: course.course_id,
      title: course.title,
      description: "Учебный курс",
      modules: [],
      created_at: "2026-01-01T00:00:00Z",
      ...(token === 0
        ? {
            overall_progress: course.progress_percent,
            completed_materials: course.completed_materials,
            total_materials: course.assigned_materials,
          }
        : {}),
    });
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

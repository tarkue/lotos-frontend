import { journalFixture } from "./journal.mjs";
import { dashboardFixture } from "./dashboards.mjs";
import { organizations } from "./organizations.mjs";
import { themeFixture } from "./theme.mjs";
import { bankFixture } from "./bank.mjs";
import { examFixture } from "./exams.mjs";
import { homeworkFixture } from "./homework.mjs";
import { mediaFixture } from "./media.mjs";
import { documentFixture } from "./documents.mjs";
import { versionsFixture } from "./versions-fixture.mjs";
// Local contract fixtures for both browser and Server Component requests.
import { createServer } from "node:http";
import { filesFixture } from "./files-fixture.mjs";
import next from "next";

const hostname = "127.0.0.1";
const port = Number(process.env.PORT || 3411);
process.env.LOTOS_E2E = "1";
process.env.NEXT_PUBLIC_H5P_PLAYER_ORIGIN = "https://h5p.example.test";
process.env.NEXT_PUBLIC_API = "/api";
process.env.SERVER_API_URL = `http://${hostname}:${port}/api`;
const app = next({ dev: true, hostname, port });
await app.prepare();
const handle = app.getRequestHandler();

createServer((req, res) => {
  const { pathname } = new URL(req.url, process.env.SERVER_API_URL);
  if (!pathname.startsWith("/api/")) return handle(req, res);
  const send = (status, data) => {
    res.writeHead(status, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    });
    res.end(JSON.stringify(data));
  };
  if (journalFixture(req, res, pathname, send)) return;
  if (dashboardFixture(req, res, pathname, send)) return;
  if (themeFixture(req, res, pathname, send)) return;
  if (
    pathname === "/api/organizations-qa" ||
    pathname === "/api/organization/subscription" ||
    pathname.startsWith("/api/admin/tenants")
  ) return organizations(req, res, pathname, send);
  if (bankFixture(req, res, pathname, send)) return;
  if (examFixture(req, res, pathname, send)) return;
  if (homeworkFixture(req, res, pathname, send)) return;
  if (mediaFixture(req, res, pathname, send)) return;
  if (filesFixture(req, res, pathname, send)) return;
  if (pathname === "/api/organization") {
    return send(200, {
      id: 1,
      name: "Школа Лотос",
      plan: "Default",
      features: { lecture_summaries: false, theme_versions: false },
    });
  }
  const admin = req.headers.authorization === "Bearer documents-admin";
  if (pathname === "/api/documents-qa")
    return documentFixture(req, res, pathname, send);
  if (admin && pathname.startsWith("/api/document-requests/"))
    return documentFixture(
      req,
      res,
      pathname.slice("/api/document-requests".length),
      send,
    );
  if (req.headers.authorization === "Bearer progress-sidebar") {
    if (pathname === "/api/teacher/courses")
      return send(200, { courses: [42, 43].map(id => ({ id, title: "Алгебра" })), total: 2 });
    if (/^\/api\/teacher\/courses\/4[23]\/progress$/.test(pathname))
      return send(200, { students: [] });
  }
  const teacher = ["Bearer documents-teacher", "Bearer files-demo", "Bearer progress-sidebar"].includes(req.headers.authorization);
  const authorized =
    teacher ||
    admin ||
    [
      "Bearer student-pages",
      "Bearer signed-in",
      "Bearer access_token-test",
      "Bearer new-access",
    ].includes(req.headers.authorization);
  if (
    pathname.startsWith("/api/courses/818/") ||
    req.headers.authorization === "Bearer versions-demo"
  )
    return versionsFixture(req, res, send, pathname);
  // The dashboard links to course 42. Course 43 has only a public preview.
  if (req.method === "GET" && /^\/api\/(public\/courses|teacher\/courses|students\/my-courses)\/4[23]$/.test(pathname)) {
    const id = Number(pathname.split("/").pop());
    const course = { id, title: "Алгебра и начала математического анализа", description: "Учебный курс",
      img_url: null, created_at: "2026-01-01T00:00:00Z" };
    if (pathname.includes("/public/")) return send(200, course);
    if (!authorized) return send(401, { detail: "Not authenticated" });
    if (pathname.includes("/teacher/")) {
      if (!admin && (!teacher || id !== 42)) return send(403, { detail: "Access denied" });
      return send(200, { ...course, modules: [] });
    }
    return send(200, { ...course, modules: [], overall_progress: 70, completed_materials: 7, total_materials: 10 });
  }
  // Local SSR fixtures for the role-specific destinations in the header.
  if (pathname === "/api/admin/users" && req.method === "GET") {
    if (!admin) return send(authorized ? 403 : 401, { detail: "Admin role required" });
    if (new URL(req.url, process.env.SERVER_API_URL).searchParams.get("role") !== "teacher")
      return send(404, { detail: "No fixture for this role" });
    return send(200, { users: [], total: 0, page: 1, page_size: 20, total_pages: 0 });
  }
  if (req.method === "GET" && (pathname === "/api/teacher/courses" || pathname === "/api/students/my-courses")) {
    if (!authorized) return send(401, { detail: "Not authenticated" });
    if (pathname === "/api/teacher/courses" && !teacher && !admin)
      return send(403, { detail: "Teacher or admin role required" });
    if (req.headers.authorization === "Bearer student-pages") {
      const page = Number(new URL(req.url, process.env.SERVER_API_URL).searchParams.get("page") || 1);
      const courses = Array.from({ length: 21 }, (_, index) => ({
        id: index + 1, title: "Семинар " + (index + 1), description: null,
        img_url: null, created_at: "2026-01-01T00:00:00Z", progress_percentage: 0,
        completed_lessons: 0, completed_tests: 0, completed_homework: 0,
        total_lessons: 0, total_tests: 0, total_homework: 0,
      })).slice((page - 1) * 20, page * 20);
      return send(200, { courses, total: 21, page, page_size: 20, total_pages: 2 });
    }
    return send(200, { courses: [], total: 0, page: 1, page_size: 20, total_pages: 0 });
  }
  // The student catalogue can reject a request after a successful profile check.
  const catalogFailure = /^Bearer catalog-(401|403|503|disconnect)$/.exec(
    req.headers.authorization || "",
  )?.[1];
  if (pathname === "/api/students/courses" && catalogFailure) {
    if (catalogFailure === "disconnect") return res.destroy();
    return send(Number(catalogFailure), { detail: "Catalogue fixture failure" });
  }
  if (pathname === "/api/users/profile" && (authorized || catalogFailure)) {
    return send(200, {
      id: 1,
      first_name:
        req.headers.authorization === "Bearer signed-in" ? "Борис" : "Анна",
      last_name: "Лотова",
      email: "anna@example.test",
      role_id: admin ? 3 : teacher ? 2 : 1,
      created_at: "2026-01-01T00:00:00Z",
    });
  }
  if (
    pathname === "/api/users/profile" ||
    pathname === "/api/auth/refresh" ||
    (pathname === "/api/students/courses" && !authorized)
  )
    return send(401, { detail: "Not authenticated" });
  if (pathname === "/api/auth/login")
    return send(401, { detail: "Invalid credentials" });
  if (["/api/public/courses", "/api/students/courses"].includes(pathname)) {
    const courses =
      new URL(req.url, process.env.SERVER_API_URL).searchParams.get(
        "search",
      ) === "files-demo"
        ? [
            {
              id: 41,
              title: "Закрытая обложка",
              img_url: "/api/files/41/download",
              created_at: "2026-01-01T00:00:00Z",
            },
          ]
        : req.headers.host === "campus.example.test"
          ? [
              {
                id: 1,
                title: "Осенний семестр",
                created_at: "2026-01-01T00:00:00Z",
              },
            ]
          : [];
    return send(200, {
      courses,
      total_pages: 1,
      page: 1,
      page_size: 10,
      total: courses.length,
    });
  }
  return send(404, { detail: "No fixture for this endpoint" });
}).listen(port, hostname);

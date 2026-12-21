const defaults = {
  course_id: 919,
  schema_version: 1,
  palette: { primary: "#1D4ED8", background: "#FFFFFF", accent: "#7E22CE" },
  logo_file_id: null,
  logo_url: null,
  is_default: true,
};
const sessions = new Map();
export function themeFixture(req, res, path, send) {
  if (path === "/api/theme-demo") {
    const key = crypto.randomUUID();
    if (sessions.size >= 64) sessions.delete(sessions.keys().next().value);
    sessions.set(key, { theme: defaults, revision: 3, draftTheme: null });
    res.writeHead(302, {
      "Set-Cookie": [
        `theme_demo=${key}; Path=/`,
        "access_token=media-teacher; Path=/",
        "refresh_token=refresh_token-test; Path=/",
        "role=2; Path=/",
      ],
      Location: "/catalog/courses/919/settings/theme",
    });
    res.end();
    return true;
  }
  const state = sessions.get(
    req.headers.cookie?.match(/theme_demo=([^;]+)/)?.[1],
  );
  const reply = (data) => {
    send(200, data);
    return true;
  };
  if (
    ["/api/teacher/courses/919", "/api/students/my-courses/919"].includes(
      path,
    ) &&
    ["Bearer media-teacher", "Bearer access_token-test"].includes(
      req.headers.authorization,
    )
  )
    return reply({
      id: 919,
      title: "Основы композиции",
      modules: [],
      description: "Работа с формой и цветом",
    });
  if (!state) return false;
  if (path === "/api/organization")
    return reply({
      id: 1,
      name: "Лотос",
      plan: "Pro",
      features: { theme_versions: true },
    });
  const root = "/api/courses/919";
  if (path === root + "/theme") {
    if (req.method === "DELETE") state.theme = defaults;
    if (req.method === "PUT") {
      let body = "";
      req.on("data", (chunk) => (body += chunk));
      req.on("end", () => {
        const data = JSON.parse(body);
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
    return reply(state.theme);
  }
  if (path === "/api/teacher/files/upload") {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", async () => {
      const form = await new Response(Buffer.concat(chunks), {
        headers: { "Content-Type": req.headers["content-type"] },
      }).formData();
      state.file = form.get("file");
      reply({ id: 33 });
    });
    return true;
  }
  if (path === root + "/theme/logo" && state.file) {
    res.writeHead(200, {
      "Content-Type": state.file.type,
      "X-Content-Type-Options": "nosniff",
    });
    state.file.arrayBuffer().then((b) => res.end(Buffer.from(b)));
    return true;
  }
  if (path === root + "/versions")
    return reply([
      { id: 17, number: 2, message: "Весенний курс" },
      { id: 12, number: 1, message: "Первая публикация" },
    ]);
  const draft = () => ({
    course_id: 919,
    revision: state.revision,
    content: { theme: state.draftTheme },
  });
  if (path === root + "/draft") return reply(draft());
  const version = [17, 12].find(
    (v) => path === root + "/versions/" + v + "/restore-theme",
  );
  if (version && req.method === "POST") {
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

const subscriptions = new Map();
export function organizations(req, res, path, send) {
  if (path === "/api/organizations-qa") {
    res.writeHead(302, {
      "Set-Cookie": [
        "access_token=documents-admin; Path=/",
        "refresh_token=refresh_token-test; Path=/",
        "role=3; Path=/",
      ],
      Location: "/admin/organizations",
    });
    return res.end();
  }
  const own = path === "/api/organization/subscription";
  const admin = req.headers.authorization === "Bearer documents-admin";
  if (!own && !admin) return send(403, { detail: "Forbidden" });
  if (!req.headers.authorization)
    return send(401, { detail: "Not authenticated" });
  const allowed = own
    ? ["GET"]
    : path.endsWith("/subscription")
      ? ["GET", "PUT"]
      : path.includes("/members/")
        ? ["PUT"]
        : ["POST"];
  if (!allowed.includes(req.method))
    return send(405, { detail: "Method not allowed" });
  const id = own ? 1 : Number(path.split("/")[4]);
  if (id === 404) return send(404, { detail: "Organization not found" });
  if (id === 403) return send(403, { detail: "Forbidden" });
  const current = subscriptions.get(id) ?? {
    tenant_id: id,
    revision: 1,
    plan: id === 42 ? "Default" : "Plus",
    status: "active",
    starts_at: "2026-01-01T00:00:00Z",
    ends_at: null,
  };
  function view(s) {
    const status =
      s.status === "suspended"
        ? "suspended"
        : Date.parse(s.starts_at) > Date.now()
          ? "scheduled"
          : s.ends_at && Date.parse(s.ends_at) <= Date.now()
            ? "expired"
            : "active";
    const effective_plan = status === "active" ? s.plan : "Default";
    const limit_bytes =
      { Default: 5, Plus: 20, Pro: 50 }[effective_plan] * 2 ** 30;
    const used_bytes = 8 * 2 ** 30,
      reserved_bytes = 2 ** 29;
    return {
      ...s,
      status,
      effective_plan,
      features: {
        lecture_summaries: effective_plan !== "Default",
        theme_versions: effective_plan !== "Default",
      },
      storage: {
        used_bytes,
        reserved_bytes,
        limit_bytes,
        available_bytes: Math.max(0, limit_bytes - used_bytes - reserved_bytes),
        over_quota: limit_bytes < used_bytes + reserved_bytes,
      },
    };
  }
  if (req.method === "GET") return send(200, view(current));
  let body = "";
  req.on("data", (chunk) => (body += chunk));
  req.on("end", () => {
    const data = JSON.parse(body);
    if (
      data.hostname?.includes("..") ||
      (path.includes("/members/") &&
        !["student", "teacher"].includes(data.role))
    )
      return send(422, { detail: [{ msg: "Invalid input" }] });
    if (data.hostname === "taken.test")
      return send(409, { detail: "Domain already registered" });
    if (path === "/api/admin/tenants")
      return send(201, { id: 42, name: data.name, plan: "Default" });
    if (path.endsWith("/domains"))
      return send(201, { hostname: data.hostname.toLowerCase() });
    if (path.endsWith("/members/404"))
      return send(404, { detail: "Account not found" });
    if (path.includes("/members/"))
      return send(200, {
        tenant_id: id,
        user_id: Number(path.split("/").at(-1)),
        role: data.role,
      });
    if (data.expected_revision !== current.revision || id === 409)
      return send(409, {
        detail: "Subscription changed; reload before updating",
      });
    const saved = { ...current, ...data, revision: current.revision + 1 };
    subscriptions.set(id, saved);
    send(200, view(saved));
  });
}

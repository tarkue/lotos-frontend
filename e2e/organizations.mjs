import {
  initialSubscription,
  updateSubscription,
  domainResult,
  subscriptionView,
} from "../fixtures/organizations.mjs";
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
  const session =
    admin ||
    [
      "access_token-test",
      "documents-teacher",
      "student-pages",
      "signed-in",
      "files-demo",
      "new-access",
      "versions-demo",
      "bank-demo",
    ].some((token) => req.headers.authorization === "Bearer " + token);
  if (!session) return send(401, { detail: "Not authenticated" });
  if (!own && !admin) return send(403, { detail: "Forbidden" });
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
  const current = () => subscriptions.get(id) ?? initialSubscription(id);
  if (req.method === "GET") return send(200, subscriptionView(current()));
  let body = "";
  req.on("data", (chunk) => (body += chunk));
  req.on("end", () => {
    const data = JSON.parse(body);
    if (req.method === "POST") {
      const result = domainResult(data.hostname ?? "");
      if (result.detail) return send(result.status, { detail: result.detail });
      if (path === "/api/admin/tenants")
        return send(201, { id: 42, name: data.name, plan: "Default" });
      return send(201, { hostname: result.hostname });
    }
    if (
      path.includes("/members/") &&
      !["student", "teacher"].includes(data.role)
    )
      return send(422, { detail: [{ msg: "Invalid input" }] });
    if (path.endsWith("/members/404"))
      return send(404, { detail: "Account not found" });
    if (path.includes("/members/"))
      return send(200, {
        tenant_id: id,
        user_id: Number(path.split("/").at(-1)),
        role: data.role,
      });
    const saved = updateSubscription(current(), data);
    if (!saved || id === 409)
      return send(409, {
        detail: "Subscription changed; reload before updating",
      });
    subscriptions.set(id, saved);
    send(200, subscriptionView(saved));
  });
}

// Контрактная фикстура для e2e и интерактивных историй.
export function initialSubscription(id) {
  return {
    tenant_id: id,
    revision: 1,
    plan: id === 42 ? "Default" : "Plus",
    status: "active",
    starts_at: "2026-01-01T00:00:00Z",
    ends_at: null,
  };
}

/** @returns {import("../src/features/organizations").Subscription} */
export function subscriptionView(s) {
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

export function updateSubscription(current, update) {
  const { plan, status, starts_at, ends_at, expected_revision } = update;
  if (expected_revision !== current.revision) return;
  return subscriptionView({
    ...current,
    plan,
    status,
    starts_at: starts_at ?? current.starts_at,
    ends_at,
    revision: current.revision + 1,
  });
}

export function domainResult(hostname) {
  if (hostname.includes("..") || /[\s/]/.test(hostname))
    return { status: 422, detail: "Invalid hostname" };
  if (hostname === "taken.test")
    return { status: 409, detail: "Domain already registered" };
  return { status: 201, hostname: hostname.toLowerCase() };
}

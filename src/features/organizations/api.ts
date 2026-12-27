import { api, type Organization, getApiErrorMessage } from "@/src/shared/api";
import type { StorageQuota } from "@/src/shared/api/upload";
import { isAxiosError } from "axios";

export interface Subscription {
  tenant_id: number;
  revision: number;
  plan: Organization["plan"];
  effective_plan: Organization["plan"];
  status: "active" | "suspended" | "scheduled" | "expired";
  starts_at: string;
  ends_at: string | null;
  features: Organization["features"];
  storage: StorageQuota;
}

const tenants = "/admin/tenants";
export const subscriptionUrl = (id?: number) =>
  id === undefined
    ? "/organization/subscription"
    : tenantUrl(id) + "/subscription";
const tenantUrl = (id: number) => tenants + "/" + id;
export const createOrganization = (name: string, hostname: string) =>
  api.request<Pick<Organization, "id" | "name" | "plan">>({
    url: tenants,
    method: "POST",
    data: { name, hostname },
  });
export const addDomain = (id: number, hostname: string) =>
  api.request<{ hostname: string }>({
    url: tenantUrl(id) + "/domains",
    method: "POST",
    data: { hostname },
  });
export type MemberRole = "student" | "teacher";
export const assignRole = (id: number, user: number, role: MemberRole) =>
  api.request<{ tenant_id: number; user_id: number; role: MemberRole }>({
    url: tenantUrl(id) + "/members/" + user,
    method: "PUT",
    data: { role },
  });

export function problem(error: unknown) {
  const response = isAxiosError(error) ? error.response : undefined;
  const status = response?.status;
  const detail = response?.data?.detail;
  if (status === 404 && detail === "Account not found")
    return {
      status,
      kind: "account",
      message: "Пользователь не найден.",
    } as const;
  if (status === 404)
    return {
      status,
      kind: "tenant",
      message: "Организация не найдена.",
    } as const;
  if (status === 409 && detail === "Domain already registered")
    return {
      status,
      kind: "domain",
      message: "Домен уже зарегистрирован.",
    } as const;
  if (status === 409)
    return {
      status,
      kind: "conflict",
      message: "Подписка изменилась. Обновите данные и повторите изменения.",
    } as const;
  if (status === 422)
    return {
      status,
      kind: "invalid",
      message: "Проверьте введённые данные.",
    } as const;
  return {
    status,
    kind: "general",
    message: getApiErrorMessage(error),
  } as const;
}

export const readSubscription = (id: number | undefined, signal: AbortSignal) =>
  api.request<Subscription>({ url: subscriptionUrl(id), signal });
export type SubscriptionUpdate = {
  plan: Subscription["plan"];
  status: "active" | "suspended";
  starts_at: string | null;
  ends_at: string | null;
};
export function saveSubscription(s: Subscription, update: SubscriptionUpdate) {
  return api.request<Subscription>({
    url: subscriptionUrl(s.tenant_id),
    method: "PUT",
    data: { expected_revision: s.revision, ...update },
  });
}

export const organizationApi = {
  current: () => api.getOrganization(),
  readSubscription,
  createOrganization,
  assignRole,
  addDomain,
  saveSubscription,
};

export function parseId(value: string) {
  const id = Number(value);
  // Tenant.id и User.id — PostgreSQL integer.
  return /^[0-9]+$/.test(value) && id > 0 && id <= 2147483647 ? id : undefined;
}
export const invalidId = "Введите целый ID от 1 до 2 147 483 647.";

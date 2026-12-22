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
export const assignRole = (id: number, user: number, role: string) =>
  api.request<{ user_id: number; role: "student" | "teacher" }>({
    url: tenantUrl(id) + "/members/" + user,
    method: "PUT",
    data: { role },
  });
export function failure(error: unknown) {
  if (isAxiosError(error)) {
    const response = error.response;
    if (response?.status === 404)
      return response.data?.detail === "Account not found"
        ? "Пользователь не найден."
        : "Организация не найдена.";
    if (response?.status === 409)
      return response.data?.detail === "Domain already registered"
        ? "Домен уже зарегистрирован."
        : "Подписка изменилась. Обновите данные и повторите изменения.";
    if (response?.status === 422) {
      const url = error.config?.url;
      if (url === tenants || url?.endsWith("/domains"))
        return "Проверьте домен. Укажите имя без протокола, пути и пустых частей.";
      if (url?.endsWith("/subscription"))
        return "Проверьте тариф и срок подписки.";
      return "Проверьте введённые данные.";
    }
  }
  return getApiErrorMessage(error);
}

export const readSubscription = (url: string, signal: AbortSignal) =>
  api.request<Subscription>({ url, signal });
export function saveSubscription(
  s: Subscription,
  data: FormData,
  starts_at: string | null,
  ends_at: string | null,
) {
  return api.request<Subscription>({
    url: subscriptionUrl(s.tenant_id),
    method: "PUT",
    data: {
      expected_revision: s.revision,
      plan: data.get("plan"),
      status: data.get("status"),
      starts_at,
      ends_at,
    },
  });
}

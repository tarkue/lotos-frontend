import { Endpoint } from "@/src/shared/models/endpoint-enum";

export const ProfileTabs = [
  "Редактировать данные",
  "Смена пароля",
  "Документы",
] as const;
export const ProfileEndpointMap = {
  [ProfileTabs[0]]: Endpoint.PROFILE,
  [ProfileTabs[2]]: Endpoint.PROFILE_DOCUMENTS,
  [ProfileTabs[1]]: Endpoint.RESET_PASSWORD,
} as const;

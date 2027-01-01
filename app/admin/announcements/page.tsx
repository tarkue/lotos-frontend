import { redirect } from "next/navigation";
import { Announcements } from "@/src/pages/feed";
import { api } from "@/src/shared/api";
import { RoleType } from "@/src/shared/api/enum/role-type.enum";
import {
  loadRestrictedPage,
  sfwr,
} from "@/src/shared/libs/server-fetch-with-refresh";
import { Endpoint } from "@/src/shared/models/endpoint-enum";

export const metadata = { title: "Объявления · Управление · Лотос" };

export default async function AdminAnnouncementsPage() {
  const user = await loadRestrictedPage(() => sfwr(api.users.getMyProfile));
  if (user?.role_id !== RoleType.ADMIN) redirect(Endpoint.ALL_COURSES);
  return <Announcements />;
}

import { redirect } from "next/navigation";
import { api } from "@/src/shared/api";
import { RoleType } from "@/src/shared/api/enum/role-type.enum";
import {
  loadRestrictedPage,
  sfwr,
} from "@/src/shared/libs/server-fetch-with-refresh";
import { Endpoint } from "@/src/shared/models/endpoint-enum";

export default async function AdminPage() {
  const user = await loadRestrictedPage(() => sfwr(api.users.getMyProfile));
  redirect(
    user?.role_id === RoleType.ADMIN
      ? Endpoint.ADMINISTRATION_TEACHERS
      : Endpoint.ALL_COURSES,
  );
}

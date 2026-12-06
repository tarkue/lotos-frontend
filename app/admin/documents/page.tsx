import { redirect } from "next/navigation";
import { RoleType } from "@/src/shared/api/enum/role-type.enum";
import { fetchProfile } from "@/src/pages/profile";
import { AdminDocuments } from "@/src/widgets/document-requests/admin";
import { Endpoint } from "@/src/shared/models/endpoint-enum";

export default async function Page() {
  const user = await fetchProfile();
  if (user.role_id !== RoleType.ADMIN) redirect(Endpoint.PROFILE);
  return <AdminDocuments />;
}

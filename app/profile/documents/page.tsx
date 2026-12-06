import { redirect } from "next/navigation";
import { RoleType } from "@/src/shared/api/enum/role-type.enum";
import { fetchProfile } from "@/src/pages/profile";
import { ProfileTab } from "@/src/pages/profile/tabs";
import { Endpoint } from "@/src/shared/models/endpoint-enum";
import { SidebarPortal } from "@/src/shared/ui/sidebar";
import { Container } from "@/src/shared/ui/container";
import { StudentDocuments } from "@/src/widgets/document-requests/student";
import { getFullName } from "@/src/entity/user";
import { UserAction } from "@/src/features/user-action";

export default async function Page() {
  const user = await fetchProfile();
  if (user.role_id !== RoleType.STUDENT) redirect(Endpoint.PROFILE);
  return (
    <>
      <SidebarPortal>
        <p>{getFullName(user)}</p>
        <ProfileTab defaultValues={2} role={user.role_id} />
        <UserAction.Logout />
      </SidebarPortal>
      <Container component="main" className="my-9">
        <StudentDocuments studentId={user.id} />
      </Container>
    </>
  );
}

import { fetchProfile } from "@/src/pages/profile";
import { ProfileTab } from "@/src/pages/profile/tabs";
import { SidebarPortal } from "@/src/shared/ui/sidebar";
import { Container } from "@/src/shared/ui/container";
import { AssignedDocuments } from "@/src/widgets/document-requests/student";
import { getFullName } from "@/src/entity/user";
import { UserAction } from "@/src/features/user-action";

export default async function Page() {
  const user = await fetchProfile();
  return (
    <>
      <SidebarPortal>
        <p>{getFullName(user)}</p>
        <ProfileTab defaultValues={2} />
        <UserAction.Logout />
      </SidebarPortal>
      <Container component="main" className="my-9">
        <AssignedDocuments userId={user.id} />
      </Container>
    </>
  );
}

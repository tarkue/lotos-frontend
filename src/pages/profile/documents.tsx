import { fetchProfile } from "./index";
import { ProfileSidebar } from "./sidebar";
import { Container } from "@/src/shared/ui/container";
import { AssignedDocuments } from "@/src/widgets/document-requests/student";
import { getFullName } from "@/src/entity/user";

export default async function ProfileDocumentsPage() {
  const user = await fetchProfile();
  return (
    <>
      <ProfileSidebar name={getFullName(user)} activeTab={2} />
      <Container component="main" className="my-9">
        <AssignedDocuments userId={user.id} />
      </Container>
    </>
  );
}

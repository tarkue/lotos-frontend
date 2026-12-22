import { Organizations } from "@/src/features/organizations";
import { getFullName } from "@/src/entity/user";
import { api } from "@/src/shared/api";
import { sfwr } from "@/src/shared/libs/server-fetch-with-refresh";
import { Endpoint } from "@/src/shared/models/endpoint-enum";
import { Container } from "@/src/shared/ui/container";
import { Typography } from "@/src/shared/ui/typography";
import { UserUpdateForm } from "@/src/widgets/user-update-form";
import { redirect } from "next/navigation";
import { ProfileSidebar } from "./sidebar";

export async function fetchProfile() {
  try {
    return await sfwr(api.users.getMyProfile);
  } catch {
    redirect(Endpoint.LOGIN);
  }
}

export default async function ProfilePage() {
  const user = await fetchProfile();
  return (
    <>
      <ProfileSidebar name={getFullName(user)} activeTab={0} />
      <Container
        component="main"
        className="flex flex-col gap-4 items-center min-h-[calc(100dvh-var(--footer-height-and-padding))] w-full"
      >
        <div className="flex flex-col gap-9 w-full mt-9">
          <Typography.Title className="text-black">
            Редактировать данные
          </Typography.Title>
          <section className="w-full p-6 rounded-2xl bg-white">
            <UserUpdateForm defaultValues={user} />
          </section>
          <Organizations />
        </div>
      </Container>
    </>
  );
}

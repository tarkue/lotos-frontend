import { UserAction } from "@/src/features/user-action";
import { SidebarPortal } from "@/src/shared/ui/sidebar";
import { Typography } from "@/src/shared/ui/typography";
import { ProfileTab } from "./tabs";

export function ProfileSidebar({
  name,
  activeTab,
}: {
  name: string;
  activeTab: 0 | 1 | 2;
}) {
  return (
    <SidebarPortal>
      <div className="flex flex-col gap-1 px-3">
        <Typography.Caption className="text-light-gray">
          ЛИЧНЫЙ КАБИНЕТ
        </Typography.Caption>
        <Typography.Subtitle className="text-black">{name}</Typography.Subtitle>
      </div>
      <ProfileTab defaultValues={activeTab} />
      <UserAction.Logout />
    </SidebarPortal>
  );
}

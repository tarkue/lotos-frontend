import { SidebarNavigation } from "@/src/shared/ui/sidebar";
import { ProfileEndpointMap, ProfileTabs } from "./models";

const items = ProfileTabs.map(
  (label) => [ProfileEndpointMap[label], label] as const,
);
export function ProfileTab({ defaultValues }: { defaultValues: number }) {
  return (
    <SidebarNavigation
      label="Личный кабинет"
      current={items[defaultValues]?.[0]}
      items={items}
    />
  );
}

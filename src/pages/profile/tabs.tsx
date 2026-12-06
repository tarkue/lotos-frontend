"use client";

import { RoleType } from "@/src/shared/api/enum/role-type.enum";
import { Tab } from "@/src/shared/ui/tab";
import { ProfileEndpointMap, ProfileTabs } from "./models";
import { useRouter } from "next/navigation";

export const ProfileTab = ({
  defaultValues,
  role,
}: {
  defaultValues: number;
  role: RoleType;
}) => {
  const router = useRouter();
  return (
    <Tab.Map
      defaultValue={ProfileTabs[defaultValues]}
      elements={
        role === RoleType.STUDENT ? ProfileTabs : ProfileTabs.slice(0, 2)
      }
      onChange={(e) => router.push(ProfileEndpointMap[e])}
      className="h-full"
    />
  );
};

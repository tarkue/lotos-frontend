"use client";
import { usePathname } from "next/navigation";
import { Endpoint } from "@/src/shared/models/endpoint-enum";
import { Container } from "@/src/shared/ui/container";
import { SidebarPortal, SidebarNavigation } from "@/src/shared/ui/sidebar";
import { useAuth } from "@/src/shared/api/context/auth-context";
import { RoleType } from "@/src/shared/api/exports";
import { Typography } from "@/src/shared/ui/typography";

export default function AdminPageLayout({
  children,
}: {
  children?: React.ReactNode;
}) {
  const pathname = usePathname();
  const { role } = useAuth();
  return (
    <>
      {role === RoleType.ADMIN && (
        <SidebarPortal>
          <Typography.Subtitle className="w-full text-black">
            Управление
          </Typography.Subtitle>
          <SidebarNavigation
            label="Управление"
            current={pathname}
            items={[
              [Endpoint.ADMIN_ORGANIZATIONS, "Организации"],
              [Endpoint.ADMINISTRATION_TEACHERS, "Преподаватели"],
              [Endpoint.ADMIN_DOCUMENTS, "Запросы документов"],
              [Endpoint.ADMIN_ANNOUNCEMENTS, "Объявления"],
              [Endpoint.ADMINISTRATION_COURSES, "Курсы"],
            ]}
          />
        </SidebarPortal>
      )}
      <Container
        component="main"
        className="flex flex-col gap-6 mt-9 items-center px-2.5 pb-4 min-h-[calc(100dvh-var(--footer-height-and-padding))] h-max"
      >
        {children}
      </Container>
    </>
  );
}

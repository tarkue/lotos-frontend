"use client";
import { usePathname } from "next/navigation";
import { Endpoint } from "@/src/shared/models/endpoint-enum";
import { Container } from "@/src/shared/ui/container";
import { SidebarPortal } from "@/src/shared/ui/sidebar";
import { TabElementVariant } from "@/src/shared/ui/tab";
import { Typography } from "@/src/shared/ui/typography";
import Link from "next/link";

export default function AdminPageLayout({
  children,
}: {
  children?: React.ReactNode;
}) {
  const pathname = usePathname();
  return (
    <>
      <SidebarPortal>
        <Typography.Subtitle className="w-full text-black">
          Управление
        </Typography.Subtitle>
        <nav aria-label="Управление" className="grid w-full gap-1 sm:gap-3">
          {[
            [Endpoint.ADMIN_ORGANIZATIONS, "Организации"],
            [Endpoint.ADMINISTRATION_TEACHERS, "Преподаватели"],
            [Endpoint.ADMIN_DOCUMENTS, "Запросы документов"],
            [Endpoint.ADMINISTRATION_COURSES, "Курсы"],
          ].map(([href, label]) => (
            <Link
              key={href}
              href={href}
              aria-current={pathname === href ? "page" : undefined}
              className={TabElementVariant({
                isActive: pathname === href,
                className:
                  "font-semibold focus-visible:outline-primary-hover md:justify-start",
              })}
            >
              {label}
            </Link>
          ))}
        </nav>
      </SidebarPortal>
      <Container
        component="main"
        className="flex flex-col gap-6 mt-9 items-center px-2.5 pb-4 min-h-[calc(100dvh-var(--footer-height-and-padding))] h-max"
      >
        {children}
      </Container>
    </>
  );
}

import type { ExamIds } from "../hooks/use-exam";
import { ArrowLeft } from "lucide-react";
import { formatEndpoint } from "@/src/shared/libs/endpoint";
import { Endpoint } from "@/src/shared/models/endpoint-enum";
import { Link } from "@/src/shared/ui/link";
import { SidebarNavigation, SidebarPortal } from "@/src/shared/ui/sidebar";

export function TestNavigation({
  ids,
  moduleTitle,
  position,
}: {
  ids: ExamIds;
  moduleTitle?: string;
  position?: number;
}) {
  const current = formatEndpoint(Endpoint.TEST, ids);
  return (
    <SidebarPortal>
      <div className="flex flex-wrap items-center gap-x-2 md:block md:space-y-4">
        <Link
          href={formatEndpoint(Endpoint.COURSE, [ids[0]])}
          className="flex min-h-11 items-center gap-1 rounded-lg text-[16px] text-primary-hover hover:underline focus-visible:outline-primary-hover"
        >
          <ArrowLeft size={18} aria-hidden />К курсу
        </Link>
        {moduleTitle && (
          <div className="hidden px-3 md:block">
            <p className="text-sm text-dark-gray">Модуль {position}</p>
            <p className="text-lg font-semibold">{moduleTitle}</p>
          </div>
        )}
        <div className="min-w-0 flex-1 max-md:[&>nav]:grid-cols-2">
          <SidebarNavigation
            label="Урок"
            current={current}
            items={[
              [formatEndpoint(Endpoint.MATERIAL, ids.slice(0, 3)), "К уроку"],
              [current, "Тест"],
            ]}
          />
        </div>
      </div>
    </SidebarPortal>
  );
}

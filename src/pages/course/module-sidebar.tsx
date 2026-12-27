import { TeacherAddLesson } from "@/src/features/create-lesson";
import { formatEndpoint } from "@/src/shared/libs/endpoint";
import { Endpoint } from "@/src/shared/models/endpoint-enum";
import { ModuleManagement } from "./module-management";
import { SidebarPortal } from "@/src/shared/ui/sidebar";
import { Typography } from "@/src/shared/ui/typography";
import Link from "next/link";
import { Icon } from "@/src/shared/ui/icon";
import { MaterialList } from "@/src/entity/material";
import { ModuleAction } from "@/src/features/module-action";
import type { Module } from "@/src/entity/module";

export function ModuleSidebar({
  module: moduleFromCourse,
  currentId,
  collapseManagement,
}: {
  module: Module;
  currentId: number;
  collapseManagement: boolean;
}) {
  const management = (
    <>
      <TeacherAddLesson module={moduleFromCourse} />
      <ModuleAction.Edit
        module={moduleFromCourse}
        courseId={moduleFromCourse.course_id}
      />
    </>
  );
  return (
    <SidebarPortal>
      <div className="flex gap-2 p-2 bg-base-gray rounded-xl items-center">
        <Link
          aria-label="Вернуться к курсу"
          href={formatEndpoint(Endpoint.COURSE, [moduleFromCourse.course_id])}
          className="flex size-11 shrink-0 items-center justify-center hover:bg-base-sunken rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-hover"
        >
          <Icon glyph="arrow-left" color="light-gray" size="20" />
        </Link>
        <div className="flex flex-col gap-1 min-w-0 [overflow-wrap:anywhere]">
          <Typography.Caption className="text-light-gray">
            Модуль {moduleFromCourse.position}
          </Typography.Caption>
          <Typography.Subtitle className="text-dark-gray">
            {moduleFromCourse.title}
          </Typography.Subtitle>
        </div>
      </div>

      {moduleFromCourse.materials && (
        <MaterialList
          materials={moduleFromCourse.materials}
          currentId={currentId}
          moduleId={moduleFromCourse.id}
          courseId={moduleFromCourse.course_id}
        />
      )}
      {collapseManagement ? (
        <ModuleManagement>{management}</ModuleManagement>
      ) : (
        management
      )}
    </SidebarPortal>
  );
}

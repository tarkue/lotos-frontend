import { CourseVersionPicker } from "@/src/features/course-version-picker";
import { TeacherAddLesson } from "@/src/features/create-lesson";
import { formatEndpoint } from "@/src/shared/libs/endpoint";
import { Endpoint } from "@/src/shared/models/endpoint-enum";
import { ModuleOutline, ModuleSidebarContent } from "./module-outline";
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
  version,
  moduleAction,
}: {
  module: Module;
  currentId: number;
  collapseManagement: boolean;
  version?: string;
  moduleAction?: React.ReactNode;
}) {
  const management = version ? (
    moduleAction
  ) : (
    <>
      <TeacherAddLesson module={moduleFromCourse} />
      <ModuleAction.Edit
        module={moduleFromCourse}
        courseId={moduleFromCourse.course_id}
      />
    </>
  );
  const back = (
    <Link
      aria-label="Вернуться к курсу"
      href={
        formatEndpoint(Endpoint.COURSE, [moduleFromCourse.course_id]) +
        (version ? "?version=" + version : "")
      }
      className="flex size-11 shrink-0 items-center justify-center hover:bg-base-sunken rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-hover"
    >
      <Icon glyph="arrow-left" color="light-gray" size="20" />
    </Link>
  );
  const heading = (
    <div className="flex flex-col gap-1 min-w-0 [overflow-wrap:anywhere]">
      <Typography.Caption className="text-light-gray">
        Модуль {moduleFromCourse.position}
      </Typography.Caption>
      <Typography.Subtitle className="text-dark-gray">
        {moduleFromCourse.title}
      </Typography.Subtitle>
    </div>
  );
  const lessons = moduleFromCourse.materials && (
    <MaterialList
      version={version}
      materials={moduleFromCourse.materials}
      currentId={currentId}
      linkToHeading
      moduleId={moduleFromCourse.id}
      courseId={moduleFromCourse.course_id}
    />
  );
  const materials = moduleFromCourse.materials ?? [];
  const current = materials.find((item) => item.id === currentId);
  const number =
    current &&
    1 + materials.filter((item) => item.position < current.position).length;
  return (
    <SidebarPortal>
      <ModuleSidebarContent>
        <CourseVersionPicker courseId={moduleFromCourse.course_id} />
        {collapseManagement ? (
          <>
            <div className="flex gap-2 p-2 bg-base-gray rounded-xl items-center">
              {back}
              {heading}
            </div>
            {lessons}
            {management && <ModuleManagement>{management}</ModuleManagement>}
          </>
        ) : (
          <div
            key={currentId}
            className="-my-3 flex flex-col gap-2 md:contents"
          >
            <ModuleOutline
              back={back}
              heading={heading}
              title={moduleFromCourse.title}
              currentTitle={current?.title}
              caption={`Модуль ${moduleFromCourse.position}${number ? ` · Урок ${number} из ${materials.length}` : ""}`}
            >
              {lessons}
            </ModuleOutline>
            {management && <ModuleManagement>{management}</ModuleManagement>}
          </div>
        )}
      </ModuleSidebarContent>
    </SidebarPortal>
  );
}

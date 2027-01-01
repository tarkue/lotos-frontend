import type { Module } from "@/src/entity/module";
import { isMediaLesson, type Material } from "@/src/entity/material";
import { ModuleSidebar } from "./module-sidebar";
export function ModuleLayout({
  module: moduleFromCourse,
  currentMaterial,
  version,
  moduleAction,
  children,
}: {
  module: Module;
  currentMaterial: Material;
  version?: string;
  moduleAction?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <>
      <ModuleSidebar
        version={version}
        moduleAction={moduleAction}
        module={moduleFromCourse}
        currentId={currentMaterial.id}
        collapseManagement={
          isMediaLesson(currentMaterial) || !!currentMaterial.has_tests
        }
      />

      <div className="flex w-full min-h-full h-max gap-6 flex-col-reverse md:flex-row">
        <div className="min-w-0 flex flex-col gap-8 flex-1">{children}</div>
      </div>
    </>
  );
}

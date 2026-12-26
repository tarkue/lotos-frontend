import { api } from "@/src/shared/api";
import { formatEndpoint } from "@/src/shared/libs/endpoint";
import { roleSwitcher } from "@/src/shared/libs/role-switcher";
import { sfwr } from "@/src/shared/libs/server-fetch-with-refresh";
import { Endpoint } from "@/src/shared/models/endpoint-enum";
import { Loader } from "@/src/shared/ui/loader";
import { ModuleNotFound } from "@/src/widgets/module-not-found";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { MaterialPage } from "./material";
import TestPage from "./test";
import { ModuleSidebar } from "./module-sidebar";
import { isMediaLesson } from "@/src/entity/material";

export async function fetchModule(slug: [string, string]) {
  const cookieStore = await cookies();

  if (!slug.every((e) => Number.isInteger(Number.parseInt(e)))) {
    notFound();
  }

  const courseId = Number.parseInt(slug[0]);
  const moduleId = Number.parseInt(slug[1]);
  const role = cookieStore.get("role")?.value;

  try {
    return await roleSwitcher(role, {
      student: async () =>
        await sfwr(api.student.getModule, courseId, moduleId),
      teacher: async () =>
        await sfwr(api.teacher.getModule, courseId, moduleId),
      admin: async () => await sfwr(api.teacher.getModule, courseId, moduleId),
      unauthorized: async () => {
        redirect(formatEndpoint(Endpoint.COURSE, [courseId]));
      },
    });
  } catch {
    notFound();
  }
}

export default async function SuspensedModulePage({
  slug,
}: {
  slug: [string, string] | [string, string, string];
}) {
  return (
    <div className="w-full min-h-full">
      <Suspense fallback={<Loader />}>
        <ModulePage slug={slug} />
      </Suspense>
    </div>
  );
}

export async function ModulePage({ slug }: { slug: string[] }) {
  const moduleFromCourse = await fetchModule([slug[0], slug[1]]);

  // 1. Находим текущий материал (из URL или первый в списке)
  const currentMaterialId = slug[2] ? Number.parseInt(slug[2]) : null;

  const sortedMaterials = [...(moduleFromCourse.materials || [])].sort(
    (a, b) => a.position - b.position,
  );

  const index =
    currentMaterialId == null
      ? 0
      : sortedMaterials.findIndex((m) => m.id === currentMaterialId);
  const currentMaterial = sortedMaterials[index];
  if (!sortedMaterials.length)
    return <ModuleNotFound module={moduleFromCourse} />;
  if (!currentMaterial) notFound();

  // MaterialProgressInfo for students has no module_id.
  const neighbor = (position: number) => {
    const material = sortedMaterials[position];
    return material && { ...material, module_id: moduleFromCourse.id };
  };

  return (
    <>
      <ModuleSidebar
        module={moduleFromCourse}
        currentId={currentMaterial.id}
        mediaLesson={isMediaLesson(currentMaterial)}
      />

      <div className="flex w-full min-h-full h-max gap-6 flex-col-reverse md:flex-row">
        <div className="min-w-0 flex flex-col gap-8 flex-1">
          {/* Если это тест (длина slug 4) - показываем только тест */}
          {slug.length === 4 ? (
            <Suspense fallback={<Loader />}>
              <TestPage slug={slug as [string, string, string, string]} />
            </Suspense>
          ) : (
            /* Иначе показываем материал */
            slug.length >= 2 &&
            currentMaterial && (
              <Suspense fallback={<Loader />}>
                <MaterialPage
                  slug={[slug[0], slug[1], currentMaterial.id.toString()]}
                  prevMaterial={neighbor(index - 1)}
                  nextMaterial={neighbor(index + 1)}
                />
              </Suspense>
            )
          )}
        </div>
      </div>
    </>
  );
}

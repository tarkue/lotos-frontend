import { isAxiosError } from "axios";
import { EditAssignmentButton } from "@/src/features/material-action/homework";
import { MediaTools } from "@/src/features/media";
import { Material } from "@/src/entity/material";
import { MaterialContent } from "@/src/entity/material/ui/content";
import {
  FooterContentMaterialAction,
  MaterialAction,
  NavigationMaterialAction,
} from "@/src/features/material-action";
import { api, getApiErrorMessage } from "@/src/shared/api";
import {
  type HomeworkStudentItemResponseDTO,
  RoleType,
} from "@/src/shared/api/exports";
import { formatEndpoint } from "@/src/shared/libs/endpoint";
import { roleSwitcher } from "@/src/shared/libs/role-switcher";
import { sfwr } from "@/src/shared/libs/server-fetch-with-refresh";
import { Endpoint } from "@/src/shared/models/endpoint-enum";
import { CommentList } from "@/src/widgets/comment-list";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import {
  HomeworkActionsBlock,
  HomeworkLoadError,
} from "@/src/widgets/homework-actions-block";
import {
  HomeworkTable,
  type SubmissionPage,
} from "@/src/widgets/homework-table";

export async function fetchMaterial(slug: [string, string, string]) {
  const cookieStore = await cookies();

  if (!slug.every((e) => Number.isInteger(Number.parseInt(e)))) {
    notFound();
  }

  const courseId = Number.parseInt(slug[0]);
  const moduleId = Number.parseInt(slug[1]);
  const materialId = Number.parseInt(slug[2]);
  const role = cookieStore.get("role")?.value;

  return await roleSwitcher(role, {
    student: async () =>
      await sfwr(api.student.getMaterialDetail, courseId, moduleId, materialId),
    teacher: async () =>
      await sfwr(api.teacher.getMaterial, courseId, moduleId, materialId),
    admin: async () =>
      await sfwr(api.teacher.getMaterial, courseId, moduleId, materialId),
    unauthorized: async () => {
      redirect(formatEndpoint(Endpoint.COURSE, [courseId]));
    },
  });
}

async function fetchHomework(
  role: number,
  courseId: number,
  moduleId: number,
  materialId: number,
): Promise<{
  items: HomeworkStudentItemResponseDTO[];
  error?: string;
  readOnly?: boolean;
  initialSubmissions?: SubmissionPage;
}> {
  let items: HomeworkStudentItemResponseDTO[] = [];
  try {
    if (role === RoleType.STUDENT)
      return {
        items: await sfwr(
          api.student.getHomeworkForMaterial,
          courseId,
          moduleId,
          materialId,
        ),
      };
    if (role !== RoleType.TEACHER && role !== RoleType.ADMIN)
      return { items: [] };
    const assignments = await sfwr(
      api.teacher.getHomeworkForMaterial,
      courseId,
      moduleId,
      materialId,
    );
    items = assignments.map((item) => ({ ...item, can_resubmit: false }));
    // A successful request for submissions also confirms the admin can edit this course.
    const initialSubmissions =
      role === RoleType.ADMIN && items.length
        ? await sfwr(
            api.teacher.getHomeworkSubmissions,
            courseId,
            moduleId,
            materialId,
            items[0].id,
          )
        : undefined;
    return { items, initialSubmissions };
  } catch (error) {
    const status = isAxiosError(error) ? error.response?.status : undefined;
    if (status === 401) redirect(Endpoint.LOGIN + "?reason=session");
    if (items.length && status === 403) return { items, readOnly: true };
    return {
      items,
      readOnly: items.length > 0,
      error: getApiErrorMessage(error),
    };
  }
}

async function fetchTest(
  courseId: number,
  moduleId: number,
  materialId: number,
  testId: number,
) {
  const cookieStore = await cookies();
  const role = cookieStore.get("role")?.value;

  try {
    const test = await roleSwitcher(role, {
      student: () => undefined,
      teacher: async () =>
        await sfwr(api.test.getTest, courseId, moduleId, materialId, testId),
      admin: async () =>
        await sfwr(api.test.getTest, courseId, moduleId, materialId, testId),
      unauthorized: async () => undefined,
    });
    return test;
  } catch {
    return undefined;
  }
}

export async function MaterialPage({
  slug,
  prevMaterial,
  nextMaterial,
}: {
  slug: [string, string, string];
  prevMaterial?: Material;
  nextMaterial?: Material;
}) {
  const courseId = Number.parseInt(slug[0]);
  const moduleId = Number.parseInt(slug[1]);
  const materialId = Number.parseInt(slug[2]);

  const role = Number((await cookies()).get("role")?.value);
  const manage = role === RoleType.TEACHER || role === RoleType.ADMIN;
  const [material, assignments] = await Promise.all([
    fetchMaterial(slug),
    fetchHomework(role, courseId, moduleId, materialId),
  ]);

  const [homework] = assignments.items;
  const multiple = assignments.items.length > 1;

  const test =
    material.tests && material.tests.length > 0
      ? await fetchTest(courseId, moduleId, materialId, material.tests[0].id)
      : undefined;

  return (
    <div className="w-full min-h-full flex flex-col mt-9 gap-6">
      <MaterialContent
        showTranscript={false}
        material={material}
        test={test}
        headerAction={
          <MaterialAction
            nextMaterial={nextMaterial}
            material={material}
            courseId={slug[0]}
          />
        }
        bodyAction={
          <>
            {material.files?.map(({ file_id, file }, index) => {
              const video = index === 0 && material.type === "video";
              return (
                <MediaTools
                  key={file_id}
                  id={file_id}
                  name={file.original_filename}
                  manage={manage}
                  playerId={video ? `lesson-player-${file_id}` : undefined}
                  legacy={video ? material.transcript : null}
                />
              );
            })}
            {assignments.error ? (
              <HomeworkLoadError
                message={assignments.error}
                submissions={Boolean(homework)}
              />
            ) : !homework && material.has_homework ? (
              <p role="status" className="mb-5">
                Заданий пока нет.
              </p>
            ) : null}
            {assignments.readOnly && !assignments.error && (
              <p role="status" className="mb-4 text-dark-gray">
                Задания доступны только для чтения.
              </p>
            )}
            {homework && (
              <div className="mb-5 grid min-w-0 gap-6 divide-y divide-base-border [&>section:not(:last-child)]:pb-6">
                {assignments.items.map((item, index) => (
                  <HomeworkActionsBlock
                    key={item.id}
                    homework={item}
                    title={
                      multiple
                        ? `Домашнее задание ${index + 1}\u00a0из\u00a0${assignments.items.length}`
                        : undefined
                    }
                    student={role === RoleType.STUDENT}
                    executionEnabled={
                      process.env.NODE_ENV === "development" &&
                      process.env.LOTOS_E2E === "1"
                    }
                  >
                    {manage && !assignments.readOnly && multiple && (
                      <EditAssignmentButton homework={item} />
                    )}
                    {manage && !assignments.readOnly && !item.h5p_activity && (
                      <HomeworkTable
                        homework={item}
                        number={multiple ? index + 1 : undefined}
                        initialSubmissions={
                          index === 0
                            ? assignments.initialSubmissions
                            : undefined
                        }
                      />
                    )}
                  </HomeworkActionsBlock>
                ))}
              </div>
            )}
            {!assignments.readOnly &&
              (!manage ||
                (!multiple && !assignments.error) ||
                material.text_content ||
                material.has_tests ||
                material.type !== "text") && (
                <FooterContentMaterialAction
                  homework={multiple ? undefined : homework}
                  material={material}
                  courseId={slug[0]}
                />
              )}
          </>
        }
      />
      <Suspense>
        <NavigationMaterialAction
          material={material}
          courseId={slug[0]}
          prevMaterial={prevMaterial}
          nextMaterial={nextMaterial}
        />
      </Suspense>
      <Suspense>
        <section className="mt-6">
          <CommentList
            courseId={courseId}
            moduleId={moduleId}
            materialId={materialId}
          />
        </section>
      </Suspense>
    </div>
  );
}

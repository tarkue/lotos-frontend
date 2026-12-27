import { isAxiosError } from "axios";
import { EditAssignmentButton } from "@/src/features/material-action/homework";
import { LessonMedia } from "@/src/features/media";
import { isMediaLesson, type Material } from "@/src/entity/material";
import { MaterialContent } from "@/src/entity/material/content";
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
  LessonAssignments,
  HomeworkActionsBlock,
  HomeworkLoadError,
} from "@/src/widgets/homework-actions-block";
import {
  HomeworkTable,
  type SubmissionPage,
} from "@/src/widgets/homework-table";
import { LessonBody } from "./lesson-body";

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

  const mediaLesson = isMediaLesson(material);
  const actionsBelow = mediaLesson || manage;
  const editInHeader =
    !mediaLesson &&
    manage &&
    material.has_tests &&
    !material.text_content &&
    !homework;
  const media = <LessonMedia material={material} manage={manage} />;
  const actions = (
    <MaterialAction
      nextMaterial={nextMaterial}
      material={material}
      courseId={slug[0]}
    />
  );
  const footer = !assignments.readOnly &&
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
    );
  const test =
    material.tests && material.tests.length > 0
      ? await fetchTest(courseId, moduleId, materialId, material.tests[0].id)
      : undefined;

  return (
    <LessonBody>
      <MaterialContent
        media={mediaLesson ? media : undefined}
        material={material}
        test={test}
        headerAction={editInHeader && footer}
        bodyAction={
          <>
            {!mediaLesson && media}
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
              <LessonAssignments>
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
              </LessonAssignments>
            )}
            {!actionsBelow && footer}
          </>
        }
      />
      {actionsBelow && (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end sm:[&>div]:w-auto">
          {actions}
          {!editInHeader && footer}
        </div>
      )}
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
    </LessonBody>
  );
}

import { isCourseRouteId } from "@/src/shared/libs/course-href";
import { PublishedCourse } from "@/src/features/course-theme";
import { courseLayout } from "./layout";
import type { Course } from "@/src/entity/course";
import Versions from "./versions";
import ThemePage from "./theme";
import { Container } from "@/src/shared/ui/container";
import { Loader } from "@/src/shared/ui/loader";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import CoursePage, { fetchCourse } from "./course";
import { CourseSection, CourseSidebar } from "@/src/widgets/course";
import { Announcements } from "@/src/pages/feed";
import { SettingsNotFound } from "./settings/not-found";
import ModulePage from "./module";
import CourseSettingsPage from "./settings";

export default async function UniversalPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string[] }>;
  searchParams: Promise<{
    version?: string;
    q?: string;
    p?: string;
    teachers_q?: string;
    teachers_p?: string;
  }>;
}) {
  const settingsSearchParams = await searchParams;
  const { slug } = await params;

  const version = settingsSearchParams.version;
  if (slug[1] === "announcements") {
    if (slug.length !== 2 || !isCourseRouteId(slug[0]))
      return <SettingsNotFound />;
    const course: Course | null = await fetchCourse(slug[0]);
    if (!course || (!course.is_enrolled && !course.managementRole))
      return <SettingsNotFound />;
    return (
      <Container component="main">
        <CourseSection course={course.id}>
          <CourseSidebar course={course} />
          <Announcements courseId={course.id} />
        </CourseSection>
      </Container>
    );
  }
  if (version !== undefined && slug[1] !== "settings") {
    if (
      !isCourseRouteId(slug[0]) ||
      slug.length > 3 ||
      slug.slice(1).some((part) => !isCourseRouteId(part.replace(/^p/, ""))) ||
      typeof version !== "string" ||
      (version !== "draft" && version !== "new" && !isCourseRouteId(version))
    )
      notFound();
    return (
      <Versions
        key={slug.join("/") + ":" + (version === "new" ? "draft" : version)}
        course={Number(slug[0])}
        version={version}
        path={slug.slice(1)}
      />
    );
  }
  if (slug.length > 4) {
    return notFound();
  }

  return (
    <Container component="main" className={courseLayout}>
      {slug.length === 1 && <CoursePage slug={slug[0]} />}
      {slug.length === 3 && slug[1] === "settings" && slug[2] === "theme" ? (
        <ThemePage slug={slug[0]} />
      ) : (
        slug.length >= 2 &&
        slug[1] === "settings" && (
          <CourseSettingsPage
            params={Promise.resolve({ slug: slug[0], route: slug[2] })}
            searchParams={settingsSearchParams}
          />
        )
      )}
      {slug.length >= 2 &&
        slug[1] !== "settings" &&
        (isCourseRouteId(slug[0]) ? (
          <PublishedCourse id={Number(slug[0])}>
            <Suspense fallback={<Loader />}>
              <ModulePage slug={slug as [string, string]} />
            </Suspense>
          </PublishedCourse>
        ) : (
          notFound()
        ))}
    </Container>
  );
}

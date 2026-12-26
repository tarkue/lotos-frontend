import { isAxiosError } from "axios";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import {
  TestFormWrapper,
  TestNavigation,
  TestUnavailable,
} from "@/src/features/test-form";
import { api, getApiErrorMessage } from "@/src/shared/api";
import { RoleType } from "@/src/shared/api/exports";
import {
  loadRestrictedPage,
  sfwr,
} from "@/src/shared/libs/server-fetch-with-refresh";

export default async function TestPage({
  slug,
}: {
  slug: [string, string, string, string];
}) {
  if (
    !slug.every(
      (part) => /^[1-9]\d*$/.test(part) && Number.isSafeInteger(Number(part)),
    )
  )
    notFound();
  const ids = slug.map(Number) as [number, number, number, number];
  const navigation = <TestNavigation ids={ids} />;
  if (Number((await cookies()).get("role")?.value) !== RoleType.STUDENT)
    return <TestUnavailable navigation={navigation} />;

  let courseModule;
  try {
    courseModule = await loadRestrictedPage(() =>
      sfwr(api.student.getModule, ids[0], ids[1]),
    );
  } catch (error) {
    if (!isAxiosError(error)) throw error;
    if (error.response?.status === 404) notFound();
    return (
      <TestUnavailable
        navigation={navigation}
        message={getApiErrorMessage(error)}
        retry
      />
    );
  }
  if (!courseModule)
    return (
      <TestUnavailable
        navigation={navigation}
        message="Недостаточно прав для просмотра модуля."
      />
    );
  return (
    <TestFormWrapper
      key={slug.join("/")}
      ids={ids}
      navigation={
        <TestNavigation
          ids={ids}
          moduleTitle={courseModule.title}
          position={courseModule.position}
        />
      }
    />
  );
}

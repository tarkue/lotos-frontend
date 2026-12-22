import { TestFormWrapper } from "@/src/features/test-form";
import { RoleType } from "@/src/shared/api/enum/role-type.enum";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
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
  if (Number((await cookies()).get("role")?.value) !== RoleType.STUDENT)
    return <p role="alert">Прохождение теста доступно только ученикам.</p>;
  return (
    <TestFormWrapper
      key={slug.join("/")}
      ids={slug.map(Number) as [number, number, number, number]}
    />
  );
}

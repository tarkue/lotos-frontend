import Link from "next/link";
import { Endpoint } from "@/src/shared/models/endpoint-enum";
import { QueryPagination } from "@/src/features/pagination";
import { QuerySearch } from "@/src/features/search";
import { TeacherAction } from "@/src/features/teacher-action";
import { api } from "@/src/shared/api";
import {
  sfwr,
  loadRestrictedPage,
} from "@/src/shared/libs/server-fetch-with-refresh";
import { Typography } from "@/src/shared/ui/typography";
import { TeacherListForDelete } from "@/src/widgets/teacher-list-for-delete";

export async function fetchAllTeachers(search?: string, page?: string) {
  return sfwr(api.admin.getUsers, {
    role: "teacher",
    page: page ? Number.parseInt(page) : undefined,
    search: search,
  });
}

export default async function AllTeachersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; p: string }>;
}) {
  const { q, p } = await searchParams;
  const result = await loadRestrictedPage(() => fetchAllTeachers(q, p));
  if (!result)
    return (
      <div className="flex w-full flex-col gap-3">
        <Typography.Heading>Управление</Typography.Heading>
        <Typography.Body>
          Управление доступно только администраторам.
        </Typography.Body>
        <Link
          className="inline-flex min-h-11 items-center self-start text-primary-hover underline"
          href={Endpoint.ALL_COURSES}
        >
          В каталог курсов
        </Link>
      </div>
    );
  const { total_pages, users } = result;

  return (
    <div className="w-full gap-6 flex flex-col">
      <div className="flex flex-col gap-3 md:flex-row md:justify-between md:items-center w-full">
        <div className="flex flex-col gap-1">
          <Typography.Title className="text-dark-gray">
            Преподаватели
          </Typography.Title>
          <Typography.Body className="text-light-gray">
            Информация обо всех преподавателях курсов
          </Typography.Body>
        </div>
        <div className="flex min-w-0 items-center gap-3">
          <TeacherAction.Create />
          <QuerySearch />
        </div>
      </div>
      <div className="w-full gap-4 flex flex-col">
        <TeacherListForDelete users={users} />
      </div>
      <QueryPagination total={total_pages} />
    </div>
  );
}

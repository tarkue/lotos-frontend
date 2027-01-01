"use client";
import { getFullName } from "@/src/entity/user";
import { ApplicationAction } from "@/src/features/application-action";
import { QueryPagination } from "@/src/features/pagination";
import { Input } from "@/src/shared/ui/input";
import { useState } from "react";
import { CourseApplicationResponseDTO } from "@/src/shared/api/dto/teacher.dto";
import { TableBuilder } from "@/src/shared/ui/table";
import { Typography } from "@/src/shared/ui/typography";

function ActionWrapper({ row }: { row: CourseApplicationResponseDTO }) {
  return (
    <ApplicationAction
      key={row.id}
      id={row.id}
      courseId={row.course.id}
      userId={row.user.id}
    />
  );
}

export const ApplicationList = ({
  applications,
  total,
  pageSize,
}: {
  applications: CourseApplicationResponseDTO[];
  total: number;
  pageSize: number;
}) => {
  const totalPages = Math.ceil(total / pageSize);

  // The API supports status and pagination only.
  const [search, setSearch] = useState("");
  const query = search.trim().toLowerCase();
  const visible = applications.filter(({ user }) =>
    [getFullName(user), user.email, user.group_name].some((value) =>
      value?.toLowerCase().includes(query),
    ),
  );

  return (
    <div className="w-full flex flex-col gap-3">
      <div className="flex flex-col gap-3 md:flex-row md:justify-between w-full md:items-center">
        <div className="flex flex-col gap-1 w-full">
          <Typography.Title className="text-dark-gray">
            Заявки на курс
          </Typography.Title>
          <Typography.Body className="text-light-gray">
            Ожидают решения
          </Typography.Body>
        </div>
        <div className="w-full max-w-[280px]">
          <Input
            type="search"
            aria-label="Поиск заявок на странице"
            placeholder="Найти на странице"
            value={search}
            onChange={(event) => setSearch(event.currentTarget.value)}
          />
        </div>
      </div>
      <TableBuilder
        data={visible}
        columns={[
          {
            key: "user",
            cell: (_, { user }) =>
              getFullName(user).trim() || user.email || `Студент №${user.id}`,
            header: "Студент",
          },
          {
            key: "user.group_name",
            cell: (_, { user }) => user.group_name?.trim() || "—",
            header: "Группа",
          },
          {
            key: "applied_at",
            header: "Дата заявки",
            cell: (value) =>
              new Date(value as string).toLocaleDateString("ru-RU", {
                day: "2-digit",
                month: "2-digit",
                year: "numeric",
              }),
          },
        ]}
        action={ActionWrapper}
      />
      {totalPages > 1 && (
        <QueryPagination alias="applications_p" total={totalPages} />
      )}
    </div>
  );
};

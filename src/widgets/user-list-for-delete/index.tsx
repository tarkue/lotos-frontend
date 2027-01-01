"use client";
import { CourseProps } from "@/src/entity/course";
import { getFullName } from "@/src/entity/user";
import { QuerySearch } from "@/src/features/search";
import { generateDeleteFromCourse } from "@/src/features/user-action";
import { QueryPagination } from "@/src/features/pagination";
import type { EnrolledStudentsListResponse } from "@/src/shared/api/exports";
import { TableBuilder } from "@/src/shared/ui/table";
import { Typography } from "@/src/shared/ui/typography";

export const UserListForDelete = ({
  students: users,
  total_pages,
  canRemove,
  course,
}: EnrolledStudentsListResponse & { canRemove: boolean } & CourseProps) => {
  const DeleteUserAction = generateDeleteFromCourse(course);

  const ActionWrapper: React.FC<{ row: (typeof users)[0] }> = ({ row }) => {
    const DeleteAction = DeleteUserAction;
    return <DeleteAction user={row.user} />;
  };

  return (
    <div className="w-full flex flex-col gap-3">
      <div className="flex flex-col gap-3 md:flex-row md:justify-between w-full md:items-center">
        <div className="flex flex-col gap-1 w-full">
          <Typography.Title className="text-dark-gray">
            Студенты курса
          </Typography.Title>
          <Typography.Body className="text-light-gray">
            Все люди, обучающиеся на курсе
          </Typography.Body>
        </div>
        <div className="flex gap-3 w-full md:justify-end">
          <QuerySearch alias="students_q" />
        </div>
      </div>
      <TableBuilder
        data={users}
        columns={[
          {
            key: "user",
            header: "Пользователь",
            cell: (value, row) => {
              const r = row as (typeof users)[0];
              return (
                getFullName(r.user).trim() ||
                r.user.email ||
                `Студент №${r.user.id}`
              );
            },
          },
          {
            key: "user.group_name",
            cell: (_, { user }) => user.group_name?.trim() || "—",
            header: "Группа",
          },
        ]}
        action={canRemove ? ActionWrapper : undefined}
      />
      <QueryPagination alias="students_p" total={total_pages} />
    </div>
  );
};

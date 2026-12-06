"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/src/shared/api";
import { DOCUMENT_PAGE_SIZE } from "@/src/shared/api/controllers/document-requests.controller";
import type { UserListResponseDTO } from "@/src/shared/api/dto/admin.dto";
import { Button } from "@/src/shared/ui/button";
import { Input } from "@/src/shared/ui/input";
import { errorMessage } from "@/src/features/document-requests/file";
import { Pages, FetchError } from "./common";

function GroupEditor({
  student,
  groups,
  onSaved,
}: {
  student: UserListResponseDTO;
  groups: string[];
  onSaved: () => void;
}) {
  const initial = student.document_group_name ?? "";
  const [name, setName] = useState(initial);
  const save = useMutation({
    mutationFn: () =>
      api.admin.updateUser(student.id, {
        document_group_name: name.trim() || null,
      }),
    onSuccess: onSaved,
  });
  const options = Array.from(
    new Set([
      ...groups,
      ...(student.group_name?.trim() ? [student.group_name.trim()] : []),
    ]),
  );
  const listId = `student-groups-${student.id}`;
  return (
    <form
      className="space-y-2 pt-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!save.isPending && name.trim() !== initial) save.mutate();
      }}
    >
      <label>
        Группа для документов
        <Input
          list={listId}
          maxLength={100}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <datalist id={listId}>
        {options.map((option) => (
          <option key={option} value={option} />
        ))}
      </datalist>
      <Button
        type="submit"
        disabled={save.isPending || name.trim() === initial}
      >
        Сохранить группу
      </Button>
      {save.isError && <p role="alert">{errorMessage(save.error)}</p>}
    </form>
  );
}

export function DocumentGroups() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  const [editing, setEditing] = useState<number | null>(null);
  const [notice, setNotice] = useState("");
  const client = useQueryClient();
  const groups = useQuery({
    queryKey: ["document-groups"],
    queryFn: () => api.documents.groups(),
  });
  const list = useQuery({
    queryKey: ["document-students", term, page],
    queryFn: () =>
      api.admin.getUsers({
        role: "student",
        search: term,
        page,
        page_size: DOCUMENT_PAGE_SIZE,
      }),
  });
  return (
    <section className="space-y-4 rounded-2xl bg-white p-4 sm:p-6">
      <h2 className="text-xl font-medium">Группы для документов</h2>
      <p>
        Назначьте ученику группу для будущих запросов. Группу в обычном профиле
        ученик указывает сам.
      </p>
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          setTerm(search.trim());
          setEditing(null);
          setNotice("");
        }}
      >
        <label className="min-w-0">
          Имя или почта ученика
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <Button type="submit" variant="secondary">
          Найти
        </Button>
      </form>
      {notice && <p role="status">{notice}</p>}
      {list.isError ? (
        <FetchError error={list.error} retry={() => list.refetch()} />
      ) : list.isPending ? (
        <p>Загрузка учеников…</p>
      ) : (
        <>
          {!list.data.total && <p>Ученики не найдены</p>}
          <ul className="divide-y divide-base-border">
            {list.data.users.map((student) => (
              <li key={student.id} className="py-3 space-y-1">
                <p className="font-medium break-words">
                  {student.last_name} {student.first_name}
                </p>
                <p className="text-sm break-all">{student.email}</p>
                <p className="break-words">
                  В профиле: {student.group_name || "не указана"}
                </p>
                <p className="break-words">
                  Для документов:{" "}
                  {student.document_group_name || "не назначена"}
                </p>
                <Button
                  variant="secondary"
                  aria-expanded={editing === student.id}
                  onClick={() => {
                    setNotice("");
                    setEditing(editing === student.id ? null : student.id);
                  }}
                >
                  {editing === student.id ? "Закрыть" : "Назначить группу"}
                </Button>
                {editing === student.id && (
                  <GroupEditor
                    student={student}
                    groups={groups.data ?? []}
                    onSaved={() => {
                      setEditing(null);
                      setNotice("Назначение сохранено");
                      void client.invalidateQueries({
                        queryKey: ["document-students"],
                      });
                      void client.invalidateQueries({
                        queryKey: ["document-groups"],
                      });
                    }}
                  />
                )}
              </li>
            ))}
          </ul>
          <Pages
            page={page}
            total={list.data.total}
            onPage={(p) => {
              setPage(p);
              setEditing(null);
              setNotice("");
            }}
          />
        </>
      )}
    </section>
  );
}

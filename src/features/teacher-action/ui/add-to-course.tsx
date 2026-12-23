"use client";
import { getFullName } from "@/src/entity/user";
import { api } from "@/src/shared/api";
import { EditorResponseDTO } from "@/src/shared/api/dto/teacher.dto";
import { Button } from "@/src/shared/ui/button";
import { CheckboxField } from "@/src/shared/ui/checkbox";
import { Icon } from "@/src/shared/ui/icon";
import { Input } from "@/src/shared/ui/input";
import {
  ModalSaveButton,
  useModalDraft,
  useModals,
} from "@/src/shared/ui/modal";
import { ScrollArea } from "@/src/shared/ui/scroll-area";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";

const AdditionalList = ({
  editors,
  courseId,
}: {
  editors: EditorResponseDTO[];
  courseId: number;
}) => {
  const router = useRouter();
  const { clear } = useModals();
  const [search, setSearch] = useState<string>("");
  const [selectedUsers, setSelectedUsers] = useState(
    () => new Set(editors.map((editor) => editor.user.id)),
  );
  useModalDraft(
    selectedUsers.size !== editors.length ||
      editors.some((editor) => !selectedUsers.has(editor.user.id)),
  );
  const { data } = useQuery({
    queryKey: ["allUsers", search],
    queryFn: () =>
      api.admin.getUsers({
        role: "teacher",
        search: search !== "" ? search : undefined,
      }),
  });

  const handleSubmit: React.FormEventHandler<HTMLFormElement> = (e) => {
    e.preventDefault();
    const editorsForDelete = editors.filter(
      (editor) => !selectedUsers.has(editor.user.id),
    );
    const editorsIdsForAdd = [...selectedUsers].filter(
      (id) => !editors.some((editor) => editor.user.id === id),
    );

    editorsForDelete.forEach(
      async (editor) => await api.teacher.removeEditor(courseId, editor.id),
    );

    editorsIdsForAdd.forEach(
      async (editor) =>
        await api.teacher.addEditor(courseId, {
          user_id: editor,
        }),
    );

    clear();
    router.refresh();
  };
  return (
    <form className="flex flex-col gap-3 w-full" onSubmit={handleSubmit}>
      <Input
        placeholder="Искать..."
        value={search}
        onChange={(e) => setSearch(e.currentTarget.value)}
      />
      <div className="w-full">
        <ScrollArea className="w-full overflow-y-hidden">
          <div className="flex flex-col gap-2 w-full">
            {data?.users.map((el) => {
              return (
                <div key={el.id} className="flex w-full items-center gap-1">
                  <CheckboxField
                    checked={selectedUsers.has(el.id)}
                    onChange={(event) => {
                      const checked = event.currentTarget.checked;
                      setSelectedUsers((previous) => {
                        const next = new Set(previous);
                        if (checked) next.add(el.id);
                        else next.delete(el.id);
                        return next;
                      });
                    }}
                    name="editors"
                    value={el.id}
                    field={getFullName(el)}
                  />
                </div>
              );
            })}
          </div>
        </ScrollArea>
      </div>
      <div className="flex justify-end">
        <ModalSaveButton variant="primary" type="submit" />
      </div>
    </form>
  );
};

export const AddToCourse = ({
  editors,
  courseId,
}: {
  editors: EditorResponseDTO[];
  courseId: number;
}) => {
  const { addModal } = useModals();

  const handle = () => {
    addModal({
      title: "Изменить преподавательский состав",
      fields: <AdditionalList courseId={courseId} editors={editors} />,
    });
  };
  return (
    <Button
      aria-label="Изменить преподавательский состав"
      className="size-11 shrink-0"
      variant="ghost"
      size="small"
      onClick={handle}
    >
      <Icon glyph="change" color="dark-gray" size="20" />
    </Button>
  );
};

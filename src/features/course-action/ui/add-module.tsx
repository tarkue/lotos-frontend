"use client";
import { CourseProps } from "@/src/entity/course";
import { api } from "@/src/shared/api";
import { formatEndpoint } from "@/src/shared/libs/endpoint";
import { Endpoint } from "@/src/shared/models/endpoint-enum";
import { Button } from "@/src/shared/ui/button";
import { Input } from "@/src/shared/ui/input";
import { useModals } from "@/src/shared/ui/modal";
import { toast } from "@/src/shared/ui/toast";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { isAxiosError } from "axios";

const ModalContent: React.FC<CourseProps> = ({ course }) => {
  const router = useRouter();
  const { clear } = useModals();
  const [title, setTitle] = useState("");
  const [saving, setSaving] = useState(false);
  const name = title.trim();

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!name || saving) return;

    setSaving(true);
    try {
      const position =
        Math.max(
          0,
          ...(course.modules ?? []).map((module) => module.position),
        ) + 1;
      const createdModule = await api.teacher.createModule(course.id, {
        title: name,
        position,
      });
      clear();
      router.push(
        formatEndpoint(Endpoint.MODULE, [
          createdModule.course_id,
          createdModule.id,
        ]),
      );
      router.refresh();
    } catch (error) {
      toast({
        title: "Не удалось создать модуль",
        description:
          isAxiosError(error) && error.response?.status === 403
            ? "У вас нет прав на редактирование этого курса"
            : "Попробуйте ещё раз",
        variant: "warning",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <Input
        aria-label="Название модуля"
        placeholder="Название модуля"
        value={title}
        maxLength={255}
        required
        onChange={(e) => setTitle(e.currentTarget.value)}
      />
      <Button
        variant="primary"
        type="submit"
        disabled={!name || saving}
        className="w-min"
      >
        {saving ? "Создаём…" : "Создать"}
      </Button>
    </form>
  );
};

export const AddModule: React.FC<CourseProps> = ({ course }) => {
  const { addModal } = useModals();

  const handle = () => {
    addModal({
      title: "Создать модуль",
      fields: <ModalContent course={course} />,
      maxWidth: "700px",
    });
  };
  return (
    <Button variant="primary" onClick={handle} className="md:w-min w-full">
      Добавить модуль
    </Button>
  );
};

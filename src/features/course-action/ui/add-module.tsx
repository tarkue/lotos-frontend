"use client";
import { CourseProps } from "@/src/entity/course";
import { api, getApiErrorMessage } from "@/src/shared/api";
import { formatEndpoint } from "@/src/shared/libs/endpoint";
import { Endpoint } from "@/src/shared/models/endpoint-enum";
import { Button } from "@/src/shared/ui/button";
import { Input } from "@/src/shared/ui/input";
import { useModalDraft, useModals } from "@/src/shared/ui/modal";
import { useAuth } from "@/src/shared/api/context/auth-context";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

const ModalContent = ({ course, owner }: CourseProps & { owner: number }) => {
  const router = useRouter();
  const { role, isLoading, user } = useAuth();
  const close = useModalDraft(false);
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const allowed =
    !!role && role === course.managementRole && user?.id === owner;
  useEffect(() => {
    if (!allowed) close();
  }, [allowed, close]);
  if (!allowed) return null;
  const submit = async () => {
    if (pending || isLoading || !title.trim() || !course.modules) return;
    setPending(true);
    setError("");
    try {
      const created = await api.teacher.createModule(course.id, {
        title: title.trim(),
        position: course.modules.length + 1,
      });
      close();
      router.push(
        formatEndpoint(Endpoint.MODULE, [created.course_id, created.id]),
      );
    } catch (cause) {
      setError(getApiErrorMessage(cause));
      setPending(false);
    }
  };
  return (
    <>
      <Input
        aria-label="Название модуля"
        placeholder="Название модуля"
        value={title}
        maxLength={255}
        disabled={pending || isLoading}
        onChange={(e) => setTitle(e.currentTarget.value)}
      />
      {error && (
        <p role="alert" className="text-red">
          {error}
        </p>
      )}
      <Button
        loading={pending}
        disabled={isLoading || !title.trim()}
        onClick={submit}
      >
        Создать
      </Button>
    </>
  );
};

export const AddModule: React.FC<CourseProps> = ({ course }) => {
  const { addModal } = useModals();
  const { user, role, isLoading } = useAuth();
  if (
    !user ||
    isLoading ||
    !role ||
    role !== course.managementRole ||
    !course.modules
  )
    return null;

  const handle = () => {
    addModal({
      title: "Создать модуль",
      fields: <ModalContent course={course} owner={user.id} />,
      maxWidth: "700px",
    });
  };
  return (
    <Button variant="primary" onClick={handle} className="md:w-min w-full">
      Добавить модуль
    </Button>
  );
};

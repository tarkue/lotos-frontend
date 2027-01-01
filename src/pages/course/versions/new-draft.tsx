import { useIsMutating, useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, getApiErrorMessage } from "@/src/shared/api";
import { Endpoint } from "@/src/shared/models/endpoint-enum";
import { Button } from "@/src/shared/ui/button";
import { Input } from "@/src/shared/ui/input";
import { useLocalInput } from "./local";
import { titleSchema, action, jumpLink, panel, type Draft } from "./model";

export function NewDraft({ user }: { user: number }) {
  const [title = "", update] = useLocalInput<string>(user);
  const router = useRouter();
  const mutationKey = ["create-course-draft", user];
  // A pending creation can outlive this page when the user opens the catalog.
  const busy = useIsMutating({ mutationKey }) > 0;
  const create = useMutation({
    mutationKey,
    retry: false,
    mutationFn: async (title: string) => {
      const draft = await api.request<Draft>({
        url: "/course-drafts",
        method: "POST",
        data: { title },
      });
      if (!Number.isSafeInteger(draft?.course_id) || draft.course_id < 1)
        throw new Error();
      return draft.course_id;
    },
    onSuccess: (id) => {
      update();
      if (window.location.pathname === "/catalog/versions/new")
        router.replace("/catalog/courses/" + id + "?version=draft");
    },
  });

  if (create.data)
    return (
      <Link
        className={jumpLink}
        href={"/catalog/courses/" + create.data + "?version=draft"}
      >
        Открыть созданный черновик
      </Link>
    );
  return (
    <DraftForm
      title={title}
      busy={busy}
      error={
        create.isError
          ? getApiErrorMessage(
              create.error,
              "Не удалось создать черновик. Попробуйте ещё раз.",
            )
          : undefined
      }
      change={(next) => {
        update(next);
        create.reset();
      }}
      create={() => create.mutate(title.trim())}
      cancel={() => {
        update();
        router.replace(Endpoint.CREATED_COURSES);
      }}
    />
  );
}

export function DraftForm({
  title,
  busy,
  error,
  change,
  create,
  cancel,
}: {
  title: string;
  busy: boolean;
  error?: string;
  change: (title: string) => void;
  create: () => void;
  cancel: () => void;
}) {
  return (
    <form
      className={panel + " max-w-2xl"}
      onSubmit={(event) => {
        event.preventDefault();
        if (!busy && titleSchema.safeParse(title).success) create();
      }}
    >
      <p className="text-dark-gray">До публикации курс скрыт от учеников.</p>
      <Input
        label="Название курса"
        required
        maxLength={255}
        autoComplete="off"
        disabled={busy}
        value={title}
        onChange={(e) => change(e.target.value)}
      />
      {error && (
        <p role="alert" className="text-red">
          {error}
        </p>
      )}
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button
          type="submit"
          className={action}
          disabled={!titleSchema.safeParse(title).success}
          loading={busy}
        >
          Создать черновик
        </Button>
        <Button
          type="button"
          className={action}
          variant="secondary"
          disabled={busy}
          onClick={cancel}
        >
          Отмена
        </Button>
      </div>
    </form>
  );
}

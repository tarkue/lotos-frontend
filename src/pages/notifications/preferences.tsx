import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { NoticeContext } from "./notice-context";
import { useContext, useRef } from "react";
import {
  events,
  noticeKeys,
  type Settings,
  type Kind,
  type Channels,
} from "@/src/entity/notice";
import { getApiErrorMessage } from "@/src/shared/api";
import { NoticeCheckbox } from "./notice-checkbox";
import { Button } from "@/src/shared/ui/button";

const labels = { in_app: "В Лотосе", email: "Почта" };
function ChannelRow({
  kind,
  channels,
  userId,
}: {
  kind: Kind;
  channels: Channels;
  userId: number;
}) {
  const notices = useContext(NoticeContext);
  const client = useQueryClient();
  const key = noticeKeys(userId).settings;
  const inputs = useRef<
    Partial<Record<keyof Channels, HTMLInputElement | null>>
  >({});
  const save = useMutation({
    mutationFn: ({
      channel,
      checked,
    }: {
      checked: boolean;
      channel: keyof Channels;
    }) => notices.save(kind, { ...channels, [channel]: checked }),
    onSuccess: async (saved) => {
      if (client.isFetching({ queryKey: key })) {
        await client.invalidateQueries({ queryKey: key });
        return;
      }
      client.setQueryData<Settings>(
        key,
        (old) => old && { ...old, [kind]: saved },
      );
    },
  });
  const value = save.isPending
    ? { ...channels, [save.variables.channel]: save.variables.checked }
    : channels;
  return (
    <fieldset
      className="min-w-0 scroll-mt-(--header-height) px-4 py-3 sm:px-6"
      onFocus={(event) => {
        if (event.target.matches(":focus-visible"))
          event.currentTarget.scrollIntoView({ block: "nearest" });
      }}
    >
      <legend className="sr-only">{events[kind]}</legend>
      <div className="grid items-center gap-2 sm:grid-cols-[1fr_45%]">
        <span aria-hidden className="font-semibold">
          {events[kind]}
        </span>
        <div className="grid min-h-11 grid-cols-2 items-center gap-2">
          {(Object.keys(labels) as (keyof Channels)[]).map((channel) => (
            <NoticeCheckbox
              key={channel}
              ref={(input) => {
                inputs.current[channel] = input;
              }}
              field={labels[channel]}
              checked={value[channel]}
              aria-disabled={save.isPending}
              onChange={() => {
                if (!save.isPending)
                  save.mutate({
                    checked: !channels[channel],
                    channel,
                  });
              }}
            />
          ))}
        </div>
      </div>
      <p role="status" className="text-sm text-dark-gray">
        {save.isPending ? "Сохраняем…" : save.isSuccess ? "Сохранено" : ""}
      </p>
      {save.isError && (
        <div className="flex flex-wrap items-center gap-2">
          <p role="alert" className="text-danger">
            {events[kind]} · {labels[save.variables.channel]}.{" "}
            {getApiErrorMessage(save.error)}
          </p>
          <Button
            variant="secondary"
            onClick={() => {
              inputs.current[save.variables.channel]?.focus();
              save.mutate(save.variables);
            }}
          >
            Повторить
          </Button>
        </div>
      )}
    </fieldset>
  );
}
export function Preferences({
  userId,
  active,
}: {
  userId: number;
  active: boolean;
}) {
  const notices = useContext(NoticeContext);
  const description = useRef<HTMLParagraphElement>(null);
  const settings = useQuery({
    queryKey: noticeKeys(userId).settings,
    queryFn: ({ signal }) => notices.settings(signal),
    enabled: active,
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
  return (
    <section hidden={!active}>
      <p
        ref={description}
        tabIndex={-1}
        className="mb-4 scroll-mt-24 text-dark-gray"
      >
        Выберите, где получать уведомления. Изменения сохраняются автоматически.
      </p>
      {settings.isFetching && <p role="status">Загрузка настроек…</p>}
      {settings.isError && (
        <>
          <p role="alert">{getApiErrorMessage(settings.error)}</p>
          <Button
            onClick={() => {
              description.current?.focus();
              void settings.refetch();
            }}
          >
            Повторить
          </Button>
        </>
      )}
      <fieldset
        disabled={settings.isFetching || settings.isError}
        className="min-w-0 divide-y divide-base-border rounded-2xl bg-white"
      >
        {settings.data &&
          (Object.keys(events) as Kind[]).map(
            (kind) =>
              settings.data[kind] && (
                <ChannelRow
                  key={kind}
                  kind={kind}
                  channels={settings.data[kind]}
                  userId={userId}
                />
              ),
          )}
      </fieldset>
    </section>
  );
}

import type { ReactNode } from "react";
import { Typography } from "@/src/shared/ui/typography";
import { ProgressBar } from "@/src/shared/ui/progress-bar";
import { type Subscription } from "./api";
import type { ConfirmedActions } from "./session";

const statuses = {
  active: "действует",
  scheduled: "запланирована",
  expired: "истекла",
  suspended: "приостановлена",
};
const date = (iso: string) =>
  new Date(iso).toLocaleString("ru-RU", {
    dateStyle: "medium",
    timeStyle: "short",
  });
function size(bytes: number) {
  const unit =
    bytes >= 2 ** 30 ? 3 : bytes >= 2 ** 20 ? 2 : bytes >= 1024 ? 1 : 0;
  return (
    (bytes / 1024 ** unit).toLocaleString("ru-RU", {
      maximumFractionDigits: 2,
    }) +
    " " +
    ["Б", "КиБ", "МиБ", "ГиБ"][unit]
  );
}

export function Overview({
  value: s,
  name,
  refresh,
  children,
}: {
  value: Subscription;
  name?: string;
  refresh?: ReactNode;
  children?: ReactNode;
}) {
  const q = s.storage;
  const occupied = q.used_bytes + q.reserved_bytes;
  return (
    <section className="grid min-w-0 grid-cols-1 gap-4 rounded-2xl bg-white p-4 sm:p-6 [overflow-wrap:anywhere]">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1 basis-44">
          <Typography.Subtitle component="h2">
            {name ?? "Организация"} · ID {s.tenant_id}
          </Typography.Subtitle>
          <span
            className={
              "mt-2 inline-block rounded-full px-3 py-1 text-sm " +
              (s.status === "active"
                ? "bg-status-success text-green"
                : "bg-status-warning text-yellow")
            }
          >
            Подписка {statuses[s.status]}
          </span>
        </div>
        {refresh}
      </div>
      <div className="grid grid-cols-1 gap-5 sm-2:grid-cols-2">
        <div className="grid content-start gap-2">
          <p>
            Действующий тариф <strong>{s.effective_plan}</strong>
          </p>
          <p className="text-sm text-dark-gray">
            Подписка {s.plan} · с {date(s.starts_at)}{" "}
            {s.ends_at ? "до " + date(s.ends_at) : "· бессрочно"}
          </p>
          <p className="text-sm">
            Конспекты лекций —{" "}
            {s.features.lecture_summaries ? "доступны" : "недоступны"}
            <br />
            Версии темы —{" "}
            {s.features.theme_versions ? "доступны" : "недоступны"}
          </p>
        </div>
        <div className="grid content-start gap-2">
          <p>
            Занято с резервом <strong>{size(occupied)}</strong> из{" "}
            {size(q.limit_bytes)}
          </p>
          {q.limit_bytes > 0 && (
            <ProgressBar
              label="Занято с учётом резерва"
              percent={(occupied / q.limit_bytes) * 100}
            />
          )}
          <p className="text-sm text-dark-gray">
            Свободно {size(q.available_bytes)} · в резерве{" "}
            {size(q.reserved_bytes)}
          </p>
          {(q.over_quota || !q.available_bytes) && (
            <p className="text-red">
              {q.over_quota ? "Лимит превышен" : "Нет свободного места"}. Новые
              загрузки недоступны.
            </p>
          )}
        </div>
      </div>
      {children}
    </section>
  );
}

export function RecentActions({ actions }: { actions: ConfirmedActions }) {
  const title = "Последние действия в этой вкладке";
  return (
    <section
      aria-label={title}
      className="grid min-w-0 gap-1 border-t border-base-border pt-3 text-sm"
    >
      <h3 className="font-semibold">{title}</h3>
      {actions.created && (
        <p>
          При создании указан домен <strong>{actions.created.hostname}</strong>
        </p>
      )}
      {actions.domain && (
        <p>
          Добавлен домен <strong>{actions.domain}</strong>
        </p>
      )}
      {actions.member && (
        <p>
          Роль «{actions.member.role === "teacher" ? "Преподаватель" : "Ученик"}
          » назначена пользователю ID {actions.member.id}
        </p>
      )}
    </section>
  );
}

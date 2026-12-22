import { ProgressBar } from "@/src/shared/ui/progress-bar";
import { type Subscription } from "./api";

const statuses = {
  active: "Действует",
  scheduled: "Запланирована",
  expired: "Истекла",
  suspended: "Приостановлена",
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
    " " +
    ["Б", "КиБ", "МиБ", "ГиБ"][unit]
  );
}

export function Overview({
  value: s,
  name,
}: {
  value: Subscription;
  name?: string;
}) {
  const q = s.storage;
  const occupied = q.used_bytes + q.reserved_bytes;
  return (
    <section className="grid gap-4 rounded-2xl bg-white p-4 sm:p-6 [overflow-wrap:anywhere]">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-semibold">
          {name ?? "Организация"}
          <span className="block text-sm font-normal">ID {s.tenant_id}</span>
        </h2>
        <span className="rounded-full bg-base-raised px-3 py-1 text-sm">
          Подписка · {statuses[s.status]}
        </span>
      </header>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="grid content-start gap-2">
          <p>
            Действующий тариф <strong>{s.effective_plan}</strong>
          </p>
          <p className="text-sm">
            Подписка {s.plan} с {date(s.starts_at)}{" "}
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
          <p className="text-sm">
            Свободно {size(q.available_bytes)} · в резерве{" "}
            {size(q.reserved_bytes)}
          </p>
          {(q.over_quota || !q.available_bytes) && (
            <p className="text-danger">
              {q.over_quota ? "Лимит превышен" : "Нет свободного места"}. Новые
              загрузки недоступны.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

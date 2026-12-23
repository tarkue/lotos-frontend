import { Button } from "../button";
import { ProgressBar } from "../progress-bar";

export type Transfer = {
  name: string;
  percent: number;
  phase:
    | "Подготовка"
    | "Загрузка"
    | "На паузе"
    | "Проверка"
    | "Отмена"
    | "Ошибка";
  error?: string;
  retry?: boolean;
  cancelFailed?: boolean;
};

export function TransferRow({
  transfer,
  toggle,
  cancel,
}: {
  transfer: Transfer;
  toggle: () => void;
  cancel: () => void;
}) {
  const { name, percent, phase, error, retry } = transfer;
  const action = retry
    ? "Повторить"
    : phase === "На паузе"
      ? "Продолжить"
      : phase === "Загрузка"
        ? "Пауза"
        : null;
  return (
    <div className="flex min-w-0 flex-col gap-3 rounded-xl border border-base-border p-3">
      <div className="flex items-center gap-2">
        <span className="min-w-0 flex-1 break-all text-sm" title={name}>
          {name.length > 60 ? (
            <>
              <span aria-hidden="true">
                {name.slice(0, 30)}…{name.slice(-20)}
              </span>
              <span className="sr-only">{name}</span>
            </>
          ) : (
            name
          )}
        </span>
        <span className="shrink-0 tabular-nums">{percent}%</span>
      </div>
      <ProgressBar percent={percent} label={name} />
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : (
        <p role="status" className="text-sm text-dark-gray">
          {phase}
          {phase === "На паузе" &&
            ". После перезагрузки выберите тот же файл в этой вкладке."}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {action && (
          <Button
            className="focus:ring-2 focus:ring-primary focus:ring-offset-2"
            type="button"
            variant="secondary"
            onClick={toggle}
          >
            {action}
          </Button>
        )}
        {phase !== "Проверка" && phase !== "Отмена" && (
          <Button
            className="focus:ring-2 focus:ring-primary focus:ring-offset-2"
            type="button"
            variant="muted"
            onClick={cancel}
          >
            {error && !retry && !transfer.cancelFailed
              ? "Выбрать заново"
              : "Отменить"}
          </Button>
        )}
      </div>
    </div>
  );
}

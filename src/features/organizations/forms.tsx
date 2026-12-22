import { createContext, useContext, useState, type ReactNode } from "react";
import { Button } from "@/src/shared/ui/button";
import { Input } from "@/src/shared/ui/input";
import { NativeSelect } from "@/src/shared/ui/native-select";
import {
  addDomain,
  assignRole,
  createOrganization,
  failure,
  saveSubscription,
  type Subscription,
} from "./api";

export function IdInput({
  label,
  defaultValue,
}: {
  label: string;
  defaultValue?: number;
}) {
  return (
    <Input
      name="id"
      defaultValue={defaultValue}
      label={label}
      type="number"
      required
      min={1}
      max={Number.MAX_SAFE_INTEGER}
    />
  );
}
function Domain() {
  return (
    <Input
      label="Домен без https://"
      name="hostname"
      placeholder="school.example.ru"
      required
      pattern="[^\/\s]+"
      autoCapitalize="none"
    />
  );
}
export const Saving = createContext((busy: boolean) => {
  void busy;
});
function reveal(node: HTMLParagraphElement | null) {
  node?.scrollIntoView({ block: "nearest" });
}
function Action({
  title,
  button,
  children,
  submit,
  resetOnSuccess = false,
}: {
  title: string;
  button: string;
  children: ReactNode;
  resetOnSuccess?: boolean;
  submit: (data: FormData) => Promise<string>;
}) {
  const saving = useContext(Saving);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  return (
    <details className="min-w-0 rounded-2xl bg-white px-4 sm:px-6">
      <summary className="cursor-pointer rounded-lg py-4 font-semibold hover:text-primary-hover focus-visible:outline-primary-hover">
        {title}
      </summary>
      <form
        onChange={() => {
          setMessage("");
          setError("");
        }}
        onSubmit={async (event) => {
          event.preventDefault();
          if (busy) return;
          const form = event.currentTarget;
          const data = new FormData(form);
          setBusy(true);
          saving(true);
          setMessage("");
          setError("");
          try {
            setMessage(await submit(data));
            if (resetOnSuccess) form.reset();
          } catch (e) {
            setError(e instanceof RangeError ? e.message : failure(e));
          } finally {
            setBusy(false);
            saving(false);
          }
        }}
      >
        <fieldset
          disabled={busy}
          className="grid min-w-0 gap-4 pb-5 [overflow-wrap:anywhere]"
        >
          {children}
          <Button className="sm:justify-self-start" loading={busy}>
            {button}
          </Button>
          {error && (
            <p ref={reveal} role="alert" className="text-danger">
              {error}
            </p>
          )}
          {message && (
            <p ref={reveal} role="status">
              {message}
            </p>
          )}
        </fieldset>
      </form>
    </details>
  );
}
export function Create({
  onCreate,
}: {
  onCreate: (target: { id: number; name: string }) => void;
}) {
  return (
    <Action
      resetOnSuccess
      title="Новая организация"
      button="Создать организацию"
      submit={async (data) => {
        const name = String(data.get("name")).trim();
        if (!name) throw new RangeError("Укажите название организации.");
        const target = await createOrganization(
          name,
          String(data.get("hostname")).trim(),
        );
        onCreate(target);
        return "Создана организация " + target.name + " · ID " + target.id;
      }}
    >
      <Input
        name="name"
        label="Название организации"
        required
        maxLength={160}
      />
      <Domain />
    </Action>
  );
}

function local(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}
function timestamp(value: string, original: string | null) {
  if (value === local(original)) return original;
  return value ? new Date(value).toISOString() : null;
}
export function Actions({
  value: s,
  onSave,
}: {
  value: Subscription;
  onSave: (s: Subscription) => void;
}) {
  const id = s.tenant_id;
  return (
    <>
      <Action
        title="Тариф и срок подписки"
        button="Сохранить подписку"
        submit={async (data) => {
          const starts_at = timestamp(String(data.get("start")), s.starts_at);
          const ends_at = timestamp(String(data.get("end")), s.ends_at);
          if (
            ends_at &&
            Date.parse(ends_at) <= Date.parse(starts_at ?? s.starts_at)
          )
            throw new RangeError("Окончание должно быть позже начала.");
          const saved = await saveSubscription(s, data, starts_at, ends_at);
          onSave(saved);
          return "Подписка сохранена.";
        }}
      >
        <p>
          Организация ID {id}. Вне срока действия и при приостановке доступен
          тариф Default.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <label>
            Тариф
            <NativeSelect name="plan" defaultValue={s.plan}>
              {["Default", "Plus", "Pro"].map((p) => (
                <option key={p}>{p}</option>
              ))}
            </NativeSelect>
          </label>
          <label>
            Состояние
            <NativeSelect
              name="status"
              defaultValue={s.status === "suspended" ? "suspended" : "active"}
            >
              <option value="active">По сроку действия</option>
              <option value="suspended">Приостановить</option>
            </NativeSelect>
          </label>
          <label>
            Начало
            <Input
              type="datetime-local"
              required
              name="start"
              defaultValue={local(s.starts_at)}
            />
          </label>
          <label>
            Окончание
            <Input
              type="datetime-local"
              name="end"
              defaultValue={local(s.ends_at)}
            />
          </label>
        </div>
        <p className="text-sm">
          Местное время. Без даты окончания подписка бессрочная.
        </p>
      </Action>
      <Action
        resetOnSuccess
        title="Добавить домен"
        button="Привязать домен"
        submit={async (data) => {
          const result = await addDomain(
            id,
            String(data.get("hostname")).trim(),
          );
          return (
            "Домен " + result.hostname + " добавлен к организации ID " + id
          );
        }}
      >
        <p>Организация ID {id}</p>
        <Domain />
      </Action>
      <Action
        resetOnSuccess
        title="Назначить роль участнику"
        button="Назначить роль"
        submit={async (data) => {
          const result = await assignRole(
            id,
            Number(data.get("id")),
            String(data.get("role")),
          );
          return (
            "Пользователь ID " +
            result.user_id +
            " · " +
            (result.role === "teacher" ? "Преподаватель" : "Ученик") +
            " · организация ID " +
            id
          );
        }}
      >
        <p>Роль заменит прежнюю в организации ID {id}.</p>
        <IdInput label="ID пользователя" />
        <label>
          Роль
          <NativeSelect name="role" required defaultValue="">
            <option disabled value="">
              Выберите роль
            </option>
            <option value="student">Ученик</option>
            <option value="teacher">Преподаватель</option>
          </NativeSelect>
        </label>
      </Action>
    </>
  );
}

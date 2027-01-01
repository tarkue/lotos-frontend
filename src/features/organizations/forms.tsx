import { useId, useState, type ComponentProps } from "react";
import { CalendarDays, Globe, UserRound } from "lucide-react";
import { Input } from "@/src/shared/ui/input";
import { SelectField } from "@/src/shared/ui/select/field";
import { RadioButton } from "@/src/shared/ui/radio";
import { Action, Disclosure, useEditing } from "./action";
import { FieldError } from "./errors";
import { invalidId, parseId, type Subscription, type MemberRole } from "./api";

import styles from "./organizations.module.css";

function TextField({
  label,
  id,
  className = "",
  ...props
}: ComponentProps<typeof Input>) {
  const generated = useId();
  return (
    <div className="grid min-w-0 gap-1">
      <label htmlFor={id ?? generated} className="text-sm font-semibold">
        {label}
      </label>
      <Input
        id={id ?? generated}
        className={styles.field + " " + className}
        floatingLabel={false}
        {...props}
      />
    </div>
  );
}

function hostname(data: FormData) {
  const value = String(data.get("hostname")).trim();
  if (!value || /[\s/]/.test(value))
    throw new FieldError(
      "hostname",
      "Проверьте домен. Укажите имя без протокола и пути.",
    );
  return value;
}

function Domain(props: {
  defaultValue?: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
}) {
  return (
    <TextField
      label="Домен без https://"
      name="hostname"
      placeholder="school.example.ru"
      required
      autoCapitalize="none"
      autoCorrect="off"
      spellCheck={false}
      {...props}
    />
  );
}

export const createTitle = "Новая организация";
export function Create({
  onCreate,
}: {
  onCreate: (target: { id: number; name: string }) => void;
}) {
  const { client, record } = useEditing();
  return (
    <Action
      operation="create"
      resetOnSuccess
      title={createTitle}
      button="Создать организацию"
      submit={async (data) => {
        const name = String(data.get("name")).trim();
        if (!name)
          throw new FieldError("name", "Укажите название организации.");
        const primary = hostname(data);
        const target = await client.createOrganization(name, primary);
        record(target.id, {
          created: { name: target.name, hostname: primary },
        });
        onCreate(target);
        return (
          "Создана организация " +
          target.name +
          " · ID " +
          target.id +
          " · домен при создании " +
          primary
        );
      }}
    >
      {(describe, initial) => (
        <>
          <TextField
            name="name"
            defaultValue={initial.name}
            label="Название организации"
            required
            maxLength={160}
            {...describe("name")}
          />
          <Domain defaultValue={initial.hostname} {...describe("hostname")} />
        </>
      )}
    </Action>
  );
}

const memberTitle = "Назначить роль участнику";
type RoleTarget = {
  memberId: string;
  detailsRef: React.Ref<HTMLDetailsElement>;
};
function Member({ id, memberId, detailsRef }: { id: number } & RoleTarget) {
  const { client, drafts, record } = useEditing();
  const prefix = useId();
  const [role, setRole] = useState<MemberRole | undefined>(() => {
    const initial = drafts.member?.fields.role;
    if (initial === "student" || initial === "teacher") return initial;
  });
  return (
    <Disclosure
      detailsRef={detailsRef}
      operation="member"
      title={memberTitle}
      icon={UserRound}
    >
      <Action
        operation="member"
        title={memberTitle}
        resetOnSuccess
        button="Назначить роль"
        disabled={!role}
        onReset={() => setRole(undefined)}
        submit={async (data) => {
          const user = parseId(String(data.get("id")));
          if (!user) throw new FieldError("id", invalidId);
          if (!role) throw new FieldError("", "Выберите роль.");
          const result = await client.assignRole(id, user, role);
          if (
            result.tenant_id !== id ||
            result.user_id !== user ||
            result.role !== role
          )
            throw new FieldError(
              "",
              "Не удалось подтвердить назначение роли. Проверьте организацию и пользователя.",
            );
          record(id, { member: { id: result.user_id, role: result.role } });
          return (
            "Пользователь ID " +
            result.user_id +
            " · " +
            (result.role === "teacher" ? "Преподаватель" : "Ученик") +
            " · организация ID " +
            result.tenant_id
          );
        }}
      >
        {(describe, initial) => (
          <>
            <p className="text-sm text-dark-gray">
              Организация ID {id}. Новая роль заменит прежнюю.
            </p>
            <TextField
              id={memberId}
              defaultValue={initial.id}
              label="ID пользователя"
              name="id"
              inputMode="numeric"
              autoComplete="off"
              className="max-w-72"
              required
              {...describe("id")}
            />
            <fieldset className="min-w-0">
              <legend className="text-sm font-semibold">Роль</legend>
              <div className="flex flex-wrap gap-x-6">
                {(["student", "teacher"] as const).map((value) => (
                  <div key={value} className="flex items-center">
                    <RadioButton
                      id={prefix + value}
                      required
                      name="role"
                      value={value}
                      checked={role === value}
                      onChange={() => setRole(value)}
                    />
                    <label
                      htmlFor={prefix + value}
                      className="flex min-h-11 cursor-pointer items-center pl-2"
                    >
                      {value === "teacher" ? "Преподаватель" : "Ученик"}
                    </label>
                  </div>
                ))}
              </div>
            </fieldset>
          </>
        )}
      </Action>
    </Disclosure>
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
  planVersion,
  memberId,
  detailsRef,
  value: s,
  onSave,
}: {
  value: Subscription;
  planVersion: number;
  onSave: (s: Subscription) => void;
} & RoleTarget) {
  const { client, busy, record } = useEditing();
  const id = s.tenant_id;
  const domainTitle = "Добавить домен";
  const planTitle = "Тариф и срок подписки";
  return (
    <>
      <Member id={id} memberId={memberId} detailsRef={detailsRef} />
      <Disclosure operation="domain" title={domainTitle} icon={Globe}>
        <Action
          operation="domain"
          resetOnSuccess
          title={domainTitle}
          button="Привязать домен"
          submit={async (data) => {
            const result = await client.addDomain(id, hostname(data));
            record(id, { domain: result.hostname });
            return (
              "Домен " + result.hostname + " добавлен к организации ID " + id
            );
          }}
        >
          {(describe, initial) => (
            <>
              <p className="text-sm text-dark-gray">Организация ID {id}</p>
              <Domain
                defaultValue={initial.hostname}
                {...describe("hostname")}
              />
            </>
          )}
        </Action>
      </Disclosure>
      <Disclosure
        key={planVersion}
        operation="subscription"
        title={planTitle}
        icon={CalendarDays}
      >
        <Action
          operation="subscription"
          revision={s.revision}
          title={planTitle}
          button="Сохранить подписку"
          submit={async (data) => {
            const starts_at = timestamp(String(data.get("start")), s.starts_at);
            const ends_at = timestamp(String(data.get("end")), s.ends_at);
            if (
              ends_at &&
              Date.parse(ends_at) <= Date.parse(starts_at ?? s.starts_at)
            )
              throw new FieldError(
                "end",
                "Окончание должно быть позже начала.",
              );
            const plan = data.get("plan");
            const status = data.get("status");
            if (
              (plan !== "Default" && plan !== "Plus" && plan !== "Pro") ||
              (status !== "active" && status !== "suspended")
            )
              throw new FieldError("", "Проверьте тариф и состояние подписки.");
            const saved = await client.saveSubscription(s, {
              plan,
              status,
              starts_at,
              ends_at,
            });
            if (saved.tenant_id === id && saved.revision > s.revision + 1)
              throw new FieldError(
                "",
                "После сохранения подписку изменили ещё раз. Обновите данные и сверьте тариф.",
                true,
              );
            if (
              saved.tenant_id !== id ||
              saved.revision !== s.revision + 1 ||
              saved.plan !== plan
            )
              throw new FieldError(
                "",
                "Не удалось подтвердить изменение подписки. Обновите данные.",
                true,
              );
            onSave(saved);
            return "Подписка сохранена.";
          }}
        >
          {(describe, initial, change) => (
            <>
              <p className="text-sm text-dark-gray">
                Организация ID {id}. Вне срока действия и при приостановке
                доступен тариф Default.
              </p>
              <div
                className="grid min-w-0 gap-3 sm-2:grid-cols-2"
                key={s.revision}
              >
                <SelectField
                  label="Тариф"
                  className={styles.select}
                  name="plan"
                  disabled={busy}
                  initial={initial.plan ?? s.plan}
                  options={["Default", "Plus", "Pro"].map((value) => ({
                    value,
                    label: value,
                  }))}
                  onChange={(value) => change("plan", value)}
                />
                <SelectField
                  label="Состояние"
                  className={styles.select}
                  name="status"
                  disabled={busy}
                  initial={
                    initial.status ??
                    (s.status === "suspended" ? "suspended" : "active")
                  }
                  options={[
                    { value: "active", label: "По сроку действия" },
                    { value: "suspended", label: "Приостановить" },
                  ]}
                  onChange={(value) => change("status", value)}
                />
                <label className="min-w-0">
                  Начало
                  <Input
                    type="datetime-local"
                    required
                    name="start"
                    className={styles.field}
                    defaultValue={initial.start ?? local(s.starts_at)}
                  />
                </label>
                <label className="min-w-0">
                  Окончание
                  <Input
                    type="datetime-local"
                    name="end"
                    className={styles.field}
                    defaultValue={initial.end ?? local(s.ends_at)}
                    {...describe("end")}
                  />
                </label>
              </div>
              <p className="text-sm text-dark-gray">
                Местное время. Без даты окончания подписка бессрочная.
              </p>
            </>
          )}
        </Action>
      </Disclosure>
    </>
  );
}

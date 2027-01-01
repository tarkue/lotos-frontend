"use client";
import { Link } from "@/src/shared/ui/link";
import { useEffect, useState } from "react";
import { onNoticeLink } from "@/src/entity/notice";
import { Container } from "@/src/shared/ui/container";
import { Typography } from "@/src/shared/ui/typography";
import { useAuth } from "@/src/shared/api/context/auth-context";
import { Tab } from "@/src/shared/ui/tab";
import { Inbox } from "./inbox";
import { Preferences } from "./preferences";

export { NoticeContext } from "./notice-context";
export { NoticeRow } from "./notice-row";

export default function Notifications() {
  const { user, isLoading } = useAuth();
  return <NoticeCenter userId={user?.id} isLoading={isLoading} />;
}

export function NoticeCenter({
  userId,
  isLoading = false,
  initialSettings = false,
}: {
  userId?: number;
  isLoading?: boolean;
  initialSettings?: boolean;
}) {
  return (
    <Container
      component="main"
      className="min-h-[70dvh] min-w-0 flex-col px-5 py-6 md:py-9"
    >
      <Typography.Heading className="mb-5">Уведомления</Typography.Heading>
      {userId !== undefined ? (
        <Center
          key={userId}
          userId={userId}
          initialSettings={initialSettings}
        />
      ) : isLoading ? (
        <p role="status">Загрузка…</p>
      ) : (
        <Link className="text-base text-primary underline hover:text-primary-hover" href="/login">
          Войти
        </Link>
      )}
    </Container>
  );
}

const inboxLabel = "Входящие";
const settingsLabel = "Настройки";

function Center({
  userId,
  initialSettings,
}: {
  userId: number;
  initialSettings: boolean;
}) {
  const [settings, setSettings] = useState(initialSettings);
  useEffect(() => onNoticeLink(userId, () => setSettings(false)), [userId]);
  const style =
    "md:w-full min-h-11 text-dark-gray aria-pressed:bg-primary aria-pressed:text-white focus-visible:outline-2 focus-visible:outline-primary";
  return (
    <>
      <Tab.Group
        className="mb-4 grid grid-cols-2 gap-1 rounded-xl bg-white p-1 sm:w-96"
        defaultValue={settings ? settingsLabel : inboxLabel}
        onChange={(value) => setSettings(value === settingsLabel)}
      >
        <Tab.Element className={style}>{inboxLabel}</Tab.Element>
        <Tab.Element className={style}>{settingsLabel}</Tab.Element>
      </Tab.Group>
      <div hidden={settings}>
        <Inbox userId={userId} />
      </div>
      <Preferences active={settings} userId={userId} />
    </>
  );
}

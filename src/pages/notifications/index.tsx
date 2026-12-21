"use client";
import Link from "next/link";
import { useState } from "react";
import { useAuth } from "@/src/shared/api/context/auth-context";
import { Tab } from "@/src/shared/ui/tab";
import { Inbox } from "./inbox";
import { Preferences } from "./preferences";

export default function Notifications() {
  const { user, isLoading } = useAuth();
  const [tab, setTab] = useState("Входящие");
  const style =
    "md:w-full min-h-11 text-dark-gray focus-visible:outline-2 focus-visible:outline-primary";
  return (
    <main className="mx-auto min-h-[70dvh] max-w-[784px] px-3 py-6 md:py-9">
      <h1 className="mb-5 text-2xl font-semibold">Уведомления</h1>
      {!user ? (
        isLoading ? (
          <p role="status">Загрузка…</p>
        ) : (
          <Link className="text-primary underline" href="/login">
            Войти
          </Link>
        )
      ) : (
        <>
          <Tab.Group
            className="mb-4 grid grid-cols-2 gap-1 rounded-xl bg-white p-1"
            defaultValue={tab}
            onChange={setTab}
          >
            <Tab.Element className={style}>Входящие</Tab.Element>
            <Tab.Element className={style}>Настройки</Tab.Element>
          </Tab.Group>
          <div key={user.id}>
            <div hidden={tab !== "Входящие"}>
              <Inbox userId={user.id} />
            </div>
            <Preferences active={tab === "Настройки"} userId={user.id} />
          </div>
        </>
      )}
    </main>
  );
}

"use client";
import { NoticeLink } from "./ui/notice-link";

import { usePathname } from "next/navigation";

import { useAuth } from "@/src/shared/api/context/auth-context";
import { Button } from "@/src/shared/ui/button";
import { LoginRedirect } from "./ui/login-redirect";
import { ProfileRedirect } from "./ui/profile-redirect";
import { HeaderNavigation } from "./ui/links";

const HeaderProfileLink = () => {
  const { isAuthenticated, user, sessionError, checkAuth, isLoading } =
    useAuth();

  if (sessionError)
    return (
      <Button
        variant="secondary"
        size="small"
        className="min-h-11"
        loading={isLoading}
        aria-label="Повторить проверку сессии"
        onClick={() => void checkAuth().catch(() => undefined)}
      >
        Повторить
      </Button>
    );
  if (isAuthenticated === undefined) {
    return (
      <Button loading variant="ghost" size="small">
        Проверяем сессию
      </Button>
    );
  }

  if (isAuthenticated) {
    return (
      <>
        {user && <NoticeLink userId={user.id} />}
        <ProfileRedirect />
      </>
    );
  }

  return <LoginRedirect />;
};

export { HeaderNavigation };
export const HeaderAction = () => {
  const { role } = useAuth();
  const pathname = usePathname() ?? "";
  return (
    <div className="flex min-w-0 items-center gap-1 min-[1280px]:gap-4">
      <HeaderNavigation pathname={pathname} role={role} />
      <HeaderProfileLink />
    </div>
  );
};

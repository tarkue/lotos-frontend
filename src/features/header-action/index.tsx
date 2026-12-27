"use client";
import { useId, useRef, Suspense, type ReactNode } from "react";
import { Endpoint } from "@/src/shared/models/endpoint-enum";
import { NoticeLink } from "./ui/notice-link";
import { usePathname, useSearchParams } from "next/navigation";
import { useAuth } from "@/src/shared/api/context/auth-context";
import { Button } from "@/src/shared/ui/button";
import { LoginRedirect } from "./ui/login-redirect";
import { ProfileRedirect } from "./ui/profile-redirect";
import { HeaderNavigation } from "./ui/links";

export function SessionRetry({
  loading,
  onRetry,
}: {
  loading: boolean;
  onRetry: () => void;
}) {
  const statusId = useId();
  const status = loading ? "Проверяем…" : "Сбой сессии";
  return (
    <>
      <span id={statusId} role="status" className="sr-only">
        {status}
      </span>
      <Button
        aria-describedby={statusId}
        variant="secondary"
        size="small"
        className="min-h-11 flex-col gap-0 py-1 text-sm leading-5"
        aria-label="Повторить проверку сессии"
        aria-busy={loading}
        aria-disabled={loading}
        onClick={() => {
          if (!loading) onRetry();
        }}
      >
        <span className="font-normal text-red" aria-hidden>
          {status}
        </span>
        <span className="text-primary-hover">Повторить</span>
      </Button>
    </>
  );
}
const HeaderProfileLink = ({ path }: { path: string }) => {
  const retrying = useRef(false);

  const { isAuthenticated, user, sessionError, checkAuth, isLoading } =
    useAuth();

  if (sessionError)
    return (
      <SessionRetry
        loading={isLoading}
        onRetry={() => {
          retrying.current = true;
          void checkAuth().catch(() => {
            retrying.current = false;
          });
        }}
      />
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
        <ProfileRedirect
          path={path}
          ref={(link) => {
            if (link && retrying.current) {
              retrying.current = false;
              if (document.activeElement === document.body) link.focus();
            }
          }}
        />
      </>
    );
  }

  return <LoginRedirect />;
};

export { HeaderNavigation, ProfileRedirect };
function LoginHeader({ children }: { children: ReactNode }) {
  const params = useSearchParams();
  return params?.get("reason") === "session" ? (
    <HeaderNavigation pathname={Endpoint.LOGIN} />
  ) : (
    children
  );
}

export const HeaderAction = () => {
  const { role } = useAuth();
  const pathname = usePathname() ?? "";
  const actions = (
    <>
      <HeaderNavigation pathname={pathname} role={role} />
      <HeaderProfileLink path={pathname} />
    </>
  );
  return (
    <div className="flex min-w-0 items-center gap-[4px] min-[1280px]:gap-4">
      {pathname === Endpoint.LOGIN ? (
        <Suspense fallback={<HeaderNavigation pathname={pathname} />}>
          <LoginHeader>{actions}</LoginHeader>
        </Suspense>
      ) : (
        actions
      )}
    </div>
  );
};

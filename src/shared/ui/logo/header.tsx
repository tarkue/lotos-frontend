"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useAuth } from "../../api/context/auth-context";
import { useFileUrl } from "../private-file";
import {
  createContext,
  useContext,
  useLayoutEffect,
  useState,
  type ReactNode,
} from "react";
import { Logo } from "./index";

// undefined means the theme is pending, null means the default logo.
type LogoSource = string | number | null | undefined;
const Source = createContext<LogoSource>(null);
const SetSource = createContext<((src: LogoSource) => void) | null>(null);

export function HeaderLogoProvider({ children }: { children: ReactNode }) {
  const [src, setSrc] = useState<LogoSource>(null);
  return (
    <SetSource.Provider value={setSrc}>
      <Source.Provider value={src}>{children}</Source.Provider>
    </SetSource.Provider>
  );
}

// Reset before paint when Next hides or unmounts the active page.
export function useHeaderLogo(src: LogoSource) {
  const set = useContext(SetSource);
  useLayoutEffect(() => {
    if (!set) return;
    set(src);
    return () => set(null);
  }, [set, src]);
}

export function HeaderLogo() {
  const course = usePathname()?.match(
    /^\/catalog\/(?:courses|bank|journal)\/(\d+)(?:\/|$)/,
  )?.[1];
  return course ? <CourseLogo course={course} /> : <CurrentLogo />;
}

function CourseLogo({ course }: { course: string }) {
  const { isLoading, user, role } = useAuth();
  if (isLoading) return <PendingLogo />;
  return <CurrentLogo key={[course, user?.id, role].join(":")} />;
}

function PendingLogo() {
  return <span data-course-pending className="w-[105px]" />;
}

function CurrentLogo() {
  const src = useContext(Source);
  if (src === undefined) return <PendingLogo />;
  if (typeof src === "number") return <VersionLogo id={src} />;
  return src ? <CustomLogo key={src} src={src} /> : <Logo />;
}

// The header outlives individual pages. Release the private URL on scope exit.
function VersionLogo({ id }: { id: number }) {
  const version = useSearchParams()?.get("version");
  return <PrivateLogo key={version + ":" + id} id={id} />;
}

function PrivateLogo({ id }: { id: number }) {
  const src = useFileUrl(id);
  if (src === undefined) return <span className="w-[105px]" />;
  return src ? <CustomLogo src={src} /> : <Logo />;
}

function CustomLogo({ src }: { src: string }) {
  const [status, setStatus] = useState<"loading" | "ready" | "failed">(
    "loading",
  );
  if (status === "failed") return <Logo />;
  return (
    <div className="relative flex h-[44px] w-[105px] items-center">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        loading="eager"
        src={src}
        width={105}
        height={44}
        alt="Логотип курса"
        className={
          "absolute inset-0 size-full object-contain object-left " +
          (status === "loading" ? "invisible" : "")
        }
        onLoad={() => setStatus("ready")}
        onError={() => setStatus("failed")}
      />
    </div>
  );
}

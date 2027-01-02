"use client";

import Image from "next/image";
import {
  createContext,
  useContext,
  useLayoutEffect,
  useState,
  type ReactNode,
} from "react";
import { Logo } from "./index";

const Source = createContext<string | null>(null);
const SetSource = createContext<((src: string | null) => void) | null>(null);

export function HeaderLogoProvider({ children }: { children: ReactNode }) {
  const [src, setSrc] = useState<string | null>(null);
  return (
    <SetSource.Provider value={setSrc}>
      <Source.Provider value={src}>{children}</Source.Provider>
    </SetSource.Provider>
  );
}

// The page owns the URL, including any blob URL and its cleanup.
// Reset before paint when Next hides or unmounts the active page.
export function useHeaderLogo(src?: string | null) {
  const set = useContext(SetSource);
  useLayoutEffect(() => {
    if (!set || !src) return;
    set(src);
    return () => set(null);
  }, [set, src]);
}

export function HeaderLogo() {
  const src = useContext(Source);
  return src ? <CustomLogo key={src} src={src} /> : <Logo />;
}

function CustomLogo({ src }: { src: string }) {
  const [status, setStatus] = useState<"loading" | "ready" | "failed">(
    "loading",
  );
  if (status === "failed") return <Logo />;
  return (
    <div className="relative flex h-[44px] w-[105px] items-center">
      {status === "loading" && <Logo />}
      <Image
        unoptimized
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

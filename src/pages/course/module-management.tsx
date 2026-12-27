"use client";
import { useId, useRef, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { Button } from "@/src/shared/ui/button";
import { useAuth } from "@/src/shared/api/context/auth-context";
import { RoleType } from "@/src/shared/api/exports";
import { cn } from "@/src/shared/libs/utils";

export function ModuleManagement({ children }: { children: ReactNode }) {
  const { role } = useAuth();
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const id = useId();
  if (role !== RoleType.TEACHER && role !== RoleType.ADMIN) return null;
  return (
    <div
      className="mt-auto"
      onKeyDown={(event) => {
        if (event.key === "Escape" && open && toggle.current?.offsetWidth) {
          setOpen(false);
          toggle.current.focus();
        }
      }}
    >
      <Button
        ref={toggle}
        variant="muted"
        className="w-full md:hidden"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
      >
        Управление модулем{" "}
        <ChevronDown
          size={18}
          aria-hidden
          className={open ? "rotate-180" : undefined}
        />
      </Button>
      <div
        id={id}
        className={cn(
          "mt-3 flex-col gap-3 md:mt-0 md:flex",
          open ? "flex" : "hidden",
        )}
      >
        {children}
      </div>
    </div>
  );
}

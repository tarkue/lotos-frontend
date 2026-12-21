"use client";

import { useEffect, useRef } from "react";
import { useAuth } from "@/src/shared/api/context/auth-context";
import { Endpoint } from "@/src/shared/models/endpoint-enum";
import { api } from "@/src/shared/api";

export default function RestoreSession() {
  const { isAuthenticated, checkAuth } = useAuth();

  const initialAuth = useRef(isAuthenticated);
  const started = useRef(false);

  useEffect(() => {
    if (started.current || isAuthenticated === undefined) return;
    started.current = true;
    if (location.pathname === "/restore-session" || !api.isAuthenticated()) {
      location.replace(Endpoint.LOGIN);
      return;
    }
    if (
      initialAuth.current === undefined &&
      isAuthenticated &&
      api.auth.tokenStorage.getAccessToken()
    ) {
      location.reload();
      return;
    }
    // A soft navigation reuses AuthProvider. Validate its profile again.
    void checkAuth().then(
      () => location.reload(),
      () => location.replace(Endpoint.LOGIN),
    );
  }, [isAuthenticated, checkAuth]);

  return (
    <main role="status" className="p-6 text-center">
      Восстанавливаем сессию…
    </main>
  );
}

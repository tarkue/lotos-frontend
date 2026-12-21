"use client";

import { useEffect } from "react";
import { useAuth } from "@/src/shared/api/context/auth-context";
import { Endpoint } from "@/src/shared/models/endpoint-enum";
import { api } from "@/src/shared/api";

export default function RestoreSession() {
  const { isAuthenticated, checkAuth } = useAuth();

  useEffect(() => {
    if (isAuthenticated === undefined) return;
    if (!isAuthenticated || location.pathname === "/restore-session") {
      location.replace(Endpoint.LOGIN);
      return;
    }
    if (api.auth.tokenStorage.getAccessToken()) {
      location.reload();
      return;
    }
    // On client-side navigation the existing provider may still hold a profile.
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

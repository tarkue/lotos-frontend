export function lumiFrameUrl(ticket?: string) {
  try {
    const url = new URL(process.env.NEXT_PUBLIC_H5P_LUMI_ORIGIN ?? "");
    const loopback = ["localhost", "127.0.0.1", "[::1]"];
    const local =
      loopback.includes(url.hostname) &&
      loopback.includes(window.location.hostname);
    if (local && url.hostname === window.location.hostname) {
      url.hostname = url.hostname === "localhost" ? "127.0.0.1" : "localhost";
    }
    if (
      url.hostname === window.location.hostname ||
      url.username ||
      url.password ||
      url.pathname !== "/" ||
      url.search ||
      url.hash ||
      !(url.protocol === "https:" || (url.protocol === "http:" && local))
    )
      return;
    if (ticket)
      url.hash = new URLSearchParams({
        ticket,
        parentOrigin: window.location.origin,
      }).toString();
    return url;
  } catch {
    return;
  }
}

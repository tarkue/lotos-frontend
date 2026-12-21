// The browser sends Host itself. Only the React Server build reads next/headers.
export async function requestHost(): Promise<string | null> {
  return null;
}

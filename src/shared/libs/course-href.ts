export function isCourseRouteId(value: string) {
  return /^[1-9]\d*$/.test(value) && Number.isSafeInteger(Number(value));
}

export function courseHref(
  path: string,
  params: Pick<URLSearchParams, "toString"> | null,
  version: string | undefined,
) {
  const query = new URLSearchParams(params?.toString());
  if (version) query.set("version", version);
  else query.delete("version");
  return path + (query.size ? "?" + query.toString() : "");
}

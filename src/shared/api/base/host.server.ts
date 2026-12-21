import { headers } from "next/headers";

export async function requestHost() {
  return (await headers()).get("host");
}

import { z } from "zod";
import { api } from "@/src/shared/api";

const id = z.int().positive();
const timestamp = z.iso.datetime({ offset: true, local: true });
const post = z
  .object({
    id,
    title: z.string(),
    body: z.string(),
    author_id: id.nullish().default(null),
    author_name: z.string().nullish().default(null),
    created_at: timestamp,
    published_at: timestamp,
    updated_at: timestamp,
  })
  .and(
    z.discriminatedUnion("audience", [
      z.object({ audience: z.literal("course"), course_id: id }),
      z.object({
        audience: z.literal("global"),
        course_id: z.null().default(null),
      }),
    ]),
  );

export function parsePostId(value: string) {
  return z
    .string()
    .regex(/^[1-9]\d*$/)
    .transform(Number)
    .pipe(id)
    .safeParse(value).data;
}

export async function getPost(postId: number, signal: AbortSignal) {
  const result = await api.request<unknown>({
    url: "/posts/" + postId,
    signal,
  });
  return post.refine((item) => item.id === postId).parse(result);
}

import { parsePostId } from "@/src/entity/post";
import { Container } from "@/src/shared/ui/container";
import { Typography } from "@/src/shared/ui/typography";
import { Detail } from "./detail";

export const metadata = { title: "Объявление · Лотос" };

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <Container
      component="main"
      variant="small"
      className="min-h-[70dvh] flex-col gap-4 px-4 py-6 md:px-5"
    >
      <Typography.Heading>Объявление</Typography.Heading>
      <Detail id={parsePostId(id)} />
    </Container>
  );
}

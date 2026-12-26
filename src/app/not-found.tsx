import Link from "next/link";
import { Endpoint } from "@/src/shared/models/endpoint-enum";
import { buttonVariants } from "@/src/shared/ui/button";
import { Container } from "@/src/shared/ui/container";
import { Typography } from "@/src/shared/ui/typography";

export default function Custom404() {
  return (
    <Container
      component="main"
      className="min-h-[calc(100dvh-var(--footer-height-and-padding))] flex-col items-center justify-center gap-4 px-5 py-10 text-center"
    >
      <p className="font-ui text-[clamp(4rem,22vw,7rem)] leading-none font-extrabold text-primary-hover">
        404
      </p>
      <Typography.Heading className="text-balance text-black">
        Страница не найдена
      </Typography.Heading>
      <Link
        href={Endpoint.ALL_COURSES}
        className={buttonVariants({ className: "mt-2" })}
      >
        В каталог курсов
      </Link>
    </Container>
  );
}

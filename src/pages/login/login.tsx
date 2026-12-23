import { Endpoint } from "@/src/shared/models/endpoint-enum";
import { Container } from "@/src/shared/ui/container";
import { Link } from "@/src/shared/ui/link";
import { Typography } from "@/src/shared/ui/typography";
import { OrganizationGate } from "@/src/widgets/login-form/organization";
import { LoginForm } from "@/src/widgets/login-form";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string }>;
}) {
  const { reason } = await searchParams;
  return (
    <Container
      component="main"
      className="flex flex-col items-center justify-center py-6 md:[@media(min-height:800px)]:pb-24 min-h-[calc(100dvh-var(--footer-height-and-padding))]"
    >
      <div className="max-w-[500px] w-full flex flex-col gap-2 p-4 sm:p-6 rounded-2xl bg-white">
        <Typography.Heading className="text-center text-black">
          Вход в личный кабинет
        </Typography.Heading>
        {reason === "session" && (
          <p role="status" className="text-center text-dark-gray">
            Не удалось подтвердить сессию. Войдите снова, чтобы открыть раздел.
          </p>
        )}
        <OrganizationGate>
          <LoginForm />
          <Link
            href={Endpoint.REGISTER}
            className="flex min-h-11 items-center justify-center text-dark-gray text-center w-full hover:text-primary-hover focus-visible:outline-2 focus-visible:outline-primary-hover"
          >
            Нет аккаунта?
          </Link>
        </OrganizationGate>
      </div>
    </Container>
  );
}

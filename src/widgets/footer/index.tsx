import { Container } from "@/src/shared/ui/container";
import { Link } from "@/src/shared/ui/link";
import { FOOTER_LINKS } from "./models/footer-links";

export const Footer = () => (
  <footer className="w-full border-t border-base-border bg-base-raised px-4 py-5">
    <Container className="flex-col-reverse gap-3 px-0 text-sm/5 md:flex-row md:items-center md:justify-between">
      <p className="text-dark-gray">
        © 2026 ФГАОУ ВО «УрФУ имени первого Президента России Б.Н. Ельцина»
      </p>
      <ul className="flex flex-wrap items-center gap-x-5 gap-y-2">
        {FOOTER_LINKS.map(({ href, title }) => (
          <li key={title}>
            {href ? (
              <Link
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center text-link hover:text-primary-pressed"
              >
                {title}
              </Link>
            ) : (
              <span className="text-dark-gray">{title}</span>
            )}
          </li>
        ))}
      </ul>
    </Container>
  </footer>
);

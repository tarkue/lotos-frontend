import { RoleType } from "@/src/shared/api/exports";
import { Endpoint } from "@/src/shared/models/endpoint-enum";

const UNAUTHORIZED_LINKS = [
  {
    label: "Каталог курсов",
    href: Endpoint.ALL_COURSES,
  },
] as const;

const courseLinks = (href: Endpoint.MY_COURSES | Endpoint.CREATED_COURSES) =>
  [
    ...UNAUTHORIZED_LINKS,
    {
      label: "Мои курсы",
      href,
    },
    { label: "Объявления", href: Endpoint.FEED },
    { label: "Аналитика", href: Endpoint.DASHBOARDS },
    {
      label: "Прогресс",
      href: Endpoint.PROGRESS,
    },
  ] as const;

const STUDENT_LINKS = courseLinks(Endpoint.MY_COURSES);
const TEACHER_LINKS = courseLinks(Endpoint.CREATED_COURSES);

const ADMIN_LINKS = [
  ...TEACHER_LINKS,
  {
    label: "Управление",
    href: Endpoint.ADMINISTRATION,
  },
] as const;

export const RoleLinksMap = {
  unauthorized: UNAUTHORIZED_LINKS,
  [RoleType.STUDENT]: STUDENT_LINKS,
  [RoleType.TEACHER]: TEACHER_LINKS,
  [RoleType.ADMIN]: ADMIN_LINKS,
} as const;

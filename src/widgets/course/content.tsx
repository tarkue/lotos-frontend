import { ModuleContent, type Module } from "@/src/entity/module";

export const CourseContent = ({
  modules,
  version,
  moduleAction,
}: {
  modules?: Module[];
  version?: string;
  moduleAction?: (position: number) => React.ReactNode;
}) => {
  if (!modules) {
    return undefined;
  }

  return (
    <ul className="w-full overflow-hidden rounded-2xl">
      {modules.map((module) => (
        <li key={module.position} className="w-full">
          <ModuleContent
            module={module}
            version={version}
            moduleAction={moduleAction?.(module.position)}
          />
        </li>
      ))}
    </ul>
  );
};

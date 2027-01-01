import {
  ModuleContent,
  type Module,
  type InlineModule,
} from "@/src/entity/module";

export const CourseContent = ({
  modules,
}: {
  modules?: Module[] | InlineModule[];
}) => {
  if (!modules) {
    return undefined;
  }

  return (
    <ul className="w-full overflow-hidden rounded-2xl">
      {modules.map((module) => (
        <li key={module.position} className="w-full">
          <ModuleContent module={module} />
        </li>
      ))}
    </ul>
  );
};

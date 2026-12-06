import { cn } from "@/src/shared/libs/utils";

interface NumberProps {
  value: number | "...";
  active?: boolean;
  onClick?: () => void;
}

const Number = ({ value, active, onClick }: NumberProps) => {
  if (value === "...") return <span aria-hidden="true">…</span>;
  return (
    <button
      type="button"
      aria-label={`Страница ${value}`}
      aria-current={active ? "page" : undefined}
      className={cn(
        "font-roboto flex items-center justify-center h-8 w-8 rounded-full cursor-pointer select-none",
        active ? "bg-primary text-white" : "text-black",
      )}
      onClick={onClick}
    >
      {value}
    </button>
  );
};

export default Number;

import { cn } from "@/src/shared/libs/utils";
import { Button } from "@/src/shared/ui/button";
import { Icon } from "@/src/shared/ui/icon";

type Reaction = "like" | "dislike";

export function CommentReactions({
  reaction,
  likes,
  dislikes,
  pending = false,
  onReact,
}: {
  reaction: Reaction | null;
  likes: number;
  dislikes: number;
  pending?: boolean;
  onReact: (reaction: Reaction) => void;
}) {
  return (
    <div className="flex shrink-0 items-center gap-2">
      {(
        [
          { type: "like", label: "Нравится", count: likes },
          { type: "dislike", label: "Не нравится", count: dislikes },
        ] as const
      ).map(({ type, label, count }) => {
        const pressed = reaction === type;
        return (
          <Button
            key={type}
            type="button"
            variant="ghost"
            size="none"
            className="min-h-8 gap-1.5 rounded-md px-1 text-sm/5 hover:bg-base-raised"
            aria-label={label}
            aria-pressed={pressed}
            disabled={pending}
            onClick={() => onReact(type)}
          >
            <span className="grid size-5 shrink-0 [&>*]:col-start-1 [&>*]:row-start-1">
              <Icon
                glyph={`${type}-outline`}
                size="20"
                color="black"
                className={cn(pressed && "opacity-0")}
              />
              <Icon
                glyph={`${type}-filled`}
                size="20"
                color="black"
                className={cn(!pressed && "opacity-0")}
              />
            </span>
            {count}
          </Button>
        );
      })}
    </div>
  );
}

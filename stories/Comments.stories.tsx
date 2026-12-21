import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { CommentCard } from "@/src/entity/comment";
import { CommentListBody } from "@/src/entity/comment/list";
import { CommentReactions } from "@/src/entity/comment/card/reactions";
import type { CommentProps } from "@/src/entity/comment/models/props";
import { Button } from "@/src/shared/ui/button";
import { Icon } from "@/src/shared/ui/icon";
import { Input } from "@/src/shared/ui/input";

const sample: CommentProps["comment"][] = [
  {
    id: 1,
    author_name: "Кананин Виктор",
    content: "Спасибо",
    created_at: "2025-09-21T12:00:00Z",
    is_anonymous: false,
    likes_count: 3,
    dislikes_count: 1,
  },
  {
    id: 2,
    author_name: "Кананин Виктор",
    content: "Не очень понятно про применение",
    created_at: "2025-09-21T12:00:00Z",
    is_anonymous: false,
    likes_count: 3,
    dislikes_count: 1,
  },
];
function PreviewReactions({ comment }: CommentProps) {
  const [reaction, setReaction] = useState<"like" | "dislike" | null>(null);
  return (
    <CommentReactions
      reaction={reaction}
      likes={comment.likes_count + Number(reaction === "like")}
      dislikes={comment.dislikes_count + Number(reaction === "dislike")}
      onReact={(choice) => setReaction(choice === reaction ? null : choice)}
    />
  );
}
function Discussion({ initial }: { initial: typeof sample }) {
  const [comments, setComments] = useState(initial);
  const [value, setValue] = useState("");
  return (
    <CommentListBody commentLength={comments.length}>
      <form
        className="flex items-start gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (!value.trim()) return;
          setComments([
            {
              id: Date.now(),
              author_name: "Вы",
              content: value.trim(),
              created_at: new Date().toISOString(),
              is_anonymous: false,
              likes_count: 0,
              dislikes_count: 0,
            },
            ...comments,
          ]);
          setValue("");
        }}
      >
        <Input
          label="Оставить комментарий"
          value={value}
          onChange={(event) => setValue(event.currentTarget.value)}
        />
        <Button
          type="submit"
          variant="ghost"
          className="size-12 shrink-0 px-0"
          aria-label="Отправить комментарий"
        >
          <Icon glyph="send" size="24" color="black" />
        </Button>
      </form>
      {comments.length > 0 && (
        <div className="grid gap-8">
          {comments.map((comment) => (
            <CommentCard
              key={comment.id}
              comment={comment}
              action={PreviewReactions}
            />
          ))}
        </div>
      )}
    </CommentListBody>
  );
}

const meta = {
  title: "Паттерны/Обсуждение",
  parameters: {
    docs: {
      description: {
        component:
          "В заголовке количество комментариев, ниже поле ввода и кнопка отправки с иконкой. У каждой записи есть автор, дата и реакции.",
      },
    },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  name: "С комментариями",
  render: () => <Discussion initial={sample} />,
};
export const Empty: Story = {
  name: "Пустое обсуждение",
  render: () => <Discussion initial={[]} />,
};

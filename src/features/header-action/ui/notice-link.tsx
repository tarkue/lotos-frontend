import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell } from "lucide-react";
import Link from "next/link";
import { noticeKeys, notices } from "@/src/entity/notice";

export function NoticeLink({ userId }: { userId: number }) {
  const client = useQueryClient();
  const { data } = useQuery({
    queryKey: noticeKeys(userId).count,
    queryFn: ({ signal }) => notices.count(signal),
    retry: false,
    refetchInterval: 60000,
    gcTime: 0,
  });
  const count = data?.unread;
  return (
    <Link
      href="/notifications"
      onClick={() =>
        void client.invalidateQueries({ queryKey: noticeKeys(userId).inbox })
      }
      aria-label={
        count ? "Уведомления, непрочитанных: " + count : "Уведомления"
      }
      className="relative grid -my-0.5 size-11 place-items-center rounded-lg hover:bg-base-raised focus-visible:outline-2 focus-visible:outline-primary"
    >
      <Bell aria-hidden size={22} />
      {!!count && (
        <span
          aria-hidden
          className="absolute top-0 right-0 rounded-full bg-primary px-1.5 text-xs font-semibold text-white"
        >
          {count > 99 ? "99+" : count}
        </span>
      )}
    </Link>
  );
}

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell } from "lucide-react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { noticeKeys, notices, notifyNoticeLink } from "@/src/entity/notice";

export function NoticeLink({ userId }: { userId: number }) {
  const active = usePathname() === "/notifications";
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
      replace={active}
      aria-current={active ? "page" : undefined}
      onNavigate={() => {
        const keys = noticeKeys(userId);
        if (active) notifyNoticeLink(userId);
        void client.invalidateQueries({ queryKey: keys.count });
        void client.invalidateQueries({ queryKey: keys.inbox });
      }}
      aria-label={
        count ? "Уведомления, непрочитанных: " + count : "Уведомления"
      }
      className="relative flex size-(--header-icon-size) shrink-0 flex-col-reverse items-center justify-center gap-[2px] aria-[current=page]:bg-primary/10 aria-[current=page]:text-primary rounded-lg hover:bg-base-raised focus-visible:outline-2 focus-visible:outline-primary"
    >
      <Bell aria-hidden size={22} />
      {!!count && (
        <span
          aria-hidden
          className="sm:absolute sm:top-0 sm:right-0 rounded-full bg-primary px-[4px] py-px text-xs leading-none sm:px-1.5 sm:py-0 sm:leading-4 font-semibold text-white"
        >
          {count > 99 ? "99+" : count}
        </span>
      )}
    </Link>
  );
}

"use client";

import Link from "next/link";
import { Bell } from "lucide-react";
import { Button } from "@/components/ui";
import { useNotificationInbox } from "@/hooks/shared/useNotificationInbox";
import type { NotificationItem } from "@/types/shared/notification";

function getNotificationHref(item: NotificationItem): string | null {
  if (item.type === "FLASH_SALE_CAMPAIGN_PUBLISHED") return "/flash-sale";
  if (item.type === "NEW_ORDER_RECEIVED" || item.type === "ORDER_CANCELLED_BY_USER") return "/shop/orders";
  if (item.type === "ORDER_CANCELLED_BY_SHOP" || item.type === "ORDER_STATUS_CHANGED") return "/user/orders";
  if (item.referenceType === "FLASH_SALE_CAMPAIGN" && item.referenceId) return `/shop/flash-sales/${item.referenceId}/register`;
  return null;
}

const VISIBLE_NOTIFICATION_COUNT = 5;

function NotificationSkeletonRow() {
  return (
    <li className="flex h-[5.2rem] gap-3 px-4 py-3 animate-pulse" aria-hidden="true">
      <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-slate-200" />
      <span className="flex-1 space-y-2">
        <span className="block h-3.5 w-2/3 rounded bg-slate-200" />
        <span className="block h-3 w-full rounded bg-slate-100" />
        <span className="block h-2.5 w-1/3 rounded bg-slate-100" />
      </span>
    </li>
  );
}

const timeFormatter = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short" });

type NotificationBellVariant = "shop" | "header" | "header-mobile";

const TRIGGER_CLASS: Record<Exclude<NotificationBellVariant, "header-mobile">, string> = {
  shop: "relative text-slate-600 hover:text-main h-9 w-9 rounded-xl border-slate-200",
  header: "relative h-10 w-10 rounded-xl border-slate-200 text-slate-700 hover:border-primary/50 hover:bg-indigo-50/40 hover:text-main",
};

export function NotificationBell({ variant = "shop" }: { variant?: NotificationBellVariant }) {
  const {
    notifications, unreadCount, isUnreadCountLoading, isFirstPageLoading, hasNext, isLoadingMore, loadMoreError,
    loadMoreTriggerRef, scrollContainerRef, retryLoadMore, isFetching, loadError, streamError,
    isOpen, setIsOpen, toggleOpen, panelRef, retry, markRead, markAllRead,
  } = useNotificationInbox();
  const badgePosition = variant === "header-mobile" ? "top-0 right-0" : "-top-1.5 -right-1.5";
  const badge = isUnreadCountLoading
    ? <span className={`absolute ${badgePosition} h-[18px] w-[18px] rounded-full bg-slate-200 animate-pulse`} aria-hidden="true" />
    : unreadCount > 0 && (
      <span className={`absolute ${badgePosition} min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center`}>
        {unreadCount > 99 ? "99+" : unreadCount}
      </span>
    );
  const triggerProps = {
    onClick: toggleOpen,
    "aria-label": unreadCount ? `Thông báo, ${unreadCount} chưa đọc` : "Thông báo",
    "aria-expanded": isOpen,
    "aria-haspopup": "dialog" as const,
    "aria-busy": isUnreadCountLoading,
  };

  return (
    <div ref={panelRef} className="relative">
      {variant === "header-mobile" ? (
        <button type="button" className="relative p-2 text-slate-700 hover:text-primary" {...triggerProps}>
          <Bell className="w-5 h-5" />
          {badge}
        </button>
      ) : (
        <Button variant="outline" size="icon-sm" className={TRIGGER_CLASS[variant]} {...triggerProps}>
          <Bell className="w-4 h-4" />
          {badge}
        </Button>
      )}

      {isOpen && (
        <div className="absolute right-0 top-full mt-2 w-[22rem] max-sm:fixed max-sm:inset-x-4 max-sm:top-16 max-sm:w-auto rounded-2xl border border-slate-200 bg-white shadow-3d z-50" role="dialog" aria-label="Thông báo">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
            <p className="text-sm font-bold text-main">Thông báo</p>
            <div className="flex items-center gap-3">
              {unreadCount > 0 && (
                <button type="button" onClick={markAllRead} className="text-xs font-semibold text-primary hover:underline">
                  Đánh dấu tất cả đã đọc
                </button>
              )}
              {(streamError || loadError) && (
                <button type="button" onClick={retry} className="text-xs font-semibold text-primary hover:underline">
                  Kết nối lại
                </button>
              )}
            </div>
          </div>

          {/* Cao cố định bằng 5 dòng thông báo một dòng nội dung để khung không co giãn khi trống hoặc đang tải. */}
          <div ref={scrollContainerRef} className="h-[26rem] overflow-y-auto">
            {isFirstPageLoading && (
              <ul className="divide-y divide-slate-100" role="status" aria-label="Đang tải thông báo">
                {Array.from({ length: VISIBLE_NOTIFICATION_COUNT }, (_, index) => <NotificationSkeletonRow key={index} />)}
              </ul>
            )}

            <ul className="divide-y divide-slate-100">
              {notifications.map((item) => {
                const href = getNotificationHref(item);
                const body = (
                  <span className="flex gap-3 px-4 py-3 hover:bg-slate-50">
                    <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${item.read ? "bg-transparent" : "bg-cta"}`} aria-hidden="true" />
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-slate-800">{item.title}</span>
                      <span className="mt-0.5 block text-xs text-slate-600">{item.content}</span>
                      <time dateTime={item.occurredAt} className="mt-1 block text-[11px] text-slate-500">
                        {timeFormatter.format(new Date(item.occurredAt))}
                      </time>
                    </span>
                  </span>
                );
                return (
                  <li key={item.id}>
                    {href
                      ? <Link href={href} onClick={() => { markRead(item); setIsOpen(false); }}>{body}</Link>
                      : <button type="button" onClick={() => markRead(item)} className="block w-full text-left">{body}</button>}
                  </li>
                );
              })}
            </ul>
            {isLoadingMore && (
              <ul className="border-t border-slate-100" role="status" aria-label="Đang tải thêm thông báo">
                <NotificationSkeletonRow />
              </ul>
            )}
            {loadMoreError && (
              <button type="button" onClick={retryLoadMore} className="w-full border-t border-slate-100 px-4 py-2.5 text-xs font-semibold text-primary hover:bg-slate-50">
                Không tải được thông báo cũ hơn. Thử lại
              </button>
            )}
            {hasNext && <div ref={loadMoreTriggerRef} aria-hidden="true" className="h-px" />}
            {!hasNext && !isFirstPageLoading && notifications.length > 0 && (
              <p className="border-t border-slate-100 px-4 py-3 text-center text-[11px] text-slate-400">Đã hiển thị tất cả thông báo</p>
            )}

            {!notifications.length && !isFetching && !isFirstPageLoading && (
              <p className="flex h-full items-center justify-center px-4 text-center text-sm text-slate-500">
                {loadError ? "Không tải được thông báo." : "Chưa có thông báo nào."}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

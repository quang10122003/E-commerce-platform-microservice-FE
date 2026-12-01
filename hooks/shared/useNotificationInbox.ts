"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useSse } from "@/hooks/shared/useSse";
import { useRefreshCurrentUser } from "@/hooks/auth/useRefreshCurrentUser";
import { useAppDispatch } from "@/lib/redux/hooks";
import { userApi } from "@/lib/redux/services/user-api";
import {
  notificationApi, useGetNotificationsQuery, useGetUnreadNotificationCountQuery, useLazyGetNotificationsQuery,
  useMarkNotificationsReadMutation,
} from "@/lib/redux/services/notification-api";
import type { NotificationItem } from "@/types/shared/notification";
import type { SseEventHandlers } from "@/types/shared/sse";

const NOTIFICATION_STREAM_URL = "/api/notifications/stream";
function isNotificationItem(value: unknown): value is NotificationItem {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return typeof item.id === "number" && typeof item.type === "string" && typeof item.title === "string"
    && typeof item.content === "string" && typeof item.read === "boolean"
    && typeof item.occurredAt === "string" && Number.isFinite(Date.parse(item.occurredAt));
}

// Gộp theo id và giữ trạng thái đã đọc vì event SSE phát lại có thể cũ hơn dữ liệu REST.
function mergeNotifications(...groups: NotificationItem[][]) {
  const byId = new Map<number, NotificationItem>();
  groups.flat().forEach((item) => {
    const existing = byId.get(item.id);
    byId.set(item.id, existing
      ? { ...existing, ...item, read: existing.read || item.read }
      : item);
  });
  return [...byId.values()].sort((first, second) =>
    Date.parse(second.occurredAt) - Date.parse(first.occurredAt) || second.id - first.id);
}

export function useNotificationInbox() {
  const pathname = usePathname();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const [isOpen, setIsOpen] = useState(false);
  // Chỉ tải danh sách khi mở chuông lần đầu; badge dùng API đếm riêng nên không cần trang đầu.
  const [hasOpened, setHasOpened] = useState(false);
  const firstPage = useGetNotificationsQuery(null, { skip: !hasOpened });
  const unreadCountQuery = useGetUnreadNotificationCountQuery();
  const knownRealtimeIdsRef = useRef(new Set<number>());
  const [getOlderPage, olderPage] = useLazyGetNotificationsQuery();
  const [olderItems, setOlderItems] = useState<NotificationItem[]>([]);
  // null khi chưa tải trang cũ nào; khi đó dùng cursor của trang đầu.
  const [olderCursor, setOlderCursor] = useState<{ nextCursor: string | null; hasNext: boolean } | null>(null);
  const [realtimeItems, setRealtimeItems] = useState<NotificationItem[]>([]);
  const [olderError, setOlderError] = useState(false);
  const [streamError, setStreamError] = useState(false);
  const [locallyReadIds, setLocallyReadIds] = useState<ReadonlySet<number>>(new Set());
  const [markedAllAt, setMarkedAllAt] = useState<number | null>(null);
  const [markNotificationsRead] = useMarkNotificationsReadMutation();
  const panelRef = useRef<HTMLDivElement>(null);
  const openedOnceRef = useRef(false);

  // Giữ trạng thái đã đọc ở client để UI không quay lại chưa đọc khi API lỗi hoặc trang được tải lại từ server.
  const notifications = useMemo(
    () => mergeNotifications(firstPage.data?.items ?? [], olderItems, realtimeItems).map((item) =>
      item.read || locallyReadIds.has(item.id) || (markedAllAt !== null && Date.parse(item.occurredAt) <= markedAllAt)
        ? { ...item, read: true } : item),
    [firstPage.data, olderItems, realtimeItems, locallyReadIds, markedAllAt],
  );
  const cursorState = olderCursor ?? {
    nextCursor: firstPage.data?.nextCursor ?? null, hasNext: firstPage.data?.hasNext ?? false,
  };

  const refreshCurrentUser = useRefreshCurrentUser();
  const { refetch: refetchUnreadCount } = unreadCountQuery;
  const changeUnreadCount = useCallback((change: (count: number) => number) => {
    dispatch(notificationApi.util.updateQueryData("getUnreadNotificationCount", undefined, (count) => Math.max(0, change(count))));
  }, [dispatch]);

  const handlers = useMemo<SseEventHandlers>(() => ({
    NOTIFICATION_CREATED: (data) => {
      if (!isNotificationItem(data)) return;
      // Đọc lại số đếm từ server thay vì tự cộng: SSE có thể phát lại thông báo mà số đếm đã tính sẵn.
      const isNew = !knownRealtimeIdsRef.current.has(data.id);
      if (isNew && !data.read) void refetchUnreadCount();
      if (isNew) {
        switch (data.type) {
          case "SHOP_REQUEST_APPROVED":
            if (pathname === "/user/profile") router.refresh();
            // Thông báo này có thể làm đổi quyền của người nhận.
            void refreshCurrentUser();
            break;
          case "NEW_ORDER_RECEIVED":
            if (pathname.startsWith("/shop/orders")) router.refresh();
            break;
          case "ORDER_STATUS_CHANGED":
            if (pathname === "/user/orders") router.refresh();
            break;
          case "ORDER_CANCELLED_BY_SHOP":
            if (pathname === "/user/orders") router.refresh();
            break;
          case "ORDER_CANCELLED_BY_USER":
            if (pathname ==="/shop/orders") router.refresh();
            break;
          case "SHOP_REQUEST_REJECTED":
            if (pathname === "/user/profile") {
              dispatch(userApi.util.invalidateTags(["ShopRequest"]));
              router.refresh();
            }
            break;
          case "USER_LOCK_CHANGED":
            void refreshCurrentUser();
            break;
          case "SHOP_LOCK_CHANGED":
            if (pathname.startsWith("/shop/")) router.refresh();
            break;
          case "FLASH_SALE_CAMPAIGN_PUBLISHED":
            if (pathname === "/flash-sale" || pathname === "/" ) router.refresh();
            break;
          case "FLASH_SALE_CAMPAIGN_CREATED":
            if (pathname === "/shop/flash-sales") router.refresh();
            break;
          default:
            break;
        }
      }
      knownRealtimeIdsRef.current.add(data.id);
      setRealtimeItems((current) => mergeNotifications(current, [data]));
    },
  }), [dispatch, pathname, refetchUnreadCount, refreshCurrentUser, router]);
  const { refetch } = firstPage;
  const { reconnect } = useSse(NOTIFICATION_STREAM_URL, handlers, () => setStreamError(true), () => {
    setStreamError(false);
    // Cache SSE có hạn nên sau khi kết nối lại phải đọc lại số đếm và trang đầu để bù thông báo bị lỡ.
    if (openedOnceRef.current) {
      void refetchUnreadCount();
      if (hasOpened) void refetch();
    }
    openedOnceRef.current = true;
  });
  const toggleOpen = () => {
    setHasOpened(true);
    setIsOpen((open) => !open);
  };

  useEffect(() => {
    if (!isOpen) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (!panelRef.current?.contains(event.target as Node)) setIsOpen(false);
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [isOpen]);

  const { hasNext, nextCursor } = cursorState;
  const isLoadingMore = olderPage.isFetching;
  const loadMore = useCallback(async () => {
    if (!hasNext || !nextCursor || isLoadingMore) return;
    try {
      const page = await getOlderPage(nextCursor).unwrap();
      setOlderItems((current) => mergeNotifications(current, page.items));
      setOlderCursor({ nextCursor: page.nextCursor, hasNext: page.hasNext });
      setOlderError(false);
    } catch {
      setOlderError(true);
    }
  }, [getOlderPage, hasNext, isLoadingMore, nextCursor]);

  // Gốc phải là khung cuộn: rootMargin trên viewport không nới được vùng bị khung cắt nên sẽ chỉ tải khi cuộn hết.
  // Dừng khi lỗi để không gọi lặp, người dùng bấm thử lại.
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const loadMoreTriggerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const trigger = loadMoreTriggerRef.current;
    const container = scrollContainerRef.current;
    if (!isOpen || !trigger || !container || !hasNext || olderError) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) void loadMore();
    }, { root: container, rootMargin: "0px 0px 100% 0px" });
    observer.observe(trigger);
    return () => observer.disconnect();
  }, [isOpen, hasNext, olderError, loadMore]);
  const retryLoadMore = () => {
    setOlderError(false);
    void loadMore();
  };
  // Đánh dấu là phụ, lỗi API không chặn người dùng nên bỏ qua thay vì báo lỗi.
  const markRead = (item: NotificationItem) => {
    if (item.read) return;
    setLocallyReadIds((current) => new Set(current).add(item.id));
    changeUnreadCount((count) => count - 1);
    markNotificationsRead({ notificationId: item.id }).unwrap().catch(() => undefined);
  };
  const markAllRead = () => {
    setMarkedAllAt(Date.now());
    changeUnreadCount(() => 0);
    markNotificationsRead({ all: true }).unwrap().catch(() => undefined);
  };
  const retry = () => {
    reconnect();
    void refetchUnreadCount();
    if (hasOpened) void refetch();
  };

  return {
    notifications,
    unreadCount: unreadCountQuery.data ?? 0,
    isUnreadCountLoading: unreadCountQuery.isLoading,
    isFirstPageLoading: firstPage.isLoading,
    hasNext, isLoadingMore, loadMoreError: olderError, loadMoreTriggerRef, scrollContainerRef, retryLoadMore,
    isFetching: firstPage.isFetching || olderPage.isFetching,
    loadError: firstPage.isError,
    streamError, isOpen, setIsOpen, toggleOpen, panelRef, retry, markRead, markAllRead,
  };
}

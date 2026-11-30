import { baseApi } from "./base-api";
import type { ApiResponse, ScrollResponse } from "@/types/shared/api";
import type { NotificationItem } from "@/types/shared/notification";

export const notificationApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getNotifications: builder.query<ScrollResponse<NotificationItem>, string | null>({
      query: (cursor) => ({ url: "/api/notifications", params: cursor ? { cursor } : undefined }),
      transformResponse: (response: ApiResponse<ScrollResponse<NotificationItem>>) =>
        response.data ?? { items: [], nextCursor: null, hasNext: false },
      // Danh sách được giữ ở hook và nối thêm bản ghi realtime nên không dùng cache của RTK.
      keepUnusedDataFor: 0,
    }),
    getUnreadNotificationCount: builder.query<number, void>({
      query: () => "/api/notifications/unread-count",
      transformResponse: (response: ApiResponse<{ count: number }>) => response.data?.count ?? 0,
    }),
    markNotificationsRead: builder.mutation<void, { notificationId: number } | { all: true }>({
      query: (body) => ({ url: "/api/notifications/read", method: "PATCH", body }),
    }),
  }),
});

export const { useGetNotificationsQuery, useLazyGetNotificationsQuery, useMarkNotificationsReadMutation,
  useGetUnreadNotificationCountQuery } = notificationApi;

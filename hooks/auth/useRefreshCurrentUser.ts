"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { useAppDispatch } from "@/lib/redux/hooks";
import { useRefreshSessionMutation } from "@/lib/redux/services/auth-api";
import { baseApi } from "@/lib/redux/services/base-api";
import { setUser } from "@/lib/redux/slices/auth-slice";

// Ép BFF cấp token mới vì quyền nằm trong claim JWT; cookie quyền, slice auth và dữ liệu phụ thuộc quyền theo kịp server.
export function useRefreshCurrentUser() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const [refreshSession] = useRefreshSessionMutation();

  return useCallback(async () => {
    try {
      const result = await refreshSession().unwrap();
      if (result.success && result.data) dispatch(setUser(result.data));
      dispatch(baseApi.util.invalidateTags(["Auth", "User", "ShopRequest"]));
      router.refresh();
    } catch {
      // Lỗi phiên đã được baseQuery xử lý; lần tải trang sau vẫn tự đồng bộ lại quyền.
    }
  }, [dispatch, refreshSession, router]);
}

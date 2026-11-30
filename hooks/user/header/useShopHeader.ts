import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

import { useMounted } from "@/lib/hooks";
import { useAppDispatch, useAppSelector } from "@/lib/redux/hooks";
import { useLogoutMutation } from "@/lib/redux/services/auth-api";
import { clearUser } from "@/lib/redux/slices/auth-slice";

// Quản lý state, quyền truy cập và side-effect của header mua sắm.
export function useShopHeader() {
  const router = useRouter();
  const pathname = usePathname();
  const dispatch = useAppDispatch();
  const [searchQuery, setSearchQuery] = useState("");
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<"login" | "register">("login");
  const [isAccountMenuOpen, setIsAccountMenuOpen] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement>(null);
  const mounted = useMounted();
  const [logout, { isLoading: isLogoutLoading }] = useLogoutMutation();
  const user = useAppSelector((state) => state.auth.user);
  const isAuthChecking = useAppSelector((state) => state.auth.isCheckingAuth);
  const itemCount = useAppSelector((state) => state.cart.itemCount);
  const showCartBadge = !isAuthChecking && Boolean(user) && itemCount > 0;

  // Kiểm tra quyền mở kênh quản lý dành riêng cho người bán.
  const canAccessSellerChannel = user?.role.includes("ROLE_SHOP") ?? false;

  // Tìm từ khóa mới, bỏ danh mục và cursor nhưng giữ bộ lọc hiện tại trên trang search.
  const handleSearch = useCallback((keyword = searchQuery) => {
    const normalizedKeyword = keyword.trim();
    // Không gửi request tìm kiếm khi người dùng chưa nhập từ khóa.
    if (!normalizedKeyword) return;
    const params = new URLSearchParams(pathname === "/search" ? window.location.search : "");
    params.delete("categoryId");
    params.delete("cursor");
    params.set("keyword", normalizedKeyword);

    router.push(`/search?${params.toString()}`);
  }, [pathname, router, searchQuery]);

  // Đồng bộ từ khóa trên trang tìm kiếm và xóa input khi chuyển sang trang khác.
  useEffect(() => {
    const syncSearchQuery = () => {
      setSearchQuery(window.location.pathname === "/search"
        ? new URLSearchParams(window.location.search).get("keyword") ?? ""
        : "");
    };

    const timer = window.setTimeout(syncSearchQuery, 0);
    window.addEventListener("popstate", syncSearchQuery);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("popstate", syncSearchQuery);
    };
  }, [pathname]);
  // Cập nhật giao diện ngay, gọi BFF ngầm rồi làm mới server state sau khi cookie được xóa.
  const handleLogout = () => {
    dispatch(clearUser());
    setIsAccountMenuOpen(false);
    setIsMobileMenuOpen(false);
    setIsAuthModalOpen(false);

    return logout().unwrap()
      .catch(() => undefined)
      .finally(() => router.refresh());
  };

  // Đóng dropdown tài khoản khi người dùng bấm ra bên ngoài.
  useEffect(() => {
    if (!isAccountMenuOpen) return;

    const handleOutsideClick = (event: MouseEvent) => {
      if (!accountMenuRef.current?.contains(event.target as Node)) {
        setIsAccountMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);

    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [isAccountMenuOpen]);

  // Khóa cuộn trang khi drawer menu trên mobile đang mở.
  useEffect(() => {
    document.body.style.overflow = isMobileMenuOpen ? "hidden" : "unset";

    return () => {
      document.body.style.overflow = "unset";
    };
  }, [isMobileMenuOpen]);

  return {
    accountMenuRef,
    authModalTab,
    canAccessSellerChannel,
    closeMenu: () => setIsMobileMenuOpen(false),
    isAccountMenuOpen,
    isAuthChecking,
    itemCount,
    showCartBadge,
    isAuthModalOpen,
    isMobileMenuOpen,
    isLogoutLoading,
    mounted,
    openMenu: () => setIsMobileMenuOpen(true),
    searchQuery,
    setAuthModalTab,
    setIsAccountMenuOpen,
    setIsAuthModalOpen,
    setSearchQuery,
    handleLogout,
    handleSearch,
    user,
  };
}

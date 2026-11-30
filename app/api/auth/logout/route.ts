import { NextResponse } from "next/server";

import { clearAuthTokens } from "@/lib/auth/cookies";
import { serverFetch } from "@/lib/api/server-client";
import type { ApiResponse } from "@/types/shared/api";

// Xóa cookie phiên kể cả khi backend logout không kết nối được.
export async function POST(request: Request) {
  try {
    const result = await serverFetch<unknown>("api/auth/logout", {
      cookieMode: "read-write",
      method: "POST",
      headers: request.headers,
      cache: "no-store",
      signal: request.signal,
    });

    if (result.status === 204) return new NextResponse(null, { status: 204 });
    return NextResponse.json(result.payload, { status: result.status });
  } catch {
    await clearAuthTokens();
    const message = "Không thể kết nối backend.";
    return NextResponse.json({
      success: false,
      message,
      data: null,
      error: { code: "NETWORK_ERROR", message },
      timestamp: new Date().toISOString(),
    } satisfies ApiResponse<never>, { status: 502 });
  }
}

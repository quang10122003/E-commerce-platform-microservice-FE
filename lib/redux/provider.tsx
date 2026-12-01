"use client";

import { useState, type ReactNode } from "react";
import { Provider } from "react-redux";

import { AuthInitializer } from "@/components/auth/auth-initializer";
import { ConfirmDialogProvider } from "@/components/ui/confirm-dialog";
import { makeStore, type AppStore } from "./store";

type ReduxProviderProps = {
  children: ReactNode;
  hasAuthTokens: boolean;
};

// Khởi tạo một store ổn định cho toàn bộ cây component phía client.
export function ReduxProvider({ children, hasAuthTokens }: ReduxProviderProps) {
  // State lưu store ổn định trong suốt vòng đời provider phía client.
  const [store] = useState<AppStore>(() => makeStore());

  return (
    <Provider store={store}>
      <ConfirmDialogProvider>
        <AuthInitializer hasAuthTokens={hasAuthTokens}>{children}</AuthInitializer>
      </ConfirmDialogProvider>
    </Provider>
  );
}

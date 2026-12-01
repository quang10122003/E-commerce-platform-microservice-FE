"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";

export type ConfirmDialogOptions = {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
};

type PendingConfirmation = ConfirmDialogOptions & {
  resolve: (confirmed: boolean) => void;
};

type ConfirmDialogContextValue = (options: ConfirmDialogOptions) => Promise<boolean>;

const ConfirmDialogContext = createContext<ConfirmDialogContextValue | null>(null);

// Cung cấp một hộp thoại xác nhận dùng chung cho các thao tác cần người dùng quyết định.
export function ConfirmDialogProvider({ children }: { children: ReactNode }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pendingRef = useRef<PendingConfirmation | null>(null);
  // Lưu yêu cầu đang chờ để hộp thoại hiển thị đúng nội dung và hành động.
  const [pending, setPending] = useState<PendingConfirmation | null>(null);

  const confirm = useCallback((options: ConfirmDialogOptions) => {
    if (pendingRef.current) return Promise.resolve(false);

    return new Promise<boolean>((resolve) => {
      const request = { ...options, resolve };
      pendingRef.current = request;
      setPending(request);
    });
  }, []);

  // Mở dialog native để trình duyệt quản lý focus và phím Escape.
  useEffect(() => {
    if (pending && dialogRef.current && !dialogRef.current.open) dialogRef.current.showModal();
  }, [pending]);

  // Đóng dialog và trả kết quả cho thao tác đang đợi xác nhận.
  const settle = useCallback((confirmed: boolean) => {
    const request = pendingRef.current;
    if (!request) return;

    pendingRef.current = null;
    dialogRef.current?.close();
    setPending(null);
    request.resolve(confirmed);
  }, []);

  useEffect(() => () => {
    pendingRef.current?.resolve(false);
    pendingRef.current = null;
  }, []);

  return (
    <ConfirmDialogContext.Provider value={confirm}>
      {children}
      {pending && (
        <dialog
          ref={dialogRef}
          role="alertdialog"
          aria-labelledby="confirm-dialog-title"
          aria-describedby="confirm-dialog-message"
          onCancel={(event) => {
            event.preventDefault();
            settle(false);
          }}
          className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md rounded-xl border border-surface-border bg-surface-card p-0 text-main shadow-2xl backdrop:bg-slate-950/50 backdrop:backdrop-blur-[2px]"
        >
          <div className="flex gap-3 border-b border-surface-border p-5 sm:p-6">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-danger-light text-danger">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 space-y-1.5">
              <h2 id="confirm-dialog-title" className="text-base font-bold text-main">{pending.title}</h2>
              <p id="confirm-dialog-message" className="text-sm leading-6 text-muted-foreground">{pending.message}</p>
            </div>
          </div>
          <div className="flex justify-end gap-2.5 p-4 sm:p-5">
            <Button type="button" variant="secondary" autoFocus onClick={() => settle(false)}>
              {pending.cancelLabel ?? "Quay lại"}
            </Button>
            <Button type="button" variant="danger" className="bg-danger-hover hover:bg-danger-hover" onClick={() => settle(true)}>
              {pending.confirmLabel ?? "Xác nhận"}
            </Button>
          </div>
        </dialog>
      )}
    </ConfirmDialogContext.Provider>
  );
}

// Trả về hàm mở dialog và báo lỗi nếu component chưa nằm trong provider toàn cục.
export function useConfirmDialog() {
  const confirm = useContext(ConfirmDialogContext);
  if (!confirm) throw new Error("useConfirmDialog phải được dùng bên trong ConfirmDialogProvider.");
  return confirm;
}

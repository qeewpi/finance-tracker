import * as React from "react";
import { Toast as BaseToast } from "@base-ui/react/toast";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

const toastManager = BaseToast.createToastManager();

function showToast(message: string, isError = false) {
  toastManager.add({
    title: message,
    type: isError ? "error" : "default",
    timeout: 3200,
    priority: isError ? "high" : "low",
  });
}

function showLoadingToast(message: string): string {
  return toastManager.add({
    title: message,
    type: "loading",
    timeout: 0,
    priority: "low",
  });
}

function dismissToast(id: string) {
  toastManager.close(id);
}

function ToastList() {
  const { toasts } = BaseToast.useToastManager();

  return (
    <BaseToast.Portal>
      <BaseToast.Viewport
        data-slot="toast-viewport"
        className="pointer-events-none fixed right-0 bottom-24 left-0 z-50 mx-auto flex w-full max-w-[432px] flex-col items-center gap-2 px-4 outline-none"
      >
        {toasts.map((toast) => (
          <BaseToast.Root
            key={toast.id}
            toast={toast}
            data-slot="toast"
            className={cn(
              "pointer-events-auto rounded-lg border px-4 py-2.5 text-sm font-medium transition-[transform,opacity] duration-200 data-[starting-style]:translate-y-2 data-[starting-style]:opacity-0 data-[ending-style]:translate-y-2 data-[ending-style]:opacity-0 data-[limited]:opacity-0",
              toast.type === "error"
                ? "border-[var(--brand-red-tint-2)] bg-[var(--brand-red-tint)] text-destructive dark:border-[#6e1b26] dark:bg-[#2a1216] dark:text-[#ff6b7a]"
                : "border-border bg-card text-foreground",
            )}
          >
            <BaseToast.Content className="flex items-center gap-2">
              {toast.type === "loading" && (
                <Loader2 className="size-4 shrink-0 animate-spin" />
              )}
              <BaseToast.Title>{toast.title}</BaseToast.Title>
            </BaseToast.Content>
          </BaseToast.Root>
        ))}
      </BaseToast.Viewport>
    </BaseToast.Portal>
  );
}

function AppToastProvider({ children }: { children: React.ReactNode }) {
  return (
    <BaseToast.Provider toastManager={toastManager} timeout={3200} limit={2}>
      {children}
      <ToastList />
    </BaseToast.Provider>
  );
}

export { AppToastProvider, toastManager, showToast, showLoadingToast, dismissToast };

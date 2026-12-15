"use client";
import * as React from "react";
import * as D from "@radix-ui/react-dialog";
import { TriangleAlert, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "./button";

export const Dialog = D.Root;
export const DialogTrigger = D.Trigger;
export const DialogClose = D.Close;

/**
 * App dialog. Pass `guard` while the user has unsaved input: Escape, an outside
 * click or the close button then ask "Discard?" inside the dialog instead of
 * silently throwing their work away.
 */
export function DialogContent({
  title,
  description,
  className,
  children,
  footer,
  guard,
  tone = "default",
}: {
  title: string;
  description?: React.ReactNode;
  className?: string;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  guard?: { when: boolean; title?: string; text?: string };
  tone?: "default" | "danger";
}) {
  const [asking, setAsking] = React.useState(false);
  const closeRef = React.useRef<HTMLButtonElement>(null);
  const bypass = React.useRef(false);
  const guarded = !!guard?.when;

  function intercept(e: Event | React.SyntheticEvent) {
    if (guarded && !bypass.current) {
      e.preventDefault();
      setAsking(true);
    }
  }

  return (
    <D.Portal>
      <D.Overlay className="data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 bg-ink/40 fixed inset-0 z-40 backdrop-blur-[2px]" />
      <D.Content
        onEscapeKeyDown={(e) => {
          if (asking) {
            e.preventDefault();
            setAsking(false);
            return;
          }
          intercept(e);
        }}
        onPointerDownOutside={intercept}
        onInteractOutside={intercept}
        className={cn(
          "bg-card shadow-elev-3 fixed z-50 flex flex-col border focus:outline-none",
          // Bottom sheet on phones, centred card from sm up.
          "inset-x-0 bottom-0 max-h-[92dvh] rounded-t-2xl sm:inset-x-auto sm:top-1/2 sm:bottom-auto sm:left-1/2 sm:max-h-[calc(100dvh-3rem)] sm:w-[calc(100%-2rem)] sm:max-w-lg sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl",
          "data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-bottom-6 sm:data-[state=open]:zoom-in-[0.97] sm:data-[state=open]:slide-in-from-bottom-2 data-[state=open]:duration-300",
          "data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:slide-out-to-bottom-4 sm:data-[state=closed]:zoom-out-[0.98]",
          className,
        )}
      >
        <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-border sm:hidden" aria-hidden="true" />
        <div className="flex shrink-0 items-start gap-3 px-5 pt-4 pb-1 sm:px-6 sm:pt-6">
          {tone === "danger" && (
            <span className="bg-destructive/10 text-destructive grid size-10 shrink-0 place-items-center rounded-full">
              <TriangleAlert className="size-5" aria-hidden="true" />
            </span>
          )}
          <div className="min-w-0 flex-1 pr-8">
            <D.Title className="font-display text-[22px] leading-tight font-medium">{title}</D.Title>
            <D.Description
              className={cn("text-muted-foreground mt-1.5 text-sm", !description && "sr-only")}
            >
              {description ?? title}
            </D.Description>
          </div>
        </div>
        {children && (
          <div className="min-h-0 flex-1 overflow-y-auto px-5 pt-4 pb-5 sm:px-6 sm:pb-6">{children}</div>
        )}
        {footer && (
          <div className="bg-muted/50 flex shrink-0 flex-col-reverse gap-2 border-t px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:flex-row sm:justify-end sm:rounded-b-2xl sm:px-6">
            {footer}
          </div>
        )}
        <D.Close
          ref={closeRef}
          onClick={(e) => intercept(e)}
          className="text-muted-foreground hover:bg-muted hover:text-foreground absolute top-4 right-4 grid size-9 place-items-center rounded-full transition-colors sm:top-5 sm:right-5"
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </D.Close>

        {asking && (
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="discard-title"
            className="bg-card/97 animate-page-in absolute inset-0 z-10 grid place-items-center rounded-[inherit] p-6 text-center backdrop-blur-sm"
          >
            <div className="max-w-xs">
              <p id="discard-title" className="font-display text-xl font-medium">
                {guard?.title ?? "Discard your choices?"}
              </p>
              <p className="text-muted-foreground mt-2 text-sm">
                {guard?.text ?? "What you picked here hasn’t been saved. Nothing in your appointments has changed."}
              </p>
              <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-center">
                <Button variant="outline" autoFocus onClick={() => setAsking(false)}>
                  Keep editing
                </Button>
                <Button
                  variant="destructive"
                  onClick={() => {
                    bypass.current = true;
                    setAsking(false);
                    closeRef.current?.click();
                    bypass.current = false;
                  }}
                >
                  Discard
                </Button>
              </div>
            </div>
          </div>
        )}
      </D.Content>
    </D.Portal>
  );
}

/**
 * Standard confirmation for anything destructive or hard to undo.
 * The confirm button names the action ("Reset demo data", "Log out"), never "OK".
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel = "Go back",
  pendingLabel,
  pending,
  error,
  danger,
  onConfirm,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: React.ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  pendingLabel?: string;
  pending?: boolean;
  error?: React.ReactNode;
  danger?: boolean;
  onConfirm: () => void;
  children?: React.ReactNode;
}) {
  return (
    <Dialog open={open} onOpenChange={(v) => !pending && onOpenChange(v)}>
      <DialogContent
        title={title}
        description={description}
        tone={danger ? "danger" : "default"}
        footer={
          <>
            <DialogClose asChild>
              <Button variant="outline" disabled={pending}>
                {cancelLabel}
              </Button>
            </DialogClose>
            <Button
              variant={danger ? "destructive" : "default"}
              loading={pending}
              onClick={onConfirm}
            >
              {pending ? (pendingLabel ?? confirmLabel) : confirmLabel}
            </Button>
          </>
        }
      >
        {(children || error) && (
          <div className="space-y-3">
            {children}
            {error && (
              <div role="alert" className="fail">
                {error}
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

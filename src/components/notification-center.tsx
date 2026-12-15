"use client";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, BellOff, CheckCheck } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api-client";
import { Dialog, DialogContent, DialogTrigger } from "./ui/dialog";
import { Button } from "./ui/button";
import { Skeleton } from "./ui/misc";
import { Retry } from "./clinic";
import { cn } from "@/lib/utils";
import type { Role } from "@/shared/schemas/clinic";

type Notification = {
  id: string;
  kind: string;
  title: string;
  message: string;
  href: string;
  createdAt: string;
  readAt: string | null;
};
type Feed = { items: Notification[]; unread: number };

function ago(iso: string) {
  const s = Math.max(0, (Date.now() - Date.parse(iso)) / 1000);
  if (s < 60) return "Just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Karachi" });
}

/** Bell with unread count; opens the in-app notification feed. */
export function NotificationCenter({ role }: { role: Role }) {
  const [open, setOpen] = useState(false);
  const client = useQueryClient();
  const feed = useQuery({
    queryKey: ["notifications"],
    queryFn: () => api<Feed>("/api/notifications"),
    refetchInterval: 15000,
    refetchOnWindowFocus: true,
  });
  const refresh = () => client.invalidateQueries({ queryKey: ["notifications"] });
  const mark = useMutation({
    mutationFn: (id: string) => api(`/api/notifications/${id}`, { method: "PATCH" }),
    onSuccess: refresh,
    onError: () => toast.error("Couldn’t update this notification."),
  });
  const all = useMutation({
    mutationFn: () => api("/api/notifications", { method: "POST", body: { all: true } }),
    onSuccess: refresh,
    onError: () => toast.error("Couldn’t mark notifications as read."),
  });
  const fallback = role === "PATIENT" ? "/chat" : role === "DOCTOR" ? "/schedule" : "/reception";
  const unread = feed.data?.unread ?? 0;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}
        title="Notifications"
        className="bg-card text-foreground/80 hover:text-foreground hover:border-primary/40 relative grid size-10 shrink-0 place-items-center rounded-md border transition-colors"
      >
        <Bell size={18} aria-hidden="true" className={cn(unread && "motion-safe:animate-[wiggle_1.2s_ease-in-out_1]")} />
        {!!unread && (
          <span className="bg-sun text-ink ring-background absolute -top-1.5 -right-1.5 grid h-5 min-w-5 place-items-center rounded-full px-1 text-[10px] font-bold ring-2">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </DialogTrigger>
      <DialogContent
        title="Notifications"
        description="Waitlist updates and clinic activity, delivered in this app."
        footer={
          unread ? (
            <Button variant="outline" size="sm" loading={all.isPending} onClick={() => all.mutate()}>
              {!all.isPending && <CheckCheck size={15} aria-hidden="true" />}
              Mark all as read
            </Button>
          ) : undefined
        }
      >
        {feed.isPending ? (
          <div role="status" className="space-y-2">
            <span className="sr-only">Loading notifications…</span>
            {[0, 1, 2].map((i) => (
              <div key={i} className="rounded-lg border p-3">
                <Skeleton className="h-4 w-48 rounded-full" />
                <Skeleton className="mt-2 h-3 w-full rounded-full" />
                <Skeleton className="mt-2 h-3 w-20 rounded-full" />
              </div>
            ))}
          </div>
        ) : feed.isError ? (
          <Retry what="notifications" retry={() => feed.refetch()} />
        ) : !feed.data.items.length ? (
          <div className="py-8 text-center">
            <span className="bg-muted text-muted-foreground mx-auto grid size-11 place-items-center rounded-full">
              <BellOff size={20} aria-hidden="true" />
            </span>
            <p className="mt-3 font-medium">You’re all caught up.</p>
            <p className="text-muted-foreground mt-1 text-sm">Waitlist offers and changes will show up here.</p>
          </div>
        ) : (
          <ul className="space-y-2">
            {feed.data.items.map((n) => (
              <li key={n.id}>
                <a
                  href={n.href || fallback}
                  onClick={() => {
                    if (!n.readAt) mark.mutate(n.id);
                    setOpen(false);
                  }}
                  className={cn(
                    "relative block rounded-lg border p-3 pl-4 transition-colors hover:bg-accent/50",
                    n.readAt ? "text-muted-foreground" : "border-primary/30 bg-accent/30",
                  )}
                >
                  {!n.readAt && (
                    <span aria-hidden="true" className="bg-primary absolute top-3 bottom-3 left-0 w-[3px] rounded-full" />
                  )}
                  <div className="flex items-start justify-between gap-3">
                    <p className={cn("text-sm", n.readAt ? "font-medium" : "text-foreground font-semibold")}>
                      {n.title}
                      {!n.readAt && <span className="sr-only"> (unread)</span>}
                    </p>
                    <time className="time text-muted-foreground shrink-0 text-[11px]" dateTime={n.createdAt}>
                      {ago(n.createdAt)}
                    </time>
                  </div>
                  <p className="text-muted-foreground mt-1 text-sm">{n.message}</p>
                </a>
              </li>
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
}

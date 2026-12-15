"use client";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, CheckCheck } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api-client";
import { Dialog, DialogContent, DialogTrigger } from "./ui/dialog";
import type { Role } from "@/shared/schemas/clinic";

type Notification = {
  id: string; kind: string; title: string; message: string; href: string;
  createdAt: string; readAt: string | null;
};
type Feed = { items: Notification[]; unread: number };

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
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger className="action relative" aria-label={`Notifications${feed.data?.unread ? `, ${feed.data.unread} unread` : ""}`}>
        <Bell size={17} />
        {!!feed.data?.unread && <span className="absolute -right-1 -top-1 grid min-h-5 min-w-5 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold text-white">{feed.data.unread > 9 ? "9+" : feed.data.unread}</span>}
      </DialogTrigger>
      <DialogContent title="Notifications" description="Waitlist updates and clinic activity, delivered in this app.">
        {!!feed.data?.unread && <button className="action mb-3 ml-auto" disabled={all.isPending} onClick={() => all.mutate()}><CheckCheck size={15} /> Mark all read</button>}
        {feed.isPending ? <p className="hint py-6 text-center">Loading notifications…</p> : feed.isError ? <p className="hint py-6 text-center">Notifications are temporarily unavailable. They’ll retry automatically.</p> : !feed.data.items.length ? <p className="hint py-6 text-center">You’re all caught up.</p> : <div className="max-h-[60dvh] space-y-2 overflow-y-auto">
          {feed.data.items.map((n) => <a key={n.id} href={n.href || fallback} onClick={async (e) => { e.preventDefault(); if (!n.readAt) await mark.mutateAsync(n.id).catch(() => undefined); setOpen(false); window.location.assign(n.href || fallback); }} className={`block rounded-xl border p-3 transition hover:bg-accent ${n.readAt ? "opacity-75" : "border-primary/40 bg-accent/40"}`}>
            <div className="flex items-start justify-between gap-3"><strong className="text-sm">{n.title}</strong>{!n.readAt && <span className="mt-1 size-2 shrink-0 rounded-full bg-primary" />}</div>
            <p className="hint mt-1">{n.message}</p>
            <time className="text-muted-foreground mt-2 block text-xs" dateTime={n.createdAt}>{new Date(n.createdAt).toLocaleString([], { timeZone: "Asia/Karachi" })} PKT</time>
          </a>)}
        </div>}
      </DialogContent>
    </Dialog>
  );
}

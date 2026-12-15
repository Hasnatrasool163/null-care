import { z } from "zod";
import { authedRoute } from "@/server/http";
import { listNotifications, markNotificationsRead, notificationBadge } from "@/server/clinic/notifications";
import { processExpiredWaitlistOffers } from "@/server/clinic/waitlist";

export const GET = authedRoute({}, async ({ user }) => {
  await processExpiredWaitlistOffers();
  return {
    items: await listNotifications(user.id),
    unread: await notificationBadge(user.id),
  };
});

const body = z.object({ all: z.literal(true) });
export const POST = authedRoute({ body }, async ({ user }) => {
  await markNotificationsRead(user.id);
  return { ok: true };
});

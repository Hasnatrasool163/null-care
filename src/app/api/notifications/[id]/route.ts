import { assertUuid, authedRoute } from "@/server/http";
import { markNotificationsRead } from "@/server/clinic/notifications";

export const PATCH = authedRoute({}, async ({ user, params }) => {
  await markNotificationsRead(user.id, assertUuid(params.id, "Notification"));
  return { ok: true };
});

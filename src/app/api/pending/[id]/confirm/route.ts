import { assertUuid, authedRoute } from "@/server/http";
import { confirmPending } from "@/server/clinic/appointment.service";

export const POST = authedRoute(
  {},
  async ({ user, params }) => confirmPending(user, assertUuid(params.id, "Confirmation")),
  ["PATIENT"],
);

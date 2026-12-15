import { assertUuid, authedRoute } from "@/server/http";
import { declinePending } from "@/server/clinic/appointment.service";

export const POST = authedRoute(
  {},
  async ({ user, params }) => declinePending(user, assertUuid(params.id, "Confirmation")),
  ["PATIENT"],
);

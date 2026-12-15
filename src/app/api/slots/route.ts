import { authedRoute } from "@/server/http";
import { getSlots } from "@/server/clinic/query.service";
import { slotsQuerySchema } from "@/shared/schemas/clinic";

export const GET = authedRoute({ query: slotsQuerySchema }, async ({ user, query }) =>
  getSlots(user, query.doctorId, query.date),
);
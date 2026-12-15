import { z } from "zod";
import { authedRoute } from "@/server/http";
import { listManagedWaitlist, manageWaitlist } from "@/server/clinic/waitlist";

export const GET = authedRoute({}, ({ user }) =>
  listManagedWaitlist({ id: user.id, role: user.role as "RECEPTION" | "DOCTOR" }),
  ["RECEPTION", "DOCTOR"],
);

const body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("REMOVE"), entryId: z.string().uuid() }),
  z.object({ action: z.literal("OFFER_NEXT"), doctorId: z.string().uuid(), date: z.iso.date(), time: z.iso.time({ precision: -1 }) }),
]);
export const POST = authedRoute({ body }, ({ user, body }) =>
  manageWaitlist({ ...body, actor: { id: user.id, role: user.role as "RECEPTION" | "DOCTOR" } }),
  ["RECEPTION", "DOCTOR"],
);

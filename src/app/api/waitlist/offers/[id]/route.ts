import { z } from "zod";
import { assertUuid, authedRoute } from "@/server/http";
import { declinePatientOffer } from "@/server/clinic/waitlist";

const body = z.object({ action: z.literal("DECLINE") });
export const POST = authedRoute({ body }, ({ user, params }) =>
  declinePatientOffer(user.id, assertUuid(params.id, "Waitlist offer")),
  ["PATIENT"],
);

import { authedRoute } from "@/server/http";
import { listPatientOffers } from "@/server/clinic/waitlist";
export const GET = authedRoute({}, ({ user }) => listPatientOffers(user.id), [
  "PATIENT",
]);

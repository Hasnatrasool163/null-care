import { authedRoute } from "@/server/http";
import { waitlist } from "@/server/clinic/waitlist";
export const GET = authedRoute({}, ({ user }) => waitlist(user.id, true), [
  "PATIENT",
]);

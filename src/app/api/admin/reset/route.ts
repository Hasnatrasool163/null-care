import { authedRoute } from "@/server/http";
import { resetDemoData } from "@/server/clinic/reset.service";

export const POST = authedRoute(
  {},
  async () => {
    await resetDemoData();
    return { ok: true };
  },
  ["RECEPTION"],
);
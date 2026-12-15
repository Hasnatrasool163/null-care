import { authedRoute } from "@/server/http";
import { changePasswordSchema } from "@/shared/schemas/auth";
import { authService } from "@/server/services/auth.service";

export const POST = authedRoute({ body: changePasswordSchema }, async ({ user, body }) =>
  authService.changePassword(user, body),
);

import { signOut } from "@/lib/session";
import { userRoute } from "@/lib/user-route";

export const POST = userRoute("/api/account/sign-out", async () => {
  await signOut();
  return Response.json({});
});

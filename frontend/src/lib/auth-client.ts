import { createAuthClient } from "better-auth/client";
import { usernameClient } from "better-auth/client/plugins";
export { resolveAuthErrorMessage, resolveSafeRedirect } from "./auth-redirect";

export const authClient = createAuthClient({ plugins: [usernameClient()] });

export const { signIn, signUp, signOut, useSession } = authClient;

/** Better Auth 仍需要 email 字段，前台只展示用户名；这里生成内部邮箱，不向用户发送邮件。 */
export function usernameToEmail(username: string) {
  const encoded = Array.from(username).map((char) => char.codePointAt(0)?.toString(16)).join("-");
  return `user-${encoded}@local.study`;
}

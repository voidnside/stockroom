import "server-only";

import { redirect } from "next/navigation";

import { auth } from "@/auth";

export type CurrentUser = {
  id: string;
  name: string | null;
  email: string;
};

/**
 * Resolve the signed-in user for the current request.
 *
 * Uses `use cache: private` so the session read gets a cache lifetime and
 * can be prefetched (see the Cache Components auth guide). `redirect()`
 * throws, so failed lookups are never cached — only resolved users are.
 */
export async function getCurrentUser(): Promise<CurrentUser> {
  "use cache: private";

  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  return {
    id: session.user.id,
    name: session.user.name ?? null,
    email: session.user.email ?? "",
  };
}

/**
 * Same as `getCurrentUser` but for route handlers, which must not redirect:
 * returns null when unauthenticated.
 */
export async function getOptionalUser(): Promise<CurrentUser | null> {
  const session = await auth();
  if (!session?.user?.id) return null;

  return {
    id: session.user.id,
    name: session.user.name ?? null,
    email: session.user.email ?? "",
  };
}

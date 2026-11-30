import { getCurrentUser } from "@/lib/auth";
import { SignOutButton } from "@/components/sign-out-button";

/** Current user + sign-out (streams in behind Suspense). */
export async function UserArea() {
  const user = await getCurrentUser();

  const initial = (user.name ?? user.email).trim().charAt(0).toUpperCase();

  return (
    <div className="flex items-center gap-3">
      <div className="hidden text-right sm:block">
        <div className="text-sm font-medium text-zinc-800">
          {user.name ?? user.email}
        </div>
        <div className="text-xs text-zinc-500">{user.email}</div>
      </div>
      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-100 text-sm font-semibold text-emerald-700">
        {initial}
      </div>
      <SignOutButton />
    </div>
  );
}

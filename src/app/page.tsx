import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";

import { auth } from "@/auth";

/** Send signed-in visitors to the dashboard, everyone else to login. */
export default function Home() {
  return (
    <Suspense fallback={null}>
      <HomeGate />
    </Suspense>
  );
}

async function HomeGate() {
  // The session check is per-request (and uses crypto) — never prerender it.
  await connection();
  const session = await auth();
  return redirect(session?.user ? "/dashboard" : "/login");
}

"use client";

import { signOut } from "next-auth/react";

import { Button } from "@/components/ui";

export function SignOutButton() {
  return (
    <Button
      variant="ghost"
      type="button"
      onClick={() => signOut({ redirectTo: "/login" })}
    >
      Sign out
    </Button>
  );
}

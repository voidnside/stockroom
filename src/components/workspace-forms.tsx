"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { Button, Field, FormError, Input, Select } from "@/components/ui";

/** Create a new workspace and make it active. */
export function WorkspaceCreateForm() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);

    const fd = new FormData(event.currentTarget);
    const res = await fetch("/api/workspaces", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: String(fd.get("name") ?? "") }),
    });

    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      setError(data.error ?? "Could not create the workspace");
      setPending(false);
      return;
    }

    (event.target as HTMLFormElement).reset();
    setPending(false);
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <FormError message={error} />
      <Field label="Workspace name" htmlFor="ws-name">
        <Input
          id="ws-name"
          name="name"
          required
          placeholder="Second store location…"
        />
      </Field>
      <Button type="submit" disabled={pending}>
        {pending ? "Creating…" : "Create workspace"}
      </Button>
    </form>
  );
}

/** Switch to another workspace from the workspaces page. */
export function SwitchWorkspaceButton({ workspaceId }: { workspaceId: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function switchWorkspace() {
    setPending(true);
    const res = await fetch("/api/workspaces/active", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ workspaceId }),
    });
    setPending(false);
    if (res.ok) router.refresh();
  }

  return (
    <Button
      type="button"
      variant="secondary"
      disabled={pending}
      onClick={switchWorkspace}
    >
      {pending ? "Switching…" : "Switch to"}
    </Button>
  );
}

/** Add an existing account to the active workspace (OWNER only). */
export function MemberAddForm({ workspaceId }: { workspaceId: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    setSuccess(null);

    const fd = new FormData(event.currentTarget);
    const email = String(fd.get("email") ?? "");
    const role = String(fd.get("role") ?? "STAFF");

    const res = await fetch(`/api/workspaces/${workspaceId}/members`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, role }),
    });

    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      setError(data.error ?? "Could not add the member");
      setPending(false);
      return;
    }

    (event.target as HTMLFormElement).reset();
    setSuccess(`${email} added`);
    setPending(false);
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <FormError message={error} />
      {success ? (
        <div
          role="status"
          className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700"
        >
          {success}
        </div>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Email" htmlFor="member-email" hint="must be registered">
          <Input
            id="member-email"
            name="email"
            type="email"
            required
            placeholder="teammate@business.com"
          />
        </Field>
        <Field label="Role" htmlFor="member-role">
          <Select id="member-role" name="role" defaultValue="STAFF">
            <option value="STAFF">Staff — inventory work</option>
            <option value="OWNER">Owner — full access</option>
          </Select>
        </Field>
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? "Adding…" : "Add member"}
      </Button>
    </form>
  );
}

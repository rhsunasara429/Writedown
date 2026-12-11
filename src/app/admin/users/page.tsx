"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

interface AdminUser {
  id: string;
  name: string;
  email: string;
  createdAt: number;
  lastLoginAt: number | null;
  loginCount: number;
  credits: number;
}

interface AdminUsersResponse {
  total: number;
  signupsLast7Days: number;
  activeLast7Days: number;
  users: AdminUser[];
}

type LoadState =
  | { status: "loading" }
  | { status: "ready"; data: AdminUsersResponse }
  | { status: "signed-out" }
  | { status: "forbidden" }
  | { status: "error" };

function formatDateTime(timestamp: number | null): string {
  if (timestamp === null) return "Never";
  return new Date(timestamp).toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function AdminUsersPage() {
  const [state, setState] = useState<LoadState>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const response = await fetch("/api/admin/users", {
          cache: "no-store",
        });
        if (cancelled) return;
        if (response.status === 401) {
          setState({ status: "signed-out" });
          return;
        }
        if (response.status === 403) {
          setState({ status: "forbidden" });
          return;
        }
        if (!response.ok) {
          setState({ status: "error" });
          return;
        }
        const data = (await response.json()) as AdminUsersResponse;
        if (!cancelled) setState({ status: "ready", data });
      } catch {
        if (!cancelled) setState({ status: "error" });
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <main className="min-h-dvh bg-paper px-5 py-10 text-ink sm:px-10">
      <div className="mx-auto w-full max-w-6xl">
        <p className="text-caption-uppercase text-muted">
          Owner admin · Registered accounts only
        </p>
        <h1 className="mt-3 font-display text-display-md text-ink">Users</h1>
        <p className="mt-3 max-w-xl text-body-sm text-muted">
          Everyone who has signed up for Writedown, with their sign-up date and
          login activity. Guest trials are not included.
        </p>

        {state.status === "loading" && (
          <p className="mt-10 text-body-sm text-muted">Loading users…</p>
        )}

        {state.status === "signed-out" && (
          <div className="mt-10 rounded-xl border border-line bg-surface p-6">
            <p className="text-title-sm text-ink">Sign in required</p>
            <p className="mt-2 text-body-sm text-muted">
              This page is visible only to the owner account.
            </p>
            <Link
              href="/login"
              className="mt-5 inline-block rounded-pill bg-primary px-5 py-2 text-button text-on-primary"
            >
              Sign in
            </Link>
          </div>
        )}

        {state.status === "forbidden" && (
          <div className="mt-10 rounded-xl border border-line bg-surface p-6">
            <p className="text-title-sm text-ink">Access restricted</p>
            <p className="mt-2 text-body-sm text-muted">
              This page is visible only to the owner account.
            </p>
            <Link
              href="/studio"
              className="mt-5 inline-block rounded-pill bg-primary px-5 py-2 text-button text-on-primary"
            >
              Go to studio
            </Link>
          </div>
        )}

        {state.status === "error" && (
          <div className="mt-10 rounded-xl border border-line bg-surface p-6">
            <p className="text-title-sm text-ink">Couldn&apos;t load users</p>
            <p className="mt-2 text-body-sm text-muted">
              Something went wrong while loading this page. Try reloading.
            </p>
          </div>
        )}

        {state.status === "ready" && (
          <>
            <section
              aria-label="User totals"
              className="mt-8 grid gap-4 sm:grid-cols-3"
            >
              <div className="rounded-xl border border-line bg-surface p-6">
                <p className="text-caption-uppercase text-muted">
                  Total registered users
                </p>
                <p className="mt-2 font-display text-display-sm text-ink">
                  {state.data.total.toLocaleString("en-US")}
                </p>
              </div>
              <div className="rounded-xl border border-line bg-surface p-6">
                <p className="text-caption-uppercase text-muted">
                  New sign-ups · 7 days
                </p>
                <p className="mt-2 font-display text-display-sm text-ink">
                  {state.data.signupsLast7Days.toLocaleString("en-US")}
                </p>
              </div>
              <div className="rounded-xl border border-line bg-surface p-6">
                <p className="text-caption-uppercase text-muted">
                  Logged in · 7 days
                </p>
                <p className="mt-2 font-display text-display-sm text-ink">
                  {state.data.activeLast7Days.toLocaleString("en-US")}
                </p>
              </div>
            </section>

            <section
              aria-label="Registered users"
              className="mt-6 overflow-x-auto rounded-xl border border-line bg-surface"
            >
              {state.data.users.length === 0 ? (
                <p className="p-6 text-body-sm text-muted">
                  No registered users yet. Sign-ups will appear here as soon as
                  someone creates an account.
                </p>
              ) : (
                <table className="w-full min-w-[720px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-line">
                      <th scope="col" className="px-6 py-4 text-caption-uppercase text-muted">
                        Name
                      </th>
                      <th scope="col" className="px-6 py-4 text-caption-uppercase text-muted">
                        Email
                      </th>
                      <th scope="col" className="px-6 py-4 text-caption-uppercase text-muted">
                        Signed up
                      </th>
                      <th scope="col" className="px-6 py-4 text-caption-uppercase text-muted">
                        Last login
                      </th>
                      <th scope="col" className="px-6 py-4 text-caption-uppercase text-muted">
                        Logins
                      </th>
                      <th scope="col" className="px-6 py-4 text-caption-uppercase text-muted">
                        Credits
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {state.data.users.map((user) => (
                      <tr key={user.id} className="border-b border-line-soft last:border-b-0">
                        <td className="px-6 py-4 text-body-sm text-ink">{user.name}</td>
                        <td className="px-6 py-4 text-body-sm text-muted">{user.email}</td>
                        <td className="whitespace-nowrap px-6 py-4 text-body-sm text-muted">
                          {formatDateTime(user.createdAt)}
                        </td>
                        <td className="whitespace-nowrap px-6 py-4 text-body-sm text-muted">
                          {formatDateTime(user.lastLoginAt)}
                        </td>
                        <td className="px-6 py-4 text-body-sm text-ink">
                          {user.loginCount.toLocaleString("en-US")}
                        </td>
                        <td className="px-6 py-4 text-body-sm text-ink">
                          {user.credits.toLocaleString("en-US")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          </>
        )}

        <p className="mt-8 text-caption text-muted">
          <Link href="/studio" className="underline">
            ← Back to studio
          </Link>
        </p>
      </div>
    </main>
  );
}

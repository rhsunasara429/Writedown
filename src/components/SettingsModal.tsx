"use client";

import { FormEvent, useState } from "react";
import type { PublicUser, SettingsTab } from "@/lib/types";
import { apiFetch } from "@/lib/client";
import Modal from "./Modal";
import {
  AlertTriangleIcon,
  CheckIcon,
  DownloadIcon,
  ExternalLinkIcon,
  KeyIcon,
  LoaderIcon,
  LogOutIcon,
  PaletteIcon,
  ShieldIcon,
  SparkleIcon,
  UserIcon,
} from "./Icons";

interface Props {
  initialTab?: SettingsTab;
  user: PublicUser;
  aiReady: boolean;
  hasPersonalKey: boolean;
  darkMode: boolean;
  agentCount: number;
  onClose: () => void;
  onUserUpdate: (user: PublicUser) => void;
  onPersonalKeyChange: (key: string) => void;
  onThemeChange: (dark: boolean) => void;
  onLogout: () => void;
  onAccountDeleted: () => void;
}

const inputClass =
  "w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 text-sm text-ink outline-none transition placeholder:text-muted/70 focus:border-primary focus:ring-4 focus:ring-primary/10";

const labelClass = "mb-1.5 block text-xs font-semibold text-ink";

const TABS: { id: SettingsTab; label: string; icon: typeof UserIcon }[] = [
  { id: "account", label: "Account", icon: UserIcon },
  { id: "appearance", label: "Appearance", icon: PaletteIcon },
  { id: "ai", label: "AI & keys", icon: SparkleIcon },
  { id: "data", label: "Data & privacy", icon: ShieldIcon },
];

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function SectionHeading({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div>
      <h3 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
        {title}
      </h3>
      <p className="mt-1 text-xs leading-relaxed text-muted">{description}</p>
    </div>
  );
}

function StatusMessage({
  tone,
  children,
}: {
  tone: "success" | "error";
  children: React.ReactNode;
}) {
  return (
    <p
      className={`rounded-lg border px-3 py-2 text-xs ${
        tone === "success"
          ? "border-success/20 bg-success/8 text-success"
          : "border-danger/20 bg-danger/8 text-danger"
      }`}
    >
      {children}
    </p>
  );
}

function AccountSection({
  user,
  onUserUpdate,
  onLogout,
}: {
  user: PublicUser;
  onUserUpdate: (user: PublicUser) => void;
  onLogout: () => void;
}) {
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [profileSaved, setProfileSaved] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [passwordSaved, setPasswordSaved] = useState(false);

  async function saveProfile(event: FormEvent) {
    event.preventDefault();
    if (savingProfile) return;
    setSavingProfile(true);
    setProfileError("");
    setProfileSaved(false);
    try {
      const data = await apiFetch<{ user: PublicUser }>("/api/auth/me", {
        method: "PATCH",
        body: JSON.stringify({ name, email }),
      });
      onUserUpdate(data.user);
      setProfileSaved(true);
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : "Could not save your profile.");
    } finally {
      setSavingProfile(false);
    }
  }

  async function changePassword(event: FormEvent) {
    event.preventDefault();
    if (savingPassword) return;
    setPasswordError("");
    setPasswordSaved(false);
    if (newPassword !== confirmPassword) {
      setPasswordError("New passwords do not match.");
      return;
    }
    setSavingPassword(true);
    try {
      await apiFetch("/api/auth/password", {
        method: "POST",
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordSaved(true);
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : "Could not update your password.");
    } finally {
      setSavingPassword(false);
    }
  }

  return (
    <div className="space-y-6">
      <SectionHeading
        title="Account"
        description="Your profile and sign-in details for Writedown."
      />

      <form
        onSubmit={saveProfile}
        className="rounded-2xl border border-line bg-surface p-4 sm:p-5"
      >
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary text-sm font-bold text-white">
            {initials(user.name) || "W"}
          </span>
          <div>
            <p className="text-sm font-bold text-ink">{user.name}</p>
            <p className="text-xs text-muted">
              Member since{" "}
              {new Date(user.createdAt).toLocaleDateString(undefined, {
                month: "short",
                year: "numeric",
              })}
            </p>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className={labelClass}>Name</span>
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
              minLength={2}
              maxLength={60}
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className={labelClass}>Email</span>
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              className={inputClass}
            />
          </label>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-2">
            {profileError && <StatusMessage tone="error">{profileError}</StatusMessage>}
            {profileSaved && (
              <StatusMessage tone="success">Profile updated.</StatusMessage>
            )}
          </div>
          <button
            type="submit"
            disabled={savingProfile}
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-strong disabled:opacity-50"
          >
            {savingProfile && <LoaderIcon className="h-4 w-4" />}
            {savingProfile ? "Saving…" : "Save profile"}
          </button>
        </div>
      </form>

      <form
        onSubmit={changePassword}
        className="rounded-2xl border border-line bg-surface p-4 sm:p-5"
      >
        <h4 className="text-sm font-bold text-ink">Password</h4>
        <p className="mt-1 text-xs text-muted">
          Use at least 8 characters. Other sessions will be signed out.
        </p>

        <div className="mt-4 space-y-3">
          <label className="block">
            <span className={labelClass}>Current password</span>
            <input
              type="password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              required
              autoComplete="current-password"
              className={inputClass}
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className={labelClass}>New password</span>
              <input
                type="password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                required
                minLength={8}
                autoComplete="new-password"
                className={inputClass}
              />
            </label>
            <label className="block">
              <span className={labelClass}>Confirm new password</span>
              <input
                type="password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                required
                minLength={8}
                autoComplete="new-password"
                className={inputClass}
              />
            </label>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-2">
            {passwordError && <StatusMessage tone="error">{passwordError}</StatusMessage>}
            {passwordSaved && (
              <StatusMessage tone="success">Password updated.</StatusMessage>
            )}
          </div>
          <button
            type="submit"
            disabled={savingPassword}
            className="inline-flex items-center gap-2 rounded-xl border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-ink transition hover:bg-surface-soft disabled:opacity-50"
          >
            {savingPassword && <LoaderIcon className="h-4 w-4" />}
            {savingPassword ? "Updating…" : "Update password"}
          </button>
        </div>
      </form>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-4 sm:p-5">
        <div>
          <p className="text-sm font-bold text-ink">Signed in on this device</p>
          <p className="mt-0.5 text-xs text-muted">
            Signing out will not delete your agents or files.
          </p>
        </div>
        <button
          onClick={onLogout}
          className="inline-flex items-center gap-2 rounded-xl border border-line px-4 py-2.5 text-sm font-semibold text-ink transition hover:bg-surface-soft"
        >
          <LogOutIcon className="h-4 w-4" />
          Log out
        </button>
      </div>
    </div>
  );
}

function AppearanceSection({
  darkMode,
  onThemeChange,
}: {
  darkMode: boolean;
  onThemeChange: (dark: boolean) => void;
}) {
  return (
    <div className="space-y-6">
      <SectionHeading
        title="Appearance"
        description="Choose how Writedown looks on this device."
      />

      <div className="grid gap-3 sm:grid-cols-2">
        <button
          onClick={() => onThemeChange(false)}
          className={`rounded-2xl border p-3 text-left transition ${
            !darkMode
              ? "border-primary ring-4 ring-primary/10"
              : "border-line hover:border-primary/30"
          }`}
        >
          <div className="rounded-xl border border-[#e6e3da] bg-[#f7f6f2] p-3">
            <div className="h-2 w-12 rounded-full bg-[#101018]/25" />
            <div className="mt-1.5 h-2 w-20 rounded-full bg-[#101018]/10" />
            <div className="mt-3 flex gap-1.5">
              <div className="h-8 flex-1 rounded-lg border border-[#e6e3da] bg-white" />
              <div className="h-8 w-8 rounded-lg bg-[#5b4bff]" />
            </div>
          </div>
          <div className="mt-2.5 flex items-center justify-between px-0.5">
            <span className="text-sm font-semibold text-ink">Light</span>
            {!darkMode && <CheckIcon className="h-4 w-4 text-primary" />}
          </div>
        </button>

        <button
          onClick={() => onThemeChange(true)}
          className={`rounded-2xl border p-3 text-left transition ${
            darkMode
              ? "border-primary ring-4 ring-primary/10"
              : "border-line hover:border-primary/30"
          }`}
        >
          <div className="rounded-xl border border-[#262733] bg-[#0b0c11] p-3">
            <div className="h-2 w-12 rounded-full bg-white/25" />
            <div className="mt-1.5 h-2 w-20 rounded-full bg-white/10" />
            <div className="mt-3 flex gap-1.5">
              <div className="h-8 flex-1 rounded-lg border border-[#262733] bg-[#14151c]" />
              <div className="h-8 w-8 rounded-lg bg-[#7c6dff]" />
            </div>
          </div>
          <div className="mt-2.5 flex items-center justify-between px-0.5">
            <span className="text-sm font-semibold text-ink">Dark</span>
            {darkMode && <CheckIcon className="h-4 w-4 text-primary" />}
          </div>
        </button>
      </div>

      <div className="rounded-2xl border border-line bg-surface p-4">
        <p className="text-xs leading-relaxed text-muted">
          Your theme is saved in this browser. You can also switch it from the
          top bar at any time.
        </p>
      </div>
    </div>
  );
}

function AiSection({
  aiReady,
  hasPersonalKey,
  onPersonalKeyChange,
}: {
  aiReady: boolean;
  hasPersonalKey: boolean;
  onPersonalKeyChange: (key: string) => void;
}) {
  const [key, setKey] = useState(() =>
    typeof window === "undefined" ? "" : (localStorage.getItem("studio-key") ?? "")
  );
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  function saveKey(event: FormEvent) {
    event.preventDefault();
    const trimmed = key.trim();
    if (!trimmed) {
      setError("Paste a Gemini API key first.");
      return;
    }
    localStorage.setItem("studio-key", trimmed);
    onPersonalKeyChange(trimmed);
    setSaved(true);
    setError("");
  }

  function removeKey() {
    localStorage.removeItem("studio-key");
    setKey("");
    onPersonalKeyChange("");
    setSaved(true);
    setError("");
  }

  return (
    <div className="space-y-6">
      <SectionHeading
        title="AI access"
        description="Writedown handles the AI connection so you can focus on the work."
      />

      <div
        className={`rounded-2xl border p-4 sm:p-5 ${
          aiReady
            ? "border-success/25 bg-success/5"
            : "border-amber-400/30 bg-amber-400/5"
        }`}
      >
        <div className="flex items-start gap-3">
          <span
            className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
              aiReady ? "bg-success/15 text-success" : "bg-amber-400/15 text-amber-500"
            }`}
          >
            <SparkleIcon className="h-4 w-4" />
          </span>
          <div>
            <p className="text-sm font-bold text-ink">
              {aiReady ? "Writedown AI is included" : "Writedown AI is not configured"}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              {aiReady
                ? "Your account uses Writedown's shared AI connection. You do not need an API key to build agents or chat."
                : "This deployment does not have a shared AI key yet. Add your own free Gemini key below to keep using Writedown."}
            </p>
          </div>
        </div>
      </div>

      <form
        onSubmit={saveKey}
        className="rounded-2xl border border-line bg-surface p-4 sm:p-5"
      >
        <div className="flex items-center gap-2">
          <KeyIcon className="h-4 w-4 text-muted" />
          <h4 className="text-sm font-bold text-ink">
            Personal Gemini key{" "}
            <span className="font-normal text-muted">
              ({aiReady ? "optional" : "required"})
            </span>
          </h4>
        </div>
        <p className="mt-1 text-xs leading-relaxed text-muted">
          Stored only in this browser and sent with your requests. Use this if you
          want your own quota or the shared key is unavailable.
        </p>

        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <input
            type="password"
            value={key}
            onChange={(event) => {
              setKey(event.target.value);
              setSaved(false);
            }}
            placeholder="Paste your Gemini API key"
            className={inputClass}
          />
          <div className="flex shrink-0 gap-2">
            <button
              type="submit"
              className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-strong"
            >
              Save key
            </button>
            {(hasPersonalKey || key) && (
              <button
                type="button"
                onClick={removeKey}
                className="rounded-xl border border-line px-3 py-2.5 text-sm font-semibold text-ink transition hover:bg-surface-soft"
              >
                Remove
              </button>
            )}
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <a
            href="https://aistudio.google.com/apikey"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:text-primary-strong"
          >
            Get a free key from Google AI Studio
            <ExternalLinkIcon className="h-3 w-3" />
          </a>
          {hasPersonalKey && (
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-success">
              <span className="h-1.5 w-1.5 rounded-full bg-success" />
              Personal key active
            </span>
          )}
        </div>

        {error && (
          <div className="mt-3">
            <StatusMessage tone="error">{error}</StatusMessage>
          </div>
        )}
        {saved && (
          <div className="mt-3">
            <StatusMessage tone="success">AI key settings updated.</StatusMessage>
          </div>
        )}
      </form>
    </div>
  );
}

function DataSection({
  agentCount,
  guest,
  onAccountDeleted,
}: {
  agentCount: number;
  guest: boolean;
  onAccountDeleted: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const [password, setPassword] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  async function deleteAccount(event: FormEvent) {
    event.preventDefault();
    if (deleting) return;
    setDeleting(true);
    setError("");
    try {
      await apiFetch("/api/auth/me", {
        method: "DELETE",
        body: JSON.stringify({ password }),
      });
      onAccountDeleted();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete your account.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <SectionHeading
        title="Data & privacy"
        description={
          guest
            ? "Take your work with you."
            : "Take your work with you, or close your account for good."
        }
      />

      <div className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
            <DownloadIcon className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-ink">Export your data</p>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              Download a JSON file with your agents, chats, and uploaded notes.
            </p>
          </div>
        </div>
        <a
          href="/api/account/export"
          className="mt-3 inline-flex items-center gap-2 rounded-xl border border-line px-4 py-2.5 text-sm font-semibold text-ink transition hover:bg-surface-soft"
        >
          <DownloadIcon className="h-4 w-4" />
          Download export
        </a>
      </div>

      <div className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
        <p className="text-sm font-bold text-ink">Your workspace</p>
        <p className="mt-1 text-xs text-muted">
          {agentCount} {agentCount === 1 ? "agent" : "agents"} in this{" "}
          {guest ? "device's workspace." : "account."}
        </p>
        {guest && (
          <p className="mt-2 text-xs leading-relaxed text-muted">
            This workspace is linked to this browser. Clearing site data will
            make these agents and files unreachable.
          </p>
        )}
      </div>

      {!guest && (
        <div className="rounded-2xl border border-danger/25 bg-danger/5 p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-danger/10 text-danger">
              <AlertTriangleIcon className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-bold text-ink">Delete account</p>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                This permanently deletes your account, agents, chats, and uploaded
                files. This cannot be undone.
              </p>
            </div>
          </div>

          {!confirming ? (
            <button
              onClick={() => setConfirming(true)}
              className="mt-4 rounded-xl border border-danger/30 bg-surface px-4 py-2.5 text-sm font-semibold text-danger transition hover:bg-danger/8"
            >
              Delete my account
            </button>
          ) : (
            <form onSubmit={deleteAccount} className="mt-4 space-y-3">
              <label className="block">
                <span className={labelClass}>
                  Enter your password to confirm
                </span>
                <input
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  autoFocus
                  autoComplete="current-password"
                  className={inputClass}
                />
              </label>
              {error && <StatusMessage tone="error">{error}</StatusMessage>}
              <div className="flex flex-wrap gap-2">
                <button
                  type="submit"
                  disabled={deleting}
                  className="inline-flex items-center gap-2 rounded-xl bg-danger px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
                >
                  {deleting && <LoaderIcon className="h-4 w-4" />}
                  {deleting ? "Deleting…" : "Delete forever"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirming(false);
                    setPassword("");
                    setError("");
                  }}
                  disabled={deleting}
                  className="rounded-xl border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-ink transition hover:bg-surface-soft disabled:opacity-50"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}

export default function SettingsModal({
  initialTab,
  user,
  aiReady,
  hasPersonalKey,
  darkMode,
  agentCount,
  onClose,
  onUserUpdate,
  onPersonalKeyChange,
  onThemeChange,
  onLogout,
  onAccountDeleted,
}: Props) {
  const guest = Boolean(user.guest);
  const tabs = guest ? TABS.filter((item) => item.id !== "account") : TABS;
  const [tab, setTab] = useState<SettingsTab>(() => {
    if (initialTab === "account" && guest) return "appearance";
    return initialTab ?? (guest ? "appearance" : "account");
  });

  return (
    <Modal open onClose={onClose} className="max-w-4xl">
      <div className="flex h-[min(760px,calc(100dvh-2rem))] flex-col">
        <div className="border-b border-line p-6 pr-14">
          <h2 className="font-display text-xl font-bold tracking-[-0.03em] text-ink">
            Settings
          </h2>
          <p className="mt-1 text-xs text-muted">
            Manage your {guest ? "workspace" : "account"}, appearance, AI access,
            and data.
          </p>
        </div>

        <div className="flex min-h-0 flex-1 flex-col sm:flex-row">
          <nav className="flex shrink-0 gap-1 overflow-x-auto border-b border-line p-2 sm:w-56 sm:flex-col sm:overflow-visible sm:border-r sm:border-b-0 sm:p-3">
            {tabs.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id)}
                  className={`flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold whitespace-nowrap transition ${
                    active
                      ? "bg-primary-soft text-primary"
                      : "text-muted hover:bg-surface-soft hover:text-ink"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
            {tab === "account" && !guest && (
              <AccountSection
                user={user}
                onUserUpdate={onUserUpdate}
                onLogout={onLogout}
              />
            )}
            {tab === "appearance" && (
              <AppearanceSection darkMode={darkMode} onThemeChange={onThemeChange} />
            )}
            {tab === "ai" && (
              <AiSection
                aiReady={aiReady}
                hasPersonalKey={hasPersonalKey}
                onPersonalKeyChange={onPersonalKeyChange}
              />
            )}
            {tab === "data" && (
              <DataSection
                agentCount={agentCount}
                guest={guest}
                onAccountDeleted={onAccountDeleted}
              />
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}

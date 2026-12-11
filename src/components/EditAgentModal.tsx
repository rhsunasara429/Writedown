"use client";

import { useState } from "react";
import type { Agent, Skill } from "@/lib/types";
import { SKILL_META } from "@/lib/types";
import Modal from "./Modal";
import { CheckIcon, LoaderIcon, TrashIcon } from "./Icons";

const EDIT_SKILLS: Skill[] = ["chat", "ppt", "report", "web"];
const EMOJI_CHOICES = ["🤖", "📚", "🧠", "📊", "📝", "🎯", "🔬", "🌍", "💡", "🎓"];

interface Props {
  agent: Agent;
  busy: boolean;
  error: string;
  onClose: () => void;
  onSave: (
    id: string,
    patch: {
      name: string;
      emoji: string;
      tagline: string;
      instructions: string;
      skills: Skill[];
    }
  ) => Promise<void>;
  onDelete: (agent: Agent) => void;
}

export default function EditAgentModal({
  agent,
  busy,
  error,
  onClose,
  onSave,
  onDelete,
}: Props) {
  const [name, setName] = useState(agent.name);
  const [emoji, setEmoji] = useState(agent.emoji || "🤖");
  const [tagline, setTagline] = useState(agent.tagline);
  const [instructions, setInstructions] = useState(agent.instructions);
  const [skills, setSkills] = useState<Skill[]>(agent.skills);

  function toggleSkill(skill: Skill) {
    setSkills((current) =>
      current.includes(skill)
        ? current.filter((item) => item !== skill)
        : [...current, skill]
    );
  }

  const valid =
    name.trim().length > 0 &&
    instructions.trim().length >= 20 &&
    skills.length > 0;

  return (
    <Modal open onClose={busy ? () => {} : onClose} className="max-w-2xl">
      {agent && (
        <>
          <div className="border-b border-line p-6 pr-14">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-surface-soft text-xl">
                {emoji || "🤖"}
              </span>
              <div>
                <h2 className="font-display text-xl font-bold tracking-[-0.03em] text-ink">
                  Edit agent
                </h2>
                <p className="mt-0.5 text-xs text-muted">
                  Change how {agent.name} looks, sounds, and works.
                </p>
              </div>
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-6">
            <div className="space-y-5">
              <div className="flex gap-3">
                <label className="block w-24 shrink-0">
                  <span className="mb-1.5 block text-xs font-semibold text-ink">
                    Emoji
                  </span>
                  <input
                    value={emoji}
                    onChange={(event) => setEmoji(event.target.value)}
                    maxLength={16}
                    className="w-full rounded-xl border border-line bg-paper px-2 py-2.5 text-center text-xl outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/10"
                  />
                </label>
                <label className="block min-w-0 flex-1">
                  <span className="mb-1.5 block text-xs font-semibold text-ink">
                    Name
                  </span>
                  <input
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    maxLength={60}
                    placeholder="Slide Smith"
                    className="w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 text-sm text-ink outline-none transition placeholder:text-muted/70 focus:border-primary focus:ring-4 focus:ring-primary/10"
                  />
                </label>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {EMOJI_CHOICES.map((choice) => (
                  <button
                    key={choice}
                    onClick={() => setEmoji(choice)}
                    className={`flex h-8 w-8 items-center justify-center rounded-lg border text-base transition ${
                      emoji === choice
                        ? "border-primary bg-primary-soft"
                        : "border-line bg-paper hover:bg-surface-soft"
                    }`}
                  >
                    {choice}
                  </button>
                ))}
              </div>

              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-ink">
                  Tagline
                </span>
                <input
                  value={tagline}
                  onChange={(event) => setTagline(event.target.value)}
                  maxLength={200}
                  placeholder="One line about what this agent does"
                  className="w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 text-sm text-ink outline-none transition placeholder:text-muted/70 focus:border-primary focus:ring-4 focus:ring-primary/10"
                />
              </label>

              <div>
                <span className="mb-1.5 block text-xs font-semibold text-ink">
                  Skills
                </span>
                <div className="grid gap-2 sm:grid-cols-2">
                  {EDIT_SKILLS.map((skill) => {
                    const selected = skills.includes(skill);
                    const meta = SKILL_META[skill];
                    return (
                      <button
                        key={skill}
                        onClick={() => toggleSkill(skill)}
                        className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition ${
                          selected
                            ? "border-primary bg-primary-soft"
                            : "border-line bg-paper hover:bg-surface-soft"
                        }`}
                      >
                        <span
                          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                            selected
                              ? "border-primary bg-primary text-white"
                              : "border-line bg-surface"
                          }`}
                        >
                          {selected && <CheckIcon className="h-3 w-3" />}
                        </span>
                        <span className="min-w-0">
                          <span className="block text-xs font-bold text-ink">
                            {meta.label}
                          </span>
                          <span className="mt-0.5 block text-[11px] leading-relaxed text-muted">
                            {meta.description}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
                {skills.length === 0 && (
                  <p className="mt-2 text-[11px] text-danger">
                    Pick at least one skill.
                  </p>
                )}
              </div>

              <label className="block">
                <span className="mb-1.5 flex items-center justify-between text-xs font-semibold text-ink">
                  <span>Instructions</span>
                  <span className="font-normal text-muted">
                    {instructions.trim().length} / 4000
                  </span>
                </span>
                <textarea
                  value={instructions}
                  onChange={(event) => setInstructions(event.target.value)}
                  rows={7}
                  maxLength={4000}
                  className="w-full resize-y rounded-xl border border-line bg-paper px-3.5 py-3 text-sm leading-relaxed text-ink outline-none transition placeholder:text-muted/70 focus:border-primary focus:ring-4 focus:ring-primary/10"
                />
                <span className="mt-1 block text-[11px] text-muted">
                  Brief the agent like a smart friend: its role, tone, rules, and
                  preferred output format.
                </span>
              </label>

              {error && (
                <p className="rounded-lg border border-danger/20 bg-danger/8 px-3 py-2 text-xs text-danger">
                  {error}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-line p-4 sm:px-6">
            <button
              onClick={() => onDelete(agent)}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-semibold text-danger transition hover:bg-danger/8 disabled:opacity-50"
            >
              <TrashIcon className="h-4 w-4" />
              Delete agent
            </button>
            <div className="flex items-center gap-2">
              <button
                onClick={onClose}
                disabled={busy}
                className="rounded-xl border border-line px-4 py-2.5 text-sm font-semibold text-ink transition hover:bg-surface-soft disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={() =>
                  void onSave(agent.id, {
                    name: name.trim(),
                    emoji: emoji.trim(),
                    tagline: tagline.trim(),
                    instructions: instructions.trim(),
                    skills,
                  })
                }
                disabled={busy || !valid}
                className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-strong disabled:cursor-not-allowed disabled:opacity-45"
              >
                {busy && <LoaderIcon className="h-4 w-4" />}
                {busy ? "Saving…" : "Save changes"}
              </button>
            </div>
          </div>
        </>
      )}
    </Modal>
  );
}

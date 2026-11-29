"use client";

import { useEffect, useState } from "react";

interface Props {
  open: boolean;
  initialKey: string;
  onClose: () => void;
  onSave: (key: string) => void;
}

export default function SettingsModal({ open, initialKey, onClose, onSave }: Props) {
  const [key, setKey] = useState(initialKey);

  useEffect(() => {
    if (open) setKey(initialKey);
  }, [open, initialKey]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-[#EAE8F5] bg-white p-6 shadow-xl dark:border-zinc-800 dark:bg-[#141422]">
        <h2 className="text-lg font-bold text-[#0F102B] dark:text-zinc-100">Gemini API key</h2>
        <p className="mt-1 text-sm text-[#5D6075] dark:text-zinc-400">
          Free from Google AI Studio. Stored only in your browser and sent with your requests.
        </p>
        <input
          type="password"
          value={key}
          onChange={(event) => setKey(event.target.value)}
          placeholder="Paste your key"
          className="mt-4 w-full rounded-xl border border-[#E2E0F0] bg-[#FAF9FF] px-4 py-2.5 text-sm text-[#0F102B] outline-none focus:border-[#6D3DF6] dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-violet-500"
        />
        <a
          href="https://aistudio.google.com/apikey"
          target="_blank"
          rel="noreferrer"
          className="mt-2 inline-block text-xs font-medium text-[#6D3DF6] hover:text-[#5A2BE0] dark:text-violet-400 dark:hover:text-violet-300"
        >
          Get a free key →
        </a>
        <div className="mt-5 flex justify-end gap-2">
          <button
            onClick={onClose}
            className="rounded-xl border border-[#E2E0F0] px-4 py-2 text-sm font-medium text-[#4E5166] hover:bg-[#F6F5FC] dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-900"
          >
            Close
          </button>
          <button
            onClick={() => onSave(key.trim())}
            className="rounded-xl bg-[#6D3DF6] px-4 py-2 text-sm font-semibold text-white hover:bg-[#5A2BE0]"
          >
            Save key
          </button>
        </div>
      </div>
    </div>
  );
}

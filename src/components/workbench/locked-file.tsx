"use client";

import { useState } from "react";
import { Lock, X } from "lucide-react";
import { Button } from "@/components/ui/button";

export function LockedFile({
  name,
  disabled = false,
  onUnlock,
  onDismiss,
}: {
  name: string;
  disabled?: boolean;
  onUnlock: (password: string) => Promise<boolean>;
  onDismiss: () => void;
}) {
  const [password, setPassword] = useState("");
  const [wrong, setWrong] = useState(false);
  const [trying, setTrying] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!password || trying || disabled) return;
    setTrying(true);
    const opened = await onUnlock(password);
    setTrying(false);
    if (!opened) {
      setWrong(true);
      setPassword("");
    }
  };

  return (
    <form
      onSubmit={submit}
      className="flex flex-wrap items-center gap-3 rounded-[6px] border border-line-strong bg-panel px-3 py-2.5"
    >
      <Lock className="size-4 shrink-0 text-ink-soft" strokeWidth={1.75} />
      <span className="min-w-0 flex-1 truncate text-[13px] text-ink">{name}</span>

      <input
        autoFocus
        type="password"
        value={password}
        onChange={(event) => {
          setPassword(event.target.value);
          setWrong(false);
        }}
        placeholder={wrong ? "Try again" : "Password"}
        className={`h-8 w-48 rounded-full border bg-panel px-3 text-[13px] text-ink outline-none placeholder:text-ink-faint ${
          wrong ? "border-breach placeholder:text-breach" : "border-line-strong focus:border-ink"
        }`}
      />

      <Button type="submit" size="sm" disabled={!password || trying || disabled}>
        Unlock
      </Button>
      <Button type="button" variant="quiet" size="sm" onClick={onDismiss}>
        <X className="size-3.5" strokeWidth={1.75} />
        <span className="sr-only">Skip {name}</span>
      </Button>
    </form>
  );
}

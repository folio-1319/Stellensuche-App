"use client";

import { useFormStatus } from "react-dom";

export function Knopf({ children, laeuft, className }: { children: React.ReactNode; laeuft?: string; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={className}>
      {pending ? (laeuft ?? "…") : children}
    </button>
  );
}

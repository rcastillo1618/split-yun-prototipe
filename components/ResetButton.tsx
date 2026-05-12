"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function ResetButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await fetch("/api/reset", { method: "POST" });
        router.refresh();
        setBusy(false);
      }}
      className="rounded-md border border-stone-300 bg-white px-3 py-1.5 text-xs text-stone-700 shadow-sm hover:bg-stone-50 disabled:opacity-60"
      title="Wipe in-memory state and reseed the demo data"
    >
      {busy ? "Reseeding…" : "↻ Reset demo data"}
    </button>
  );
}

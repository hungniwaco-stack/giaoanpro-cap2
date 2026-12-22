"use client";

import { useState } from "react";
import { useAppStore } from "@/store/useAppStore";

// Khách đã mua nhập lại mã trên máy mới mà không cần chờ hết lượt dùng thử.
export default function CodeEntry() {
  const isVip = useAppStore((s) => s.isVip);
  const activate = useAppStore((s) => s.activate);
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (isVip) return null;

  async function submit() {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/activate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Kích hoạt thất bại");
      activate(data.expiresAt);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Có lỗi xảy ra");
    } finally {
      setLoading(false);
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-1 block w-full text-center text-xs text-pine underline hover:text-pine-dark"
      >
        Đã mua gói? Nhập mã kích hoạt
      </button>
    );
  }

  return (
    <div className="mt-2">
      <div className="flex gap-2">
        <input
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="Nhập mã kích hoạt"
          className="flex-1 rounded-lg border border-ink/15 bg-white px-3 py-2 text-sm text-ink placeholder:text-ink-muted/50 outline-none focus:border-pine"
        />
        <button
          type="button"
          onClick={submit}
          disabled={loading || !code}
          className="rounded-lg bg-sand px-4 py-2 text-sm font-medium text-ink-muted transition hover:bg-ink/10 disabled:opacity-40"
        >
          {loading ? "..." : "Kích hoạt"}
        </button>
      </div>
      {error && <p className="mt-2 text-sm text-seal">{error}</p>}
    </div>
  );
}

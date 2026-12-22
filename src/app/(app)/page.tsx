"use client";

import { useState } from "react";
import { useAppStore } from "@/store/useAppStore";
import { useHistoryStore } from "@/store/useHistoryStore";
import { useProfileStore } from "@/store/useProfileStore";
import { generateLessonPlanDocx, docxToBlob } from "@/lib/docx-generator";
import { generateLessonPlanPptx, downloadPptx } from "@/lib/pptx-generator";
import { lessonPlanToMarkdown } from "@/lib/export-text";
import { toMauGuide } from "@/lib/mau-truong";
import type { LessonPlan } from "@/lib/types";
import ActivationModal from "@/components/ActivationModal";
import CodeEntry from "@/components/CodeEntry";
import ResultPanel from "@/components/ResultPanel";
import FeedbackPrompt from "@/components/FeedbackPrompt";
import EmptyResult from "@/components/EmptyResult";

const KHOI_LOP = ["6", "7", "8", "9"];
const MON_HOC = [
  "Ngữ văn", "Toán học", "Khoa học tự nhiên", "Lịch sử và Địa lí",
  "Giáo dục công dân", "Tin học", "Công nghệ", "Tiếng Anh",
];

export default function GiaoAnPage() {
  const { trialsLeft, isVip, useTrial } = useAppStore();
  const addEntry = useHistoryStore((s) => s.addEntry);
  const { name: teacherName, school, mau } = useProfileStore();
  const [khoiLop, setKhoiLop] = useState(KHOI_LOP[0]);
  const [monHoc, setMonHoc] = useState(MON_HOC[0]);
  const [tenBai, setTenBai] = useState("");
  const [trichDoanSgk, setTrichDoanSgk] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPaywall, setShowPaywall] = useState(false);
  const [lastPlan, setLastPlan] = useState<LessonPlan | null>(null);
  const [planKey, setPlanKey] = useState(0);

  async function handleGenerate() {
    if (!tenBai.trim()) {
      setError("Vui lòng nhập tên bài học");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          khoiLop: `Lớp ${khoiLop}`,
          monHoc,
          tenBai,
          trichDoanSgk: trichDoanSgk.trim() || undefined,
          mau: toMauGuide(mau),
        }),
      });

      if (res.status === 402) {
        setShowPaywall(true);
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Đã có lỗi xảy ra");

      const plan = data as LessonPlan;
      setLastPlan(plan);
      setPlanKey((k) => k + 1);
      addEntry("giao-an", plan.tenBai, plan);
      if (!isVip) useTrial("giao-an");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Đã có lỗi xảy ra");
    } finally {
      setLoading(false);
    }
  }

  async function downloadDocx(plan: LessonPlan) {
    const doc = generateLessonPlanDocx(plan, { name: teacherName, school });
    const blob = await docxToBlob(doc);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Giao-an-${plan.tenBai.replace(/[^\p{L}\p{N}]+/gu, "-")}.docx`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const left = trialsLeft("giao-an");

  return (
    <main className="px-6 py-8 sm:px-10 sm:py-10">
      <h1 className="font-display text-2xl font-bold text-ink sm:text-3xl">Soạn Giáo Án Chi Tiết</h1>
      <p className="mt-1 text-sm text-ink-muted">
        Chọn lớp, môn, tên bài — AI soạn giáo án đúng khung Công văn 5512, xuất Word & PPT ngay.
      </p>

      <div className="mt-8 grid gap-6 lg:grid-cols-[380px_1fr]">
        <div className="relative overflow-hidden rounded-2xl border border-ink/10 bg-paper-card shadow-sm">
          <div className="notebook-ruled absolute inset-0 opacity-40" />
          <div className="absolute inset-y-0 left-10 w-px bg-seal/50" />

          <div className="relative p-6 pl-16">
            <div>
              <label className="text-sm text-ink-muted">Khối lớp</label>
              <select
                value={khoiLop}
                onChange={(e) => setKhoiLop(e.target.value)}
                className="mt-1 w-full rounded-lg border border-ink/15 bg-white px-3 py-2 text-ink outline-none focus:border-pine"
              >
                {KHOI_LOP.map((k) => (
                  <option key={k} value={k}>Lớp {k}</option>
                ))}
              </select>
            </div>

            <div className="mt-4">
              <label className="text-sm text-ink-muted">Môn học</label>
              <select
                value={monHoc}
                onChange={(e) => setMonHoc(e.target.value)}
                className="mt-1 w-full rounded-lg border border-ink/15 bg-white px-3 py-2 text-ink outline-none focus:border-pine"
              >
                {MON_HOC.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>

            <div className="mt-4">
              <label className="text-sm text-ink-muted">Tên bài học</label>
              <input
                value={tenBai}
                onChange={(e) => setTenBai(e.target.value)}
                maxLength={200}
                placeholder="Ví dụ: Phương trình bậc nhất một ẩn"
                className="mt-1 w-full rounded-lg border border-ink/15 bg-white px-3 py-2 text-ink placeholder:text-ink-muted/50 outline-none focus:border-pine"
              />
            </div>

            <div className="mt-4">
              <label className="text-sm text-ink-muted">
                Trích đoạn SGK <span className="text-ink-muted/60">(tuỳ chọn)</span>
              </label>
              <textarea
                value={trichDoanSgk}
                onChange={(e) => setTrichDoanSgk(e.target.value)}
                maxLength={4000}
                rows={3}
                placeholder="Dán nội dung bài học từ SGK để AI bám sát hơn..."
                className="mt-1 w-full resize-none rounded-lg border border-ink/15 bg-white px-3 py-2 text-sm text-ink placeholder:text-ink-muted/50 outline-none focus:border-pine"
              />
            </div>

            <p className="mt-3 text-xs text-ink-muted" suppressHydrationWarning>
              {mau.taiLieu.length > 0
                ? `Đang áp dụng phụ lục của Sở (${mau.taiLieu.length} tài liệu) — chỉnh trong Cấu Hình Cá Nhân.`
                : "Chưa có phụ lục của Sở — đính kèm trong Cấu Hình Cá Nhân để giáo án sát yêu cầu địa phương."}
            </p>

            {error && <p className="mt-3 text-sm text-seal">{error}</p>}

            <button
              onClick={handleGenerate}
              disabled={loading}
              className="mt-6 w-full rounded-xl bg-pine py-3 font-semibold text-paper transition hover:bg-pine-dark disabled:opacity-50"
            >
              {loading ? "Đang soạn giáo án..." : "Soạn giáo án"}
            </button>

            <p className="mt-3 text-center text-xs text-ink-muted" suppressHydrationWarning>
              {isVip ? "Tài khoản VIP — dùng không giới hạn" : `Còn ${left} lượt dùng thử miễn phí`}
            </p>

            <CodeEntry />
          </div>
        </div>

        {lastPlan ? (
          <div>
            <ResultPanel
              title="Chi Tiết Giáo Án"
              markdown={lessonPlanToMarkdown(lastPlan)}
              onDownloadDocx={() => downloadDocx(lastPlan)}
              onDownloadPptx={() => downloadPptx(generateLessonPlanPptx(lastPlan), `Giao-an-${lastPlan.tenBai.replace(/[^\p{L}\p{N}]+/gu, "-")}`)}
            />
            <FeedbackPrompt key={planKey} context={`Lớp ${khoiLop} - ${monHoc}`} />
          </div>
        ) : (
          <EmptyResult text="Điền thông tin bên trái và bấm Soạn giáo án để xem kết quả tại đây." />
        )}
      </div>

      {showPaywall && <ActivationModal onClose={() => setShowPaywall(false)} />}
    </main>
  );
}

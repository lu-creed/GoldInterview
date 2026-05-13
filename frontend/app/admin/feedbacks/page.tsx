"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { api, AdminFeedback } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export default function FeedbacksAdminPage() {
  const [feedbacks, setFeedbacks] = useState<AdminFeedback[]>([]);
  const [filter, setFilter] = useState<number | null>(null);
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");

  useEffect(() => { loadFeedbacks(); }, [filter, page]);

  const loadFeedbacks = () =>
    api.admin.listFeedbacks({ max_rating: filter || undefined, page })
      .then(setFeedbacks).catch((e) => setError(e.message));

  const STAR_FILTERS = [null, 1, 2, 3];

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white border-b px-6 py-4 flex items-center gap-6">
        <Link href="/admin" className="font-bold text-gray-800">← 返回看板</Link>
        <span className="text-gray-400">反馈管理</span>
      </nav>
      <div className="max-w-4xl mx-auto px-4 py-8">
        <h1 className="text-2xl font-bold text-gray-800 mb-4">用户反馈</h1>

        {/* 筛选 */}
        <div className="flex gap-2 mb-6">
          {[
            { label: "全部", value: null },
            { label: "😤 差评 (≤2星)", value: 2 },
            { label: "😐 中评 (≤3星)", value: 3 },
          ].map((opt) => (
            <button
              key={String(opt.value)}
              onClick={() => { setFilter(opt.value); setPage(1); }}
              className={`px-3 py-1.5 text-sm rounded-lg transition-colors ${
                filter === opt.value ? "bg-yellow-400 text-white" : "bg-white border text-gray-600"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {error && <p className="text-red-500 mb-4 text-sm">{error}</p>}

        <div className="space-y-3">
          {feedbacks.map((f) => (
            <div key={f.id} className="bg-white rounded-xl border p-4">
              <div className="flex items-center gap-3 mb-2">
                <span className="text-xl">{"⭐".repeat(f.star_rating)}{"☆".repeat(5 - f.star_rating)}</span>
                <span className="text-xs text-gray-400">面试 #{f.interview_id}</span>
                <span className="text-xs text-gray-400">{new Date(f.created_at).toLocaleString()}</span>
              </div>
              {f.issues.length > 0 && (
                <div className="flex gap-1 flex-wrap mb-2">
                  {f.issues.map((issue) => (
                    <Badge key={issue} variant="outline" className="text-xs text-orange-600 border-orange-200">
                      {issue}
                    </Badge>
                  ))}
                </div>
              )}
              {f.text_comment && <p className="text-sm text-gray-600">{f.text_comment}</p>}
            </div>
          ))}
          {feedbacks.length === 0 && (
            <p className="text-center text-gray-400 py-12 text-sm">暂无反馈数据</p>
          )}
        </div>

        <div className="flex justify-between mt-4">
          <Button variant="outline" onClick={() => setPage(Math.max(1, page - 1))} disabled={page === 1}>上一页</Button>
          <span className="text-gray-400 text-sm py-2">第 {page} 页</span>
          <Button variant="outline" onClick={() => setPage(page + 1)} disabled={feedbacks.length < 20}>下一页</Button>
        </div>
      </div>
    </div>
  );
}

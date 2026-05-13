"use client";
import { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import { api, Report } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const ISSUE_OPTIONS = [
  { id: "question_inaccurate", label: "问题不够准确" },
  { id: "score_unfair", label: "评分不公平" },
  { id: "too_few_followups", label: "追问太少" },
  { id: "report_vague", label: "报告太笼统" },
];

const DIMENSION_LABELS: Record<string, string> = {
  fluency: "流利度",
  relevance: "内容相关性",
  structure: "结构逻辑",
  confidence: "自信度",
};

export default function ReportPage() {
  const params = useParams();
  const router = useRouter();
  const interviewId = Number(params.id);

  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(true);
  const [feedbackSubmitted, setFeedbackSubmitted] = useState(false);
  const [starRating, setStarRating] = useState(0);
  const [selectedIssues, setSelectedIssues] = useState<string[]>([]);
  const [textComment, setTextComment] = useState("");
  const [submittingFeedback, setSubmittingFeedback] = useState(false);
  const [feedbackError, setFeedbackError] = useState("");

  useEffect(() => {
    pollReport();
  }, []);

  const pollReport = async () => {
    setLoading(true);
    let attempts = 0;
    const maxAttempts = 60; // 最多等 60 秒

    const check = async () => {
      try {
        const r = await api.getReport(interviewId);
        if (r.status === "completed") {
          setReport(r);
          setLoading(false);
        } else if (r.status === "failed") {
          setLoading(false);
        } else if (attempts < maxAttempts) {
          attempts++;
          setTimeout(check, 2000);
        } else {
          setLoading(false);
        }
      } catch {
        if (attempts < maxAttempts) {
          attempts++;
          setTimeout(check, 2000);
        } else {
          setLoading(false);
        }
      }
    };
    check();
  };

  const toggleIssue = (id: string) => {
    setSelectedIssues((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const handleFeedbackSubmit = async () => {
    if (!starRating) {
      setFeedbackError("请先打分");
      return;
    }
    setSubmittingFeedback(true);
    try {
      await api.submitFeedback({
        interview_id: interviewId,
        star_rating: starRating,
        issues: selectedIssues,
        text_comment: textComment,
      });
      setFeedbackSubmitted(true);
    } catch (e: any) {
      setFeedbackError(e.message);
    } finally {
      setSubmittingFeedback(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50">
        <div className="text-center space-y-4">
          <div className="text-5xl animate-spin">⚙️</div>
          <p className="text-gray-600 font-medium">AI 正在生成你的面试报告...</p>
          <p className="text-gray-400 text-sm">通常需要 10-30 秒，请稍候</p>
        </div>
      </div>
    );
  }

  if (!report) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center space-y-4">
          <p className="text-gray-500">报告暂时无法加载</p>
          <Button onClick={() => router.push("/prepare")}>重新练习</Button>
        </div>
      </div>
    );
  }

  const avgScore = Object.values(report.dimension_scores).reduce((a, b) => a + b, 0) / 4;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* 导航 */}
      <nav className="bg-white border-b px-6 py-4 flex items-center justify-between">
        <span className="font-bold text-xl text-gray-800">🏆 GoldInterview</span>
        <Button onClick={() => router.push("/prepare")} variant="outline" size="sm">再次练习</Button>
      </nav>

      <div className="max-w-3xl mx-auto px-4 py-8 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">面试报告</h1>
          <p className="text-gray-400 text-sm">基于 AI 分析你本次面试表现</p>
        </div>

        {/* 综合评分 */}
        <Card className="bg-gradient-to-r from-yellow-50 to-orange-50 border-yellow-200">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-500 text-sm">综合评分</p>
                <p className="text-5xl font-bold text-yellow-500">{avgScore.toFixed(1)}</p>
                <p className="text-gray-400 text-xs">满分 10 分</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {Object.entries(report.dimension_scores).map(([key, val]) => (
                  <div key={key} className="text-center">
                    <p className="text-xs text-gray-400">{DIMENSION_LABELS[key] || key}</p>
                    <p className="font-bold text-gray-700">{Number(val).toFixed(1)}</p>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 亮点 */}
        {report.highlights.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base text-green-700">✨ 本次亮点</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2">
                {report.highlights.map((h, i) => (
                  <li key={i} className="flex gap-2 text-sm text-gray-700">
                    <span className="text-green-500 mt-0.5">•</span>
                    <span>{h}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}

        {/* 改进点 */}
        {report.improvements.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base text-orange-700">📈 改进方向</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-3">
                {report.improvements.map((imp, i) => (
                  <li key={i} className="flex gap-3 text-sm">
                    <Badge
                      variant="outline"
                      className={
                        imp.priority === "high"
                          ? "border-red-300 text-red-600 text-xs"
                          : imp.priority === "medium"
                          ? "border-yellow-300 text-yellow-600 text-xs"
                          : "border-gray-200 text-gray-500 text-xs"
                      }
                    >
                      {imp.priority === "high" ? "高优" : imp.priority === "medium" ? "中优" : "低优"}
                    </Badge>
                    <span className="text-gray-700">{imp.point}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}

        {/* 下次练习重点 */}
        {report.next_practice_focus && (
          <Card className="bg-blue-50 border-blue-200">
            <CardContent className="pt-4">
              <p className="text-sm text-blue-700">
                <span className="font-medium">下次练习重点：</span>
                {report.next_practice_focus}
              </p>
            </CardContent>
          </Card>
        )}

        {/* 逐题详情 */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">逐题点评</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {report.per_question_scores.map((q, i) => (
              <div key={i} className="border rounded-xl p-4 space-y-2">
                <div className="flex items-start justify-between">
                  <p className="text-sm font-medium text-gray-800 leading-relaxed flex-1 pr-4">{q.question}</p>
                  <div className="text-right flex-shrink-0">
                    <p className="text-2xl font-bold text-gray-700">{q.score}</p>
                    <p className="text-xs text-gray-400">/ 10</p>
                  </div>
                </div>
                {q.strengths?.length > 0 && (
                  <div className="flex gap-1 flex-wrap">
                    {q.strengths.map((s, j) => (
                      <span key={j} className="text-xs px-2 py-0.5 bg-green-50 text-green-700 rounded-full">{s}</span>
                    ))}
                  </div>
                )}
                {q.missing_points?.length > 0 && (
                  <ul className="space-y-1">
                    {q.missing_points.map((mp, j) => (
                      <li key={j} className="text-xs text-gray-500 flex gap-1">
                        <span className="text-orange-400">△</span>
                        {mp}
                      </li>
                    ))}
                  </ul>
                )}
                {q.suggested_outline && (
                  <p className="text-xs text-gray-400 italic border-t pt-2">{q.suggested_outline}</p>
                )}
              </div>
            ))}
          </CardContent>
        </Card>

        {/* 用户反馈 */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">本次面试体验反馈</CardTitle>
          </CardHeader>
          <CardContent>
            {feedbackSubmitted ? (
              <div className="text-center py-6 text-gray-500">
                <p className="text-2xl mb-2">🙏</p>
                <p>感谢你的反馈！这将帮助我们持续改进产品。</p>
              </div>
            ) : (
              <div className="space-y-4">
                {/* 星级评分 */}
                <div>
                  <p className="text-sm text-gray-600 mb-2">整体满意度</p>
                  <div className="flex gap-2">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        onClick={() => setStarRating(star)}
                        className={`text-3xl transition-transform hover:scale-110 ${
                          star <= starRating ? "opacity-100" : "opacity-30"
                        }`}
                      >
                        ⭐
                      </button>
                    ))}
                  </div>
                </div>

                {/* 问题勾选 */}
                <div>
                  <p className="text-sm text-gray-600 mb-2">具体问题（可多选）</p>
                  <div className="grid grid-cols-2 gap-2">
                    {ISSUE_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        onClick={() => toggleIssue(opt.id)}
                        className={`py-2 px-3 text-xs rounded-lg border transition-colors ${
                          selectedIssues.includes(opt.id)
                            ? "border-yellow-400 bg-yellow-50 text-yellow-700"
                            : "border-gray-200 text-gray-500 hover:border-gray-300"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 文字补充 */}
                <textarea
                  placeholder="还有什么想说的？（可选）"
                  value={textComment}
                  onChange={(e) => setTextComment(e.target.value)}
                  rows={3}
                  className="w-full text-sm border border-gray-200 rounded-lg p-3 resize-none focus:outline-none focus:border-yellow-400"
                />

                {feedbackError && <p className="text-red-500 text-sm">{feedbackError}</p>}

                <Button
                  onClick={handleFeedbackSubmit}
                  disabled={submittingFeedback}
                  className="w-full bg-yellow-400 hover:bg-yellow-500 text-white"
                >
                  {submittingFeedback ? "提交中..." : "提交反馈"}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

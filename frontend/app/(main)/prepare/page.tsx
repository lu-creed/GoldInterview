"use client";
import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const INTERVIEW_TYPES = [
  { id: "behavioral", label: "行为面试", desc: "STAR 方法，过去经历", icon: "💬" },
  { id: "technical", label: "技术面试", desc: "专业技能，问题解决", icon: "⚙️" },
  { id: "case", label: "Case 面试", desc: "案例分析，商业思维", icon: "📊" },
  { id: "comprehensive", label: "综合面试", desc: "多类型混合", icon: "🎯" },
];

export default function PreparePage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [uploadedResume, setUploadedResume] = useState<{ id: number; filename: string } | null>(null);
  const [jdContent, setJdContent] = useState("");
  const [interviewType, setInterviewType] = useState("behavioral");
  const [uploading, setUploading] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState("");

  const handleResumeUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      const resume = await api.uploadResume(file);
      setUploadedResume({ id: resume.id, filename: resume.filename });
    } catch (err: any) {
      if (err.message.includes("401") || err.message.includes("Unauthorized")) {
        router.push("/login");
      } else {
        setError("简历上传失败：" + err.message);
      }
    } finally {
      setUploading(false);
    }
  };

  const handleStart = async () => {
    if (!jdContent.trim()) {
      setError("请粘贴目标岗位的职位描述（JD）");
      return;
    }
    setStarting(true);
    setError("");
    try {
      const interview = await api.createInterview({
        resume_id: uploadedResume?.id,
        jd_content: jdContent,
        interview_type: interviewType,
      });
      router.push(`/interview/${interview.id}`);
    } catch (err: any) {
      if (err.message.includes("401") || err.message.includes("Unauthorized")) {
        router.push("/login");
      } else {
        setError("创建面试失败：" + err.message);
      }
    } finally {
      setStarting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* 导航 */}
      <nav className="bg-white border-b px-6 py-4 flex items-center justify-between">
        <span className="font-bold text-xl text-gray-800">🏆 GoldInterview</span>
        <a href="/login" className="text-sm text-gray-500 hover:text-gray-700">退出</a>
      </nav>

      <div className="max-w-2xl mx-auto px-4 py-8 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">准备面试</h1>
          <p className="text-gray-500 text-sm mt-1">上传简历 + 粘贴 JD，AI 将为你生成个性化面试问题</p>
        </div>

        {/* 简历上传 */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">① 上传简历（可选）</CardTitle>
          </CardHeader>
          <CardContent>
            {uploadedResume ? (
              <div className="flex items-center gap-3 p-3 bg-green-50 rounded-lg">
                <span className="text-green-500 text-xl">✓</span>
                <div>
                  <p className="font-medium text-sm text-gray-800">{uploadedResume.filename}</p>
                  <p className="text-xs text-gray-500">已上传</p>
                </div>
                <button
                  onClick={() => setUploadedResume(null)}
                  className="ml-auto text-xs text-gray-400 hover:text-red-500"
                >
                  移除
                </button>
              </div>
            ) : (
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-gray-200 rounded-lg p-8 text-center cursor-pointer hover:border-yellow-400 transition-colors"
              >
                <p className="text-gray-400 text-sm">
                  {uploading ? "上传中..." : "点击或拖拽上传简历（PDF / Word）"}
                </p>
              </div>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.doc,.docx"
              className="hidden"
              onChange={handleResumeUpload}
            />
            <p className="text-xs text-gray-400 mt-2">不上传也可以直接开始，AI 会根据 JD 生成通用问题</p>
          </CardContent>
        </Card>

        {/* JD 输入 */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">② 粘贴职位描述（JD）</CardTitle>
          </CardHeader>
          <CardContent>
            <Textarea
              placeholder="将目标岗位的职位描述粘贴到这里..."
              value={jdContent}
              onChange={(e) => setJdContent(e.target.value)}
              rows={6}
              className="resize-none"
            />
            <p className="text-xs text-gray-400 mt-2">{jdContent.length} 字</p>
          </CardContent>
        </Card>

        {/* 面试类型 */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">③ 选择面试类型</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-3">
              {INTERVIEW_TYPES.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setInterviewType(t.id)}
                  className={`p-4 rounded-xl text-left border-2 transition-all ${
                    interviewType === t.id
                      ? "border-yellow-400 bg-yellow-50"
                      : "border-gray-100 hover:border-gray-200"
                  }`}
                >
                  <div className="text-2xl mb-1">{t.icon}</div>
                  <div className="font-medium text-sm text-gray-800">{t.label}</div>
                  <div className="text-xs text-gray-400 mt-0.5">{t.desc}</div>
                </button>
              ))}
            </div>
          </CardContent>
        </Card>

        {error && <p className="text-red-500 text-sm text-center">{error}</p>}

        <Button
          onClick={handleStart}
          disabled={starting || !jdContent.trim()}
          className="w-full h-12 bg-yellow-400 hover:bg-yellow-500 text-white font-semibold text-base"
        >
          {starting ? "准备中..." : "开始面试 →"}
        </Button>
      </div>
    </div>
  );
}

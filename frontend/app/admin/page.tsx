"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { api, DashboardData } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function AdminPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.admin.getDashboard().then(setData).catch((e) => setError(e.message));
  }, []);

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white border-b px-6 py-4 flex items-center gap-6">
        <span className="font-bold text-xl text-gray-800">🏆 GoldInterview 管理后台</span>
        <Link href="/admin/llm" className="text-sm text-gray-600 hover:text-gray-900">LLM 配置</Link>
        <Link href="/admin/users" className="text-sm text-gray-600 hover:text-gray-900">用户管理</Link>
        <Link href="/admin/feedbacks" className="text-sm text-gray-600 hover:text-gray-900">反馈管理</Link>
      </nav>

      <div className="max-w-4xl mx-auto px-4 py-8">
        <h1 className="text-2xl font-bold text-gray-800 mb-6">数据看板</h1>

        {error && <p className="text-red-500 mb-4">{error}</p>}

        {data && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: "总用户数", value: data.total_users, icon: "👤" },
              { label: "总面试次数", value: data.total_interviews, icon: "🎤" },
              { label: "总反馈数", value: data.total_feedbacks, icon: "💬" },
              { label: "平均评分", value: `${data.average_rating} ⭐`, icon: "📊" },
            ].map((item) => (
              <Card key={item.label}>
                <CardContent className="pt-6 text-center">
                  <p className="text-3xl mb-2">{item.icon}</p>
                  <p className="text-2xl font-bold text-gray-800">{item.value}</p>
                  <p className="text-sm text-gray-500 mt-1">{item.label}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

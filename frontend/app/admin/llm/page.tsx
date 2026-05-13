"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { api, LLMProvider, LLMProviderPayload } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const EMPTY_FORM: LLMProviderPayload = {
  name: "", provider: "deepseek", model_id: "deepseek-chat",
  api_key: "", base_url: "https://api.deepseek.com", scene: "question", priority: 1,
};

export default function LLMAdminPage() {
  const [providers, setProviders] = useState<LLMProvider[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<LLMProviderPayload>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => { loadProviders(); }, []);

  const loadProviders = () =>
    api.admin.listLLMProviders().then(setProviders).catch((e) => setError(e.message));

  const handleCreate = async () => {
    setSaving(true);
    try {
      await api.admin.createLLMProvider(form);
      setShowForm(false);
      setForm(EMPTY_FORM);
      loadProviders();
    } catch (e: any) { setError(e.message); }
    finally { setSaving(false); }
  };

  const handleToggle = async (p: LLMProvider) => {
    await api.admin.updateLLMProvider(p.id, { is_active: !p.is_active });
    loadProviders();
  };

  const handleDelete = async (id: number) => {
    if (!confirm("确定删除这个供应商？")) return;
    await api.admin.deleteLLMProvider(id);
    loadProviders();
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white border-b px-6 py-4 flex items-center gap-6">
        <Link href="/admin" className="font-bold text-gray-800">← 返回看板</Link>
        <span className="text-gray-400">LLM 供应商配置</span>
      </nav>
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold text-gray-800">LLM 供应商</h1>
          <Button onClick={() => setShowForm(true)} className="bg-yellow-400 hover:bg-yellow-500 text-white">
            + 新增供应商
          </Button>
        </div>

        {error && <p className="text-red-500 mb-4 text-sm">{error}</p>}

        {showForm && (
          <Card className="mb-6">
            <CardHeader><CardTitle className="text-base">新增供应商</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-2 gap-3">
              {[
                ["名称", "name", "text", "DeepSeek-V4"],
                ["Provider", "provider", "text", "deepseek"],
                ["Model ID", "model_id", "text", "deepseek-chat"],
                ["API Key", "api_key", "password", "sk-..."],
                ["Base URL", "base_url", "text", "https://api.deepseek.com"],
                ["Priority", "priority", "number", "1"],
              ].map(([label, key, type, placeholder]) => (
                <div key={key}>
                  <label className="text-xs text-gray-500 mb-1 block">{label}</label>
                  <Input
                    type={type as string}
                    placeholder={placeholder as string}
                    value={(form as any)[key]}
                    onChange={(e) => setForm({ ...form, [key]: type === "number" ? Number(e.target.value) : e.target.value })}
                  />
                </div>
              ))}
              <div>
                <label className="text-xs text-gray-500 mb-1 block">Scene</label>
                <select
                  value={form.scene}
                  onChange={(e) => setForm({ ...form, scene: e.target.value })}
                  className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm"
                >
                  <option value="question">question（面试提问）</option>
                  <option value="evaluation">evaluation（实时评估）</option>
                  <option value="report">report（报告生成）</option>
                </select>
              </div>
              <div className="col-span-2 flex gap-2 mt-2">
                <Button onClick={handleCreate} disabled={saving} className="bg-yellow-400 hover:bg-yellow-500 text-white">
                  {saving ? "保存中..." : "保存"}
                </Button>
                <Button variant="outline" onClick={() => setShowForm(false)}>取消</Button>
              </div>
            </CardContent>
          </Card>
        )}

        <div className="space-y-3">
          {providers.map((p) => (
            <div key={p.id} className="bg-white rounded-xl border p-4 flex items-center gap-4">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-medium text-gray-800">{p.name}</span>
                  <Badge variant="outline" className="text-xs">{p.scene}</Badge>
                  <Badge variant="outline" className={`text-xs ${p.is_active ? "border-green-300 text-green-600" : "border-gray-300 text-gray-400"}`}>
                    {p.is_active ? "启用" : "禁用"}
                  </Badge>
                </div>
                <p className="text-xs text-gray-400">{p.model_id} · 优先级 {p.priority}</p>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => handleToggle(p)}>
                  {p.is_active ? "禁用" : "启用"}
                </Button>
                <Button variant="outline" size="sm" className="text-red-500 hover:text-red-600" onClick={() => handleDelete(p.id)}>
                  删除
                </Button>
              </div>
            </div>
          ))}
          {providers.length === 0 && (
            <p className="text-center text-gray-400 py-12 text-sm">还没有配置任何 LLM 供应商</p>
          )}
        </div>
      </div>
    </div>
  );
}

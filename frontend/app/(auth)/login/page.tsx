"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { useAuthStore } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuthStore();
  const [tab, setTab] = useState<"mock" | "phone">("mock");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleMockLogin = async () => {
    setLoading(true);
    try {
      const data = await api.wechatLogin("mock_code");
      login(data.access_token, data.refresh_token);
      router.push("/prepare");
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSendCode = async () => {
    if (!phone || phone.length !== 11) {
      setError("请输入正确的手机号");
      return;
    }
    try {
      await api.sendSms(phone);
      setCodeSent(true);
      setError("");
    } catch (e: any) {
      setError(e.message);
    }
  };

  const handlePhoneLogin = async () => {
    setLoading(true);
    try {
      const data = await api.phoneLogin(phone, code);
      login(data.access_token, data.refresh_token);
      router.push("/prepare");
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-yellow-50 to-orange-50">
      <Card className="w-full max-w-md shadow-lg">
        <CardHeader className="text-center">
          <div className="text-4xl mb-2">🏆</div>
          <CardTitle className="text-2xl font-bold text-gray-800">GoldInterview</CardTitle>
          <p className="text-gray-500 text-sm">AI 英文面试模拟练习</p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <button
              onClick={() => setTab("mock")}
              className={`flex-1 py-2 text-sm rounded-lg transition-colors ${
                tab === "mock" ? "bg-yellow-400 text-white font-medium" : "bg-gray-100 text-gray-600"
              }`}
            >
              开发者登录
            </button>
            <button
              onClick={() => setTab("phone")}
              className={`flex-1 py-2 text-sm rounded-lg transition-colors ${
                tab === "phone" ? "bg-yellow-400 text-white font-medium" : "bg-gray-100 text-gray-600"
              }`}
            >
              手机号登录
            </button>
          </div>

          {tab === "mock" && (
            <div className="space-y-3">
              <p className="text-xs text-gray-400 bg-gray-50 p-3 rounded-lg">
                开发模式：点击按钮直接以测试账号登录，无需真实微信或手机号。
              </p>
              <Button onClick={handleMockLogin} disabled={loading} className="w-full bg-yellow-400 hover:bg-yellow-500 text-white">
                {loading ? "登录中..." : "一键开发者登录"}
              </Button>
            </div>
          )}

          {tab === "phone" && (
            <div className="space-y-3">
              <Input
                placeholder="手机号"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                maxLength={11}
              />
              <div className="flex gap-2">
                <Input
                  placeholder="验证码（Mock: 123456）"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  maxLength={6}
                />
                <Button variant="outline" onClick={handleSendCode} disabled={codeSent} className="whitespace-nowrap">
                  {codeSent ? "已发送" : "获取验证码"}
                </Button>
              </div>
              <Button onClick={handlePhoneLogin} disabled={loading} className="w-full bg-yellow-400 hover:bg-yellow-500 text-white">
                {loading ? "登录中..." : "登录"}
              </Button>
            </div>
          )}

          {error && <p className="text-red-500 text-sm text-center">{error}</p>}
        </CardContent>
      </Card>
    </div>
  );
}

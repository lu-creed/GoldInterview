"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { api, AdminUser } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export default function UsersAdminPage() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");

  useEffect(() => { loadUsers(); }, [page]);

  const loadUsers = () =>
    api.admin.listUsers(page).then(setUsers).catch((e) => setError(e.message));

  const handleBan = async (id: number, banned: boolean) => {
    if (banned) await api.admin.unbanUser(id);
    else await api.admin.banUser(id);
    loadUsers();
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white border-b px-6 py-4 flex items-center gap-6">
        <Link href="/admin" className="font-bold text-gray-800">← 返回看板</Link>
        <span className="text-gray-400">用户管理</span>
      </nav>
      <div className="max-w-4xl mx-auto px-4 py-8">
        <h1 className="text-2xl font-bold text-gray-800 mb-6">用户列表</h1>
        {error && <p className="text-red-500 mb-4 text-sm">{error}</p>}
        <div className="bg-white rounded-xl border overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-gray-500">
              <tr>
                <th className="text-left px-4 py-3">ID</th>
                <th className="text-left px-4 py-3">昵称</th>
                <th className="text-left px-4 py-3">手机</th>
                <th className="text-left px-4 py-3">余额</th>
                <th className="text-left px-4 py-3">状态</th>
                <th className="text-left px-4 py-3">注册时间</th>
                <th className="text-left px-4 py-3">操作</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-t">
                  <td className="px-4 py-3 text-gray-400">{u.id}</td>
                  <td className="px-4 py-3 font-medium">{u.nickname}</td>
                  <td className="px-4 py-3 text-gray-500">{u.phone || "-"}</td>
                  <td className="px-4 py-3">{u.interview_credits} 次</td>
                  <td className="px-4 py-3">
                    <Badge variant="outline" className={u.is_banned ? "border-red-300 text-red-600" : "border-green-300 text-green-600"}>
                      {u.is_banned ? "已封禁" : "正常"}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-gray-400 text-xs">{new Date(u.created_at).toLocaleDateString()}</td>
                  <td className="px-4 py-3">
                    {!u.is_admin && (
                      <Button variant="outline" size="sm" onClick={() => handleBan(u.id, u.is_banned)}
                        className={u.is_banned ? "text-green-600" : "text-red-500"}>
                        {u.is_banned ? "解禁" : "封禁"}
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex justify-between mt-4">
          <Button variant="outline" onClick={() => setPage(Math.max(1, page - 1))} disabled={page === 1}>上一页</Button>
          <span className="text-gray-400 text-sm py-2">第 {page} 页</span>
          <Button variant="outline" onClick={() => setPage(page + 1)} disabled={users.length < 20}>下一页</Button>
        </div>
      </div>
    </div>
  );
}

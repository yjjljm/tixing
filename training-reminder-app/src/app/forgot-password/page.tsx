'use client'

import { useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import toast from 'react-hot-toast'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email) {
      toast.error('请输入邮箱')
      return
    }
    setLoading(true)
    const supabase = createClient()
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/login`,
    })
    if (error) {
      toast.error('发送失败，请稍后重试')
    } else {
      setSent(true)
      toast.success('重置密码邮件已发送')
    }
    setLoading(false)
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="text-5xl mb-4">📧</div>
          <h1 className="text-2xl font-bold text-gray-800">找回密码</h1>
          <p className="text-gray-500 mt-2">输入注册邮箱，我们将发送重置链接</p>
        </div>

        <div className="card">
          {sent ? (
            <div className="text-center py-6">
              <div className="text-4xl mb-4">✅</div>
              <p className="text-gray-700 mb-4">重置密码邮件已发送至</p>
              <p className="font-medium text-[var(--primary)] mb-6">{email}</p>
              <p className="text-sm text-gray-500">请检查邮箱（包括垃圾邮件箱）</p>
              <Link href="/login" className="btn-primary inline-block mt-6 no-underline">
                返回登录
              </Link>
            </div>
          ) : (
            <form onSubmit={handleReset} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">注册邮箱</label>
                <input
                  type="email"
                  className="input-field"
                  placeholder="请输入注册邮箱"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                />
              </div>
              <button type="submit" className="btn-primary w-full" disabled={loading}>
                {loading ? '发送中...' : '发送重置邮件'}
              </button>
              <p className="text-center text-sm text-gray-500">
                <Link href="/login" className="text-[var(--primary)] hover:underline">
                  返回登录
                </Link>
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}

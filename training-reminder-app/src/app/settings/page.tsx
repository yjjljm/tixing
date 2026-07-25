'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { useAppStore } from '@/lib/store'
import { Save, Palette, Bell, Mail, MessageCircle } from 'lucide-react'
import toast from 'react-hot-toast'
import type { ReminderSettings, ThemeColor } from '@/lib/types'

export default function SettingsPage() {
  const router = useRouter()
  const { theme, setTheme } = useAppStore()
  const [settings, setSettings] = useState<ReminderSettings>({
    morning_time: '08:00',
    evening_time: '20:00',
    morning_enabled: true,
    evening_enabled: true,
    evening_only_unfinished: true,
    browser_notification: true,
    dingtalk_webhook: '',
    dingtalk_enabled: false,
    email_notification: false,
  })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    loadSettings()
    requestNotificationPermission()
  }, [])

  const loadSettings = async () => {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { router.push('/login'); return }

    const { data } = await supabase
      .from('reminder_settings')
      .select('*')
      .eq('user_id', user.id)
      .single()

    if (data) {
      setSettings({
        morning_time: data.morning_time || '08:00',
        evening_time: data.evening_time || '20:00',
        morning_enabled: data.morning_enabled ?? true,
        evening_enabled: data.evening_enabled ?? true,
        evening_only_unfinished: data.evening_only_unfinished ?? true,
        browser_notification: data.browser_notification ?? true,
        dingtalk_webhook: data.dingtalk_webhook || '',
        dingtalk_enabled: data.dingtalk_enabled ?? false,
        email_notification: data.email_notification ?? false,
      })
    }
    setLoading(false)
  }

  const requestNotificationPermission = async () => {
    if ('Notification' in window && Notification.permission === 'default') {
      await Notification.requestPermission()
    }
  }

  const saveSettings = async () => {
    setSaving(true)
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const { error } = await supabase
      .from('reminder_settings')
      .upsert({
        user_id: user.id,
        ...settings,
        updated_at: new Date().toISOString(),
      }, { onConflict: 'user_id' })

    if (error) {
      toast.error('保存失败')
    } else {
      toast.success('设置已保存')
    }
    setSaving(false)
  }

  const themes: { key: ThemeColor; label: string; colors: string[] }[] = [
    { key: 'blue', label: '清新蓝', colors: ['#5B9BD5', '#B4D4F0', '#EBF4FB'] },
    { key: 'green', label: '薄荷绿', colors: ['#6BBF8A', '#B5DFC5', '#EDF7F0'] },
    { key: 'pink', label: '蜜桃粉', colors: ['#E8919A', '#F5C6CB', '#FDF0F2'] },
  ]

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <div className="animate-spin rounded-full h-8 w-8 border-2 border-gray-300 border-t-[var(--primary)]" />
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-800">个人设置</h2>
        <p className="text-gray-500 text-sm mt-1">自定义主题、提醒方式等</p>
      </div>

      {/* Theme */}
      <div className="card mb-6">
        <div className="flex items-center gap-2 mb-4">
          <Palette size={20} className="text-[var(--primary)]" />
          <h3 className="font-semibold text-gray-700">主题配色</h3>
        </div>
        <div className="grid grid-cols-3 gap-3">
          {themes.map(t => (
            <button
              key={t.key}
              onClick={() => setTheme(t.key)}
              className={`p-4 rounded-xl border-2 transition-all text-center ${
                theme === t.key
                  ? 'border-[var(--primary)] bg-[var(--primary-bg)]'
                  : 'border-gray-200 hover:border-gray-300'
              }`}
            >
              <div className="flex gap-1 justify-center mb-2">
                {t.colors.map((c, i) => (
                  <div key={i} className="w-6 h-6 rounded-full" style={{ backgroundColor: c }} />
                ))}
              </div>
              <span className="text-sm font-medium text-gray-700">{t.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Reminder Settings */}
      <div className="card mb-6">
        <div className="flex items-center gap-2 mb-4">
          <Bell size={20} className="text-[var(--primary)]" />
          <h3 className="font-semibold text-gray-700">提醒设置</h3>
        </div>

        <div className="space-y-4">
          {/* Morning Reminder */}
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium text-gray-700">早上全量提醒</p>
              <p className="text-sm text-gray-500">提醒当日所有待办事项</p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="time"
                className="text-sm border border-gray-200 rounded-lg px-2 py-1.5"
                value={settings.morning_time}
                onChange={e => setSettings(prev => ({ ...prev, morning_time: e.target.value }))}
              />
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  className="sr-only peer"
                  checked={settings.morning_enabled}
                  onChange={e => setSettings(prev => ({ ...prev, morning_enabled: e.target.checked }))}
                />
                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[var(--primary)]" />
              </label>
            </div>
          </div>

          {/* Evening Reminder */}
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium text-gray-700">晚上提醒</p>
              <p className="text-sm text-gray-500">仅提醒未完成事项</p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="time"
                className="text-sm border border-gray-200 rounded-lg px-2 py-1.5"
                value={settings.evening_time}
                onChange={e => setSettings(prev => ({ ...prev, evening_time: e.target.value }))}
              />
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  className="sr-only peer"
                  checked={settings.evening_enabled}
                  onChange={e => setSettings(prev => ({ ...prev, evening_enabled: e.target.checked }))}
                />
                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[var(--primary)]" />
              </label>
            </div>
          </div>

          {/* Browser Notification */}
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium text-gray-700">浏览器通知</p>
              <p className="text-sm text-gray-500">通过浏览器推送提醒</p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                className="sr-only peer"
                checked={settings.browser_notification}
                onChange={e => setSettings(prev => ({ ...prev, browser_notification: e.target.checked }))}
              />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[var(--primary)]" />
            </label>
          </div>
        </div>
      </div>

      {/* DingTalk */}
      <div className="card mb-6">
        <div className="flex items-center gap-2 mb-4">
          <MessageCircle size={20} className="text-[var(--primary)]" />
          <h3 className="font-semibold text-gray-700">钉钉机器人</h3>
        </div>
        <div className="space-y-4">
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm text-gray-500">开启后提醒消息将发送到钉钉群</p>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                className="sr-only peer"
                checked={settings.dingtalk_enabled}
                onChange={e => setSettings(prev => ({ ...prev, dingtalk_enabled: e.target.checked }))}
              />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[var(--primary)]" />
            </label>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-600 mb-1">Webhook 地址</label>
            <input
              type="text"
              className="input-field text-sm"
              placeholder="https://oapi.dingtalk.com/robot/send?access_token=xxx"
              value={settings.dingtalk_webhook}
              onChange={e => setSettings(prev => ({ ...prev, dingtalk_webhook: e.target.value }))}
            />
            <p className="text-xs text-gray-400 mt-1">在钉钉群设置中添加自定义机器人，复制 Webhook 地址</p>
          </div>
        </div>
      </div>

      {/* Save */}
      <button onClick={saveSettings} disabled={saving} className="btn-primary flex items-center gap-2 mb-8">
        <Save size={18} />
        {saving ? '保存中...' : '保存设置'}
      </button>
    </div>
  )
}

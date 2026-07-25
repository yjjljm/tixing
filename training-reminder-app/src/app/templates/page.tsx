'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Trash2, FileText } from 'lucide-react'
import toast from 'react-hot-toast'
import type { Template } from '@/lib/types'

export default function TemplatesPage() {
  const router = useRouter()
  const [templates, setTemplates] = useState<Template[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadTemplates()
  }, [])

  const loadTemplates = async () => {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { router.push('/login'); return }
    const { data } = await supabase.from('templates').select('*').eq('user_id', user.id).order('created_at', { ascending: false })
    if (data) setTemplates(data)
    setLoading(false)
  }

  const deleteTemplate = async (id: string) => {
    if (!confirm('确定删除此模板？')) return
    const supabase = createClient()
    await supabase.from('templates').delete().eq('id', id)
    setTemplates(prev => prev.filter(t => t.id !== id))
    toast.success('模板已删除')
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <div className="animate-spin rounded-full h-8 w-8 border-2 border-gray-300 border-t-[var(--primary)]" />
      </div>
    )
  }

  return (
    <div>
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-800">模板管理</h2>
        <p className="text-gray-500 text-sm mt-1">保存的培训模板，新建培训时可一键导入</p>
      </div>

      {templates.length === 0 ? (
        <div className="card text-center py-16">
          <div className="text-6xl mb-4">📑</div>
          <h3 className="text-xl font-semibold text-gray-700 mb-2">暂无模板</h3>
          <p className="text-gray-500">在培训项目详情页点击"保存模板"即可创建</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {templates.map(template => (
            <div key={template.id} className="card">
              <div className="flex items-start justify-between mb-3">
                <FileText size={24} className="text-[var(--primary)]" />
                <button
                  onClick={() => template.id && deleteTemplate(template.id)}
                  className="p-1.5 rounded-lg hover:bg-red-50 text-gray-400 hover:text-red-500 transition"
                >
                  <Trash2 size={16} />
                </button>
              </div>
              <h3 className="font-semibold text-gray-800 mb-2">{template.name}</h3>
              <div className="text-sm text-gray-500">
                <p>📅 {template.training_days}天培训</p>
                <p>📝 {template.template_data.phases.reduce((sum, p) => sum + p.nodes.length, 0)}个节点</p>
                <p className="text-xs text-gray-400 mt-1">
                  创建于 {template.created_at ? new Date(template.created_at).toLocaleDateString('zh-CN') : '-'}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

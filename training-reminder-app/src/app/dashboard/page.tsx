'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Plus, Calendar, Trash2, FileText, Copy } from 'lucide-react'
import toast from 'react-hot-toast'
import { formatDate } from '@/lib/utils'
import type { TrainingProject } from '@/lib/types'

export default function DashboardPage() {
  const router = useRouter()
  const [projects, setProjects] = useState<TrainingProject[]>([])
  const [loading, setLoading] = useState(true)
  const [userEmail, setUserEmail] = useState('')

  useEffect(() => {
    loadProjects()
  }, [])

  const loadProjects = async () => {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { router.push('/login'); return }
    setUserEmail(user.email || '')

    const { data, error } = await supabase
      .from('training_projects')
      .select('*')
      .eq('user_id', user.id)
      .eq('is_template', false)
      .order('created_at', { ascending: false })

    if (!error && data) setProjects(data)
    setLoading(false)
  }

  const deleteProject = async (id: string) => {
    if (!confirm('确定删除此培训项目？所有相关数据将被清空。')) return
    const supabase = createClient()
    const { error } = await supabase.from('training_projects').delete().eq('id', id)
    if (error) {
      toast.error('删除失败')
    } else {
      toast.success('已删除')
      setProjects(projects.filter(p => p.id !== id))
    }
  }

  const saveAsTemplate = async (project: TrainingProject) => {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    // 获取完整的项目数据作为模板
    const { data: phases } = await supabase
      .from('training_phases').select('*, daily_nodes: daily_nodes(*, tasks:tasks(*))')
      .eq('project_id', project.id).order('sort_order')

    const templateData = {
      project_name: project.name,
      training_days: project.training_days,
      phases: phases?.map(p => ({
        phase_type: p.phase_type,
        nodes: (p.daily_nodes || []).map((n: Record<string, unknown>) => ({
          label: n.label,
          day_offset: n.day_offset,
          tasks: ((n.tasks as Record<string, unknown>[]) || []).map((t: Record<string, unknown>) => ({
            content: t.content,
            reminder_time: t.reminder_time,
          })),
        })),
      })),
    }

    const { error } = await supabase.from('templates').insert({
      user_id: user.id,
      name: project.name + ' 模板',
      training_days: project.training_days,
      template_data: templateData,
    })

    if (error) {
      toast.error('保存模板失败')
    } else {
      toast.success('已保存为模板！')
    }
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
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl md:text-3xl font-bold text-gray-800">我的培训</h2>
          <p className="text-gray-500 text-sm mt-1">{userEmail}</p>
        </div>
        <button
          onClick={() => router.push('/projects/new')}
          className="btn-primary flex items-center gap-2"
        >
          <Plus size={20} />
          <span className="hidden sm:inline">新建培训</span>
        </button>
      </div>

      {/* Project List */}
      {projects.length === 0 ? (
        <div className="card text-center py-16">
          <div className="text-6xl mb-4">📋</div>
          <h3 className="text-xl font-semibold text-gray-700 mb-2">还没有培训项目</h3>
          <p className="text-gray-500 mb-6">创建你的第一个培训提醒项目吧</p>
          <button
            onClick={() => router.push('/projects/new')}
            className="btn-primary"
          >
            <Plus size={20} className="inline mr-2" />
            新建培训
          </button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((project) => (
            <div
              key={project.id}
              className="card cursor-pointer hover:shadow-lg transition-all group"
              onClick={() => router.push(`/projects/${project.id}`)}
            >
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Calendar size={18} className="text-[var(--primary)]" />
                  <span className="text-xs text-gray-400">
                    {project.start_date && formatDate(project.start_date, 'MM/dd')}
                  </span>
                </div>
                <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={(e) => { e.stopPropagation(); saveAsTemplate(project) }}
                    className="p-1.5 rounded-lg hover:bg-[var(--primary-bg)] text-gray-400 hover:text-[var(--primary)] transition-all"
                    title="保存为模板"
                  >
                    <Copy size={16} />
                  </button>
                  <button
                    onClick={(e) => { e.stopPropagation(); project.id && deleteProject(project.id) }}
                    className="p-1.5 rounded-lg hover:bg-red-50 text-gray-400 hover:text-red-500 transition-all"
                    title="删除"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
              <h3 className="font-semibold text-gray-800 mb-2">{project.name}</h3>
              <div className="flex items-center gap-4 text-sm text-gray-500">
                <span>📅 {project.training_days}天培训</span>
                <span>📝 {project.start_date ? formatDate(project.start_date, 'yyyy/MM/dd') : '未设置'}</span>
              </div>
              {project.notes && (
                <p className="text-sm text-gray-400 mt-2 truncate">{project.notes}</p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

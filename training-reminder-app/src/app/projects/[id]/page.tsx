'use client'

import { useEffect, useState, useCallback } from 'react'
import { useRouter, useParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { ArrowLeft, Plus, Trash2, Save, Check, Calendar, Download } from 'lucide-react'
import toast from 'react-hot-toast'
import { generateICSContent, formatDate } from '@/lib/utils'
import type { Task, TrainingProject, PhaseType, DailyNode, TrainingPhase } from '@/lib/types'

interface NodeView {
  node: DailyNode
  phaseType: PhaseType
  tasks: Task[]
}

export default function EditProjectPage() {
  const router = useRouter()
  const params = useParams()
  const projectId = params.id as string

  const [project, setProject] = useState<TrainingProject | null>(null)
  const [nodes, setNodes] = useState<NodeView[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [batchText, setBatchText] = useState<Record<string, string>>({})
  const [showBatchInput, setShowBatchInput] = useState<Record<string, boolean>>({})
  const [morningReminder, setMorningReminder] = useState('09:00')

  const loadProject = useCallback(async () => {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { router.push('/login'); return }

    const { data: proj } = await supabase
      .from('training_projects')
      .select('*')
      .eq('id', projectId)
      .single()

    if (!proj) { toast.error('项目不存在'); router.push('/dashboard'); return }
    setProject(proj)

    const { data: phases } = await supabase
      .from('training_phases')
      .select('*, daily_nodes: daily_nodes(*, tasks:tasks(*))')
      .eq('project_id', projectId)
      .order('sort_order')

    if (phases) {
      const nodeViews: NodeView[] = []
      for (const phase of phases) {
        const dailyNodes = (phase.daily_nodes || []).sort((a: DailyNode, b: DailyNode) => a.sort_order - b.sort_order)
        for (const node of dailyNodes) {
          nodeViews.push({
            node,
            phaseType: phase.phase_type as PhaseType,
            tasks: (node.tasks || []).sort((a: Task, b: Task) => a.sort_order - b.sort_order),
          })
        }
      }
      setNodes(nodeViews)
    }
    setLoading(false)
  }, [projectId, router])

  useEffect(() => { loadProject() }, [loadProject])

  // 切换任务完成状态
  const toggleTask = async (taskId: string, completed: boolean) => {
    const supabase = createClient()
    const { error } = await supabase
      .from('tasks')
      .update({ completed: !completed, completed_at: !completed ? new Date().toISOString() : null })
      .eq('id', taskId)
    if (!error) {
      setNodes(prev => prev.map(n => ({
        ...n,
        tasks: n.tasks.map(t => t.id === taskId ? { ...t, completed: !completed, completed_at: !completed ? new Date().toISOString() : null } : t),
      })))
    }
  }

  // 添加任务
  const addTask = async (nodeId: string) => {
    const supabase = createClient()
    const { data, error } = await supabase
      .from('tasks')
      .insert({ node_id: nodeId, content: '', reminder_time: morningReminder, sort_order: nodes.find(n => n.node.id === nodeId)?.tasks.length || 0 })
      .select().single()
    if (!error && data) {
      setNodes(prev => prev.map(n => n.node.id === nodeId ? { ...n, tasks: [...n.tasks, data] } : n))
    }
  }

  // 更新任务
  const updateTaskContent = async (taskId: string, content: string) => {
    const supabase = createClient()
    await supabase.from('tasks').update({ content }).eq('id', taskId)
  }

  // 删除任务
  const deleteTask = async (taskId: string) => {
    const supabase = createClient()
    await supabase.from('tasks').delete().eq('id', taskId)
    setNodes(prev => prev.map(n => ({ ...n, tasks: n.tasks.filter(t => t.id !== taskId) })))
  }

  // 批量添加任务
  const batchAddTasks = async (nodeId: string) => {
    const text = batchText[nodeId] || ''
    if (!text.trim()) return
    const lines = text.split('\n').filter(l => l.trim())
    if (lines.length === 0) return

    const supabase = createClient()
    const nodeView = nodes.find(n => n.node.id === nodeId)
    const sortStart = nodeView?.tasks.length || 0
    const newTasks = lines.map((content, i) => ({
      node_id: nodeId,
      content: content.trim(),
      reminder_time: morningReminder,
      sort_order: sortStart + i,
    }))
    const { data } = await supabase.from('tasks').insert(newTasks).select()
    if (data) {
      setNodes(prev => prev.map(n => n.node.id === nodeId ? { ...n, tasks: [...n.tasks, ...data] } : n))
      toast.success(`已添加 ${lines.length} 条任务`)
    }
    setBatchText(prev => ({ ...prev, [nodeId]: '' }))
    setShowBatchInput(prev => ({ ...prev, [nodeId]: false }))
  }

  // 更新项目基本信息
  const updateProject = async (field: string, value: string | number) => {
    if (!project) return
    const supabase = createClient()
    await supabase.from('training_projects').update({ [field]: value }).eq('id', project.id)
    setProject(prev => prev ? { ...prev, [field]: value } : null)
  }

  // 导出ICS
  const exportICS = () => {
    if (!project) return
    const fullProject = {
      project,
      phases: [
        { phase: { phase_type: 'before' as PhaseType, sort_order: 0 }, nodes: nodes.filter(n => n.phaseType === 'before') },
        { phase: { phase_type: 'during' as PhaseType, sort_order: 1 }, nodes: nodes.filter(n => n.phaseType === 'during') },
        { phase: { phase_type: 'after' as PhaseType, sort_order: 2 }, nodes: nodes.filter(n => n.phaseType === 'after') },
      ].filter(p => p.nodes.length > 0),
    }
    const icsContent = generateICSContent(fullProject as import('@/lib/types').FullProject)
    const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${project.name}_培训日程.ics`
    a.click()
    URL.revokeObjectURL(url)
    toast.success('ICS 文件已下载，可导入系统日历')
  }

  // 保存为模板
  const saveAsTemplate = async () => {
    if (!project) return
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const templateData = {
      project_name: project.name,
      training_days: project.training_days,
      phases: ['before', 'during', 'after'].map(pt => ({
        phase_type: pt,
        nodes: nodes.filter(n => n.phaseType === pt).map(n => ({
          label: n.node.label,
          day_offset: n.node.day_offset,
          tasks: n.tasks.map(t => ({ content: t.content, reminder_time: t.reminder_time })),
        })),
      })).filter(p => p.nodes.length > 0),
    }

    const { error } = await supabase.from('templates').insert({
      user_id: user.id,
      name: project.name + ' 模板',
      training_days: project.training_days,
      template_data: templateData,
    })
    if (error) toast.error('保存模板失败')
    else toast.success('已保存为模板！')
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <div className="animate-spin rounded-full h-8 w-8 border-2 border-gray-300 border-t-[var(--primary)]" />
      </div>
    )
  }

  if (!project) return null

  const beforeNodes = nodes.filter(n => n.phaseType === 'before')
  const duringNodes = nodes.filter(n => n.phaseType === 'during')
  const afterNodes = nodes.filter(n => n.phaseType === 'after')

  return (
    <div className="max-w-3xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-4 mb-6">
        <button onClick={() => router.back()} className="p-2 rounded-xl hover:bg-gray-100 transition">
          <ArrowLeft size={24} />
        </button>
        <div className="flex-1">
          <h2 className="text-2xl font-bold text-gray-800">{project.name}</h2>
          <p className="text-sm text-gray-500">
            <Calendar size={14} className="inline mr-1" />
            {project.start_date ? formatDate(project.start_date, 'yyyy/MM/dd') : '未设置'} · {project.training_days}天培训
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={exportICS} className="btn-secondary text-sm py-2 px-3 flex items-center gap-1">
            <Download size={16} /> 导出ICS
          </button>
          <button onClick={saveAsTemplate} className="btn-secondary text-sm py-2 px-3">
            保存模板
          </button>
        </div>
      </div>

      {/* Basic Info Edit */}
      <div className="card mb-6">
        <h3 className="font-semibold text-gray-700 mb-4">📋 基本信息</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="block text-sm font-medium text-gray-600 mb-1">培训名称</label>
            <input className="input-field" value={project.name} onChange={e => updateProject('name', e.target.value)} />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-600 mb-1">开始日期</label>
            <input type="date" className="input-field" value={project.start_date} onChange={e => updateProject('start_date', e.target.value)} />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-600 mb-1">培训天数</label>
            <input type="number" min={1} max={30} className="input-field" value={project.training_days} onChange={e => updateProject('training_days', parseInt(e.target.value) || 1)} />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-sm font-medium text-gray-600 mb-1">备注</label>
            <textarea className="input-field" rows={2} value={project.notes || ''} onChange={e => updateProject('notes', e.target.value)} />
          </div>
        </div>
      </div>

      {/* Tasks by Phase */}
      {(['before', 'during', 'after'] as PhaseType[]).map(pt => {
        const phaseNodes = nodes.filter(n => n.phaseType === pt)
        if (phaseNodes.length === 0) return null
        const titles: Record<PhaseType, string> = { before: '📌 培训前', during: '🎯 培训中', after: '✅ 培训后' }
        const colors: Record<PhaseType, string> = { before: 'border-l-4 border-orange-400', during: 'border-l-4 border-blue-400', after: 'border-l-4 border-green-400' }

        return (
          <div key={pt} className={`card mb-6 ${colors[pt]}`}>
            <h3 className="font-bold text-gray-700 mb-4">{titles[pt]}</h3>
            <div className="space-y-4">
              {phaseNodes.map(nv => (
                <div key={nv.node.id} className="bg-gray-50 rounded-xl p-4">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <span className="font-semibold text-gray-700">{nv.node.label}</span>
                      {nv.node.node_date && (
                        <span className="text-xs bg-[var(--primary-bg)] text-[var(--primary)] px-2 py-0.5 rounded-full">
                          {formatDate(nv.node.node_date, 'MM/dd')}
                        </span>
                      )}
                    </div>
                    <input
                      type="time"
                      className="text-xs border border-gray-200 rounded-lg px-2 py-1 w-28"
                      value={nv.tasks[0]?.reminder_time || '09:00'}
                      onChange={async (e) => {
                        const supabase = createClient()
                        await supabase.from('tasks').update({ reminder_time: e.target.value }).eq('node_id', nv.node.id)
                        setNodes(prev => prev.map(n => n.node.id === nv.node.id ? { ...n, tasks: n.tasks.map(t => ({ ...t, reminder_time: e.target.value })) } : n))
                      }}
                    />
                  </div>

                  {nv.tasks.map(task => (
                    <div key={task.id} className="flex items-center gap-3 mb-2 animate-fade-in-up">
                      <input
                        type="checkbox"
                        className="checkbox-custom flex-shrink-0"
                        checked={task.completed}
                        onChange={() => task.id && toggleTask(task.id, task.completed)}
                      />
                      <input
                        className={`flex-1 text-sm border border-gray-200 rounded-lg px-3 py-2 focus:border-[var(--primary)] focus:outline-none ${task.completed ? 'line-through text-gray-400 bg-gray-100' : ''}`}
                        value={task.content}
                        onChange={e => task.id && updateTaskContent(task.id, e.target.value)}
                        placeholder="输入待办事项..."
                      />
                      <button onClick={() => task.id && deleteTask(task.id)} className="p-1.5 rounded-lg hover:bg-red-50 text-gray-400 hover:text-red-500 transition">
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}

                  <div className="flex items-center gap-2 mt-2">
                    <button onClick={() => nv.node.id && addTask(nv.node.id)} className="text-sm text-[var(--primary)] hover:underline flex items-center gap-1">
                      <Plus size={14} /> 添加任务
                    </button>
                    <button
                      onClick={() => setShowBatchInput(prev => ({ ...prev, [nv.node.id!]: !prev[nv.node.id!] }))}
                      className="text-sm text-[var(--primary)] hover:underline"
                    >
                      批量添加
                    </button>
                  </div>

                  {showBatchInput[nv.node.id!] && (
                    <div className="mt-3 animate-fade-in-up">
                      <textarea
                        className="input-field text-sm"
                        rows={4}
                        placeholder="每行一个待办事项"
                        value={batchText[nv.node.id!] || ''}
                        onChange={e => setBatchText(prev => ({ ...prev, [nv.node.id!]: e.target.value }))}
                      />
                      <button onClick={() => nv.node.id && batchAddTasks(nv.node.id)} className="btn-primary text-sm mt-2 py-1.5 px-4">
                        确认批量添加
                      </button>
                    </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )
        })}
      </div>
    )
  }
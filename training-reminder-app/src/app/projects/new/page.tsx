'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { ArrowLeft, Plus, Trash2, Save, Upload } from 'lucide-react'
import toast from 'react-hot-toast'
import { calculateNodeDate, generateNodeLabel } from '@/lib/utils'
import type { PhaseType, Template } from '@/lib/types'

interface NodeData {
  tempId: string
  phaseType: PhaseType
  label: string
  dayOffset: number
  nodeDate: string
  tasks: { tempId: string; content: string; reminderTime: string }[]
}

export default function NewProjectPage() {
  const router = useRouter()
  const [name, setName] = useState('')
  const [startDate, setStartDate] = useState('')
  const [trainingDays, setTrainingDays] = useState(3)
  const [notes, setNotes] = useState('')
  const [morningReminder, setMorningReminder] = useState('09:00')
  const [saving, setSaving] = useState(false)
  const [showTemplateModal, setShowTemplateModal] = useState(false)
  const [templates, setTemplates] = useState<Template[]>([])
  const [nodes, setNodes] = useState<NodeData[]>([])
  const [batchText, setBatchText] = useState<Record<string, string>>({})
  const [showBatchInput, setShowBatchInput] = useState<Record<string, boolean>>({})

  // 初始化默认节点
  const initDefaultNodes = (days: number, start: string) => {
    const newNodes: NodeData[] = []
    // 培训前：-7, -4, -1
    const beforeOffsets = [-7, -4, -1]
    beforeOffsets.forEach((offset) => {
      newNodes.push({
        tempId: `before_${offset}`,
        phaseType: 'before',
        label: `培训前${Math.abs(offset)}天`,
        dayOffset: offset,
        nodeDate: start ? calculateNodeDate(start, days, 'before', offset) : '',
        tasks: [],
      })
    })
    // 培训中：每天
    for (let i = 0; i < days; i++) {
      newNodes.push({
        tempId: `during_${i}`,
        phaseType: 'during',
        label: `培训第${i + 1}天`,
        dayOffset: i,
        nodeDate: start ? calculateNodeDate(start, days, 'during', i) : '',
        tasks: [],
      })
    }
    // 培训后：+1, +3
    const afterOffsets = [days, days + 2]
    afterOffsets.forEach((offset) => {
      newNodes.push({
        tempId: `after_${offset}`,
        phaseType: 'after',
        label: `培训后${offset - days + 1}天`,
        dayOffset: offset,
        nodeDate: start ? calculateNodeDate(start, days, 'after', offset) : '',
        tasks: [],
      })
    })
    setNodes(newNodes)
  }

  // 更新日期
  const updateDates = (newStart: string, newDays: number) => {
    setNodes(prev => prev.map(node => ({
      ...node,
      label: generateNodeLabel(node.phaseType, node.dayOffset, newDays),
      nodeDate: newStart ? calculateNodeDate(newStart, newDays, node.phaseType, node.dayOffset) : '',
    })))
  }

  // 添加自定义节点
  const addCustomNode = (phaseType: PhaseType, dayOffset: number) => {
    const newNode: NodeData = {
      tempId: `custom_${Date.now()}`,
      phaseType,
      label: generateNodeLabel(phaseType, dayOffset, trainingDays),
      dayOffset,
      nodeDate: startDate ? calculateNodeDate(startDate, trainingDays, phaseType, dayOffset) : '',
      tasks: [],
    }
    setNodes(prev => {
      const phaseNodes = prev.filter(n => n.phaseType === phaseType)
      const insertIdx = prev.findIndex(n => n.phaseType === phaseType)
      const newArr = [...prev]
      // 按dayOffset排序插入
      let insertPos = prev.length
      for (let i = 0; i < prev.length; i++) {
        if (prev[i].phaseType === phaseType && prev[i].dayOffset > dayOffset) {
          insertPos = i
          break
        }
      }
      newArr.splice(insertPos, 0, newNode)
      return newArr
    })
  }

  // 删除节点
  const removeNode = (tempId: string) => {
    setNodes(prev => prev.filter(n => n.tempId !== tempId))
  }

  // 添加单个任务
  const addTask = (nodeTempId: string) => {
    setNodes(prev => prev.map(node => {
      if (node.tempId === nodeTempId) {
        return {
          ...node,
          tasks: [...node.tasks, { tempId: `task_${Date.now()}`, content: '', reminderTime: morningReminder }],
        }
      }
      return node
    }))
  }

  // 更新任务内容
  const updateTask = (nodeTempId: string, taskTempId: string, content: string) => {
    setNodes(prev => prev.map(node => {
      if (node.tempId === nodeTempId) {
        return {
          ...node,
          tasks: node.tasks.map(t => t.tempId === taskTempId ? { ...t, content } : t),
        }
      }
      return node
    }))
  }

  // 删除任务
  const removeTask = (nodeTempId: string, taskTempId: string) => {
    setNodes(prev => prev.map(node => {
      if (node.tempId === nodeTempId) {
        return { ...node, tasks: node.tasks.filter(t => t.tempId !== taskTempId) }
      }
      return node
    }))
  }

  // 批量添加任务
  const batchAddTasks = (nodeTempId: string) => {
    const text = batchText[nodeTempId] || ''
    if (!text.trim()) return
    const lines = text.split('\n').filter(l => l.trim())
    if (lines.length === 0) return
    setNodes(prev => prev.map(node => {
      if (node.tempId === nodeTempId) {
        return {
          ...node,
          tasks: [
            ...node.tasks,
            ...lines.map(content => ({
              tempId: `task_${Date.now()}_${Math.random()}`,
              content: content.trim(),
              reminderTime: morningReminder,
            })),
          ],
        }
      }
      return node
    }))
    setBatchText(prev => ({ ...prev, [nodeTempId]: '' }))
    setShowBatchInput(prev => ({ ...prev, [nodeTempId]: false }))
    toast.success(`已添加 ${lines.length} 条任务`)
  }

  // 更新节点提醒时间
  const updateNodeReminder = (nodeTempId: string, time: string) => {
    setNodes(prev => prev.map(node => {
      if (node.tempId === nodeTempId) {
        return {
          ...node,
          tasks: node.tasks.map(t => ({ ...t, reminderTime: time })),
        }
      }
      return node
    }))
  }

  // 保存
  const handleSave = async () => {
    if (!name.trim()) { toast.error('请输入培训名称'); return }
    if (!startDate) { toast.error('请选择培训开始日期'); return }
    if (trainingDays < 1) { toast.error('培训天数至少1天'); return }

    setSaving(true)
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { router.push('/login'); return }

    // 创建项目
    const { data: project, error: projectError } = await supabase
      .from('training_projects')
      .insert({
        user_id: user.id,
        name: name.trim(),
        start_date: startDate,
        training_days: trainingDays,
        notes,
      })
      .select().single()

    if (projectError || !project) {
      toast.error('创建项目失败')
      setSaving(false)
      return
    }

    // 创建阶段和节点
    const phaseTypes: PhaseType[] = ['before', 'during', 'after']
    for (const pt of phaseTypes) {
      const phaseNodes = nodes.filter(n => n.phaseType === pt)
      if (phaseNodes.length === 0) continue

      const { data: phase } = await supabase
        .from('training_phases')
        .insert({
          project_id: project.id,
          phase_type: pt,
          sort_order: phaseTypes.indexOf(pt),
        })
        .select().single()

      if (!phase) continue

      for (let i = 0; i < phaseNodes.length; i++) {
        const node = phaseNodes[i]
        const { data: dailyNode } = await supabase
          .from('daily_nodes')
          .insert({
            phase_id: phase.id,
            label: node.label,
            day_offset: node.dayOffset,
            node_date: node.nodeDate || null,
            sort_order: i,
          })
          .select().single()

        if (dailyNode && node.tasks.length > 0) {
          await supabase.from('tasks').insert(
            node.tasks.map((t, j) => ({
              node_id: dailyNode.id,
              content: t.content,
              reminder_time: t.reminderTime,
              sort_order: j,
            }))
          )
        }
      }
    }

    toast.success('培训项目创建成功！')
    router.push('/dashboard')
  }

  // 加载模板
  const loadTemplates = async () => {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const { data } = await supabase.from('templates').select('*').eq('user_id', user.id).order('created_at', { ascending: false })
    if (data) setTemplates(data)
    setShowTemplateModal(true)
  }

  // 从模板导入
  const importFromTemplate = (template: Template) => {
    setName(template.template_data.project_name)
    setTrainingDays(template.template_data.training_days)
    const newNodes: NodeData[] = []
    for (const phase of template.template_data.phases) {
      for (const node of phase.nodes) {
        newNodes.push({
          tempId: `${phase.phase_type}_${node.day_offset}_${Date.now()}`,
          phaseType: phase.phase_type,
          label: generateNodeLabel(phase.phase_type, node.day_offset, template.template_data.training_days),
          dayOffset: node.day_offset,
          nodeDate: startDate ? calculateNodeDate(startDate, template.template_data.training_days, phase.phase_type, node.day_offset) : '',
          tasks: node.tasks.map(t => ({
            tempId: `task_${Date.now()}_${Math.random()}`,
            content: t.content,
            reminderTime: t.reminder_time,
          })),
        })
      }
    }
    setNodes(newNodes)
    setShowTemplateModal(false)
    toast.success('模板导入成功！请调整日期后保存')
  }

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
        <div>
          <h2 className="text-2xl font-bold text-gray-800">新建培训</h2>
          <p className="text-sm text-gray-500">设置培训基本信息与各阶段待办</p>
        </div>
      </div>

      {/* Basic Info */}
      <div className="card mb-6">
        <h3 className="font-semibold text-gray-700 mb-4">📋 基本信息</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="block text-sm font-medium text-gray-600 mb-1">培训名称 *</label>
            <input className="input-field" placeholder="例如：2025年新员工岗前培训" value={name} onChange={e => setName(e.target.value)} />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-600 mb-1">开始日期 *</label>
            <input type="date" className="input-field" value={startDate} onChange={e => { setStartDate(e.target.value); updateDates(e.target.value, trainingDays) }} />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-600 mb-1">培训天数</label>
            <input type="number" min={1} max={30} className="input-field" value={trainingDays} onChange={e => { const d = parseInt(e.target.value) || 1; setTrainingDays(d); updateDates(startDate, d) }} />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-sm font-medium text-gray-600 mb-1">默认提醒时间</label>
            <input type="time" className="input-field w-40" value={morningReminder} onChange={e => setMorningReminder(e.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-sm font-medium text-gray-600 mb-1">备注</label>
            <textarea className="input-field" rows={2} placeholder="可选备注信息" value={notes} onChange={e => setNotes(e.target.value)} />
          </div>
        </div>
        <div className="mt-4 flex gap- curtain">
          <button onClick={() => { if (!startDate) { toast.error('请先选择开始日期'); return } initDefaultNodes(trainingDays, startDate); toast.success('已初始化默认节点') }} className="btn-secondary text-sm">
            初始化默认节点
          </button>
          <button onClick={loadTemplates} className="btn-secondary text-sm flex items-center gap-1">
            <Upload size={16} /> 从模板导入
          </button>
        </div>
      </div>

      {/* Phases */}
      {nodes.length > 0 && (
        <>
          {/* 培训前 */}
          <PhaseSection
            title="📌 培训前"
            color="border-l-4 border-orange-400"
            nodes={beforeNodes}
            allNodes={nodes}
            setNodes={setNodes}
            addTask={addTask}
            updateTask={updateTask}
            removeTask={removeTask}
            batchAddTasks={batchAddTasks}
            batchText={batchText}
            setBatchText={setBatchText}
            showBatchInput={showBatchInput}
            setShowBatchInput={setShowBatchInput}
            removeNode={removeNode}
            updateNodeReminder={updateNodeReminder}
            phaseType="before"
            addCustomNode={addCustomNode}
          />

          {/* 培训中 */}
          <PhaseSection
            title="🎯 培训中"
            color="border-l-4 border-blue-400"
            nodes={duringNodes}
            allNodes={nodes}
            setNodes={setNodes}
            addTask={addTask}
            updateTask={updateTask}
            removeTask={removeTask}
            batchAddTasks={batchAddTasks}
            batchText={batchText}
            setBatchText={setBatchText}
            showBatchInput={showBatchInput}
            setShowBatchInput={setShowBatchInput}
            removeNode={removeNode}
            updateNodeReminder={updateNodeReminder}
            phaseType="during"
            addCustomNode={addCustomNode}
          />

          {/* 培训后 */}
          <PhaseSection
            title="✅ 培训后"
            color="border-l-4 border-green-400"
            nodes={afterNodes}
            allNodes={nodes}
            setNodes={setNodes}
            addTask={addTask}
            updateTask={updateTask}
            removeTask={removeTask}
            batchAddTasks={batchAddTasks}
            batchText={batchText}
            setBatchText={setBatchText}
            showBatchInput={showBatchInput}
            setShowBatchInput={setShowBatchInput}
            removeNode={removeNode}
            updateNodeReminder={updateNodeReminder}
            phaseType="after"
            addCustomNode={addCustomNode}
          />
        </>
      )}

      {/* Save Button */}
      <div className="flex gap-3 mt-6 mb-8">
        <button onClick={handleSave} disabled={saving} className="btn-primary flex items-center gap-2 text-base px-8 py-3">
          <Save size={20} />
          {saving ? '保存中...' : '保存培训项目'}
        </button>
        <button onClick={() => router.back()} className="btn-secondary text-base px-8 py-3">
          取消
        </button>
      </div>

      {/* Template Modal */}
      {showTemplateModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setShowTemplateModal(false)}>
          <div className="bg-white rounded-2xl p-6 max-w-md w-full max-h-[70vh] overflow-auto" onClick={e => e.stopPropagation()}>
            <h3 className="text-lg font-bold mb-4">选择模板导入</h3>
            {templates.length === 0 ? (
              <p className="text-gray-500 text-center py-8">暂无保存的模板</p>
            ) : (
              <div className="space-y-2">
                {templates.map(t => (
                  <button
                    key={t.id}
                    onClick={() => importFromTemplate(t)}
                    className="w-full text-left p-一枝 rounded-xl border border-gray-200 hover:border-[var(--primary)] hover:bg-[var(--primary-bg)] transition-all"
                  >
                    <div className="font-medium text-gray-800">{t.name}</div>
                    <div className="text-sm text-gray-500">{t.training_days}天培训 · {t.template_data.phases.reduce((sum, p) => sum + p.nodes.length, 0)}个节点</div>
                  </button>
                ))}
              </div>
            )}
            <button onClick={() => setShowTemplateModal(false)} className="btn-secondary w-full mt-4">关闭</button>
          </div>
        </div>
      )}
    </div>
  )
}

// 阶段区块组件
function PhaseSection({
  title, color, nodes: phaseNodes, allNodes, setNodes, addTask, updateTask, removeTask,
  batchAddTasks, batchText, setBatchText, showBatchInput, setShowBatchInput,
  removeNode, updateNodeReminder, phaseType, addCustomNode,
}: {
  title: string; color: string; nodes: NodeData[]; allNodes: NodeData[]
  setNodes: React.Dispatch<React.SetStateAction<NodeData[]>>
  addTask: (id: string) => void; updateTask: (nid: string, tid: string, content: string) => void
  removeTask: (nid: string, tid: string) => void
  batchAddTasks: (nid: string) => void
  batchText: Record<string, string>; setBatchText: React.Dispatch<React.SetStateAction<Record<string, string>>>
  showBatchInput: Record<string, boolean>; setShowBatchInput: React.Dispatch<React.SetStateAction<Record<string, boolean>>>
  removeNode: (id: string) => void; updateNodeReminder: (nid: string, time: string) => void
  phaseType: PhaseType; addCustomNode: (pt: PhaseType, offset: number) => void
}) {
  const [showAddNode, setShowAddNode] = useState(false)
  const [customOffset, setCustomOffset] = useState('')

  if (phaseNodes.length === 0) return null

  return (
    <div className={`card mb-6 ${color}`}>
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-bold text-gray-700">{title}</h3>
        <button onClick={() => setShowAddNode(!showAddNode)} className="text-sm text-[var(--primary)] hover:underline">
          + 添加日期节点
        </button>
      </div>

      {showAddNode && (
        <div className="mb-4 p-3 bg-gray-50 rounded-xl flex items-center gap-2">
          <span className="text-sm text-gray-600">偏移天数：</span>
          <input type="number" className="input-field w-24 text-sm" placeholder="如 -10" value={customOffset} onChange={e => setCustomOffset(e.target.value)} />
          <button onClick={() => { const offset = parseInt(customOffset); if (!isNaN(offset)) { addCustomNode(phaseType, offset); setCustomOffset(''); setShowAddNode(false) }}} className="btn-primary text-sm py-1.5 px-3">添加</button>
        </div>
      )}

      <div className="space-y-4">
        {phaseNodes.map(node => (
          <div key={node.tempId} className="bg-gray-50 rounded-xl p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-3">
                <span className="font-semibold text-gray-700">{node.label}</span>
                {node.nodeDate && (
                  <span className="text-xs bg-[var(--primary-bg)] text-[var(--primary)] px-2 py-0.5 rounded-full">
                    {node.nodeDate}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="time"
                  className="text-xs border border-gray-200 rounded-lg px-2 py-1 w-28"
                  value={node.tasks[0]?.reminderTime || '09:00'}
                  onChange={e => updateNodeReminder(node.tempId, e.target.value)}
                />
                <button onClick={() => removeNode(node.tempId)} className="p-1 rounded-lg hover:bg-red-50 text-gray-400 hover:text-red-500 transition">
                  <Trash2 size={16} />
                </button>
              </div>
            </div>

            {/* Tasks */}
            {node.tasks.map(task => (
              <div key={task.tempId} className="flex items-center gap-2 mb-2 animate-fade-in-up">
                <input
                  className="flex-1 text-sm border border-gray-200 rounded-lg px-3 py-2 focus:border-[var(--primary)] focus:outline-none"
                  placeholder="输入待办事项..."
                  value={task.content}
                  onChange={e => updateTask(node.tempId, task.tempId, e.target.value)}
                />
                <button onClick={() => removeTask(node.tempId, task.tempId)} className="p-1.5 rounded-lg hover:bg-red-50 text-gray-400 hover:text-red-500 transition">
                  <Trash2 size={16} />
                </button>
              </div>
            ))}

            {/* Add Task & Batch */}
            <div className="flex items-center gap-2 mt-2">
              <button onClick={() => addTask(node.tempId)} className="text-sm text-[var(--primary)] hover:underline flex items-center gap-1">
                <Plus size={14} /> 添加任务
              </button>
              <button
                onClick={() => setShowBatchInput(prev => ({ ...prev, [node.tempId]: !prev[node.tempId] }))}
                className="text-sm text-[var(--primary)] hover:underline"
              >
                批量添加
              </button>
            </div>

            {showBatchInput[node.tempId] && (
              <div className="mt-3 animate-fade-in-up">
                <textarea
                  className="input-field text-sm"
                  rows={4}
                  placeholder="每行一个待办事项，例如：&#10;准备培训材料&#10;预定会议室&#10;发送通知邮件"
                  value={batchText[node.tempId] || ''}
                  onChange={e => setBatchText(prev => ({ ...prev, [node.tempId]: e.target.value }))}
                />
                <button
                  onClick={() => batchAddTasks(node.tempId)}
                  className="btn-primary text-sm mt-2 py-1.5 px-4"
                >
                  确认批量添加
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

import { format, addDays, differenceInDays, parseISO } from 'date-fns'
import { zhCN } from 'date-fns/locale'
import type { TrainingProject, DailyNode, FullProject } from './types'

export function formatDate(date: string | Date, fmt: string = 'yyyy-MM-dd'): string {
  const d = typeof date === 'string' ? parseISO(date) : date
  return format(d, fmt, { locale: zhCN })
}

export function getDateAfter(startDate: string, days: number): string {
  return formatDate(addDays(parseISO(startDate), days))
}

export function calculateNodeDate(
  projectStart: string,
  trainingDays: number,
  phaseType: 'before' | 'during' | 'after',
  dayOffset: number
): string {
  switch (phaseType) {
    case 'before':
      return getDateAfter(projectStart, dayOffset)
    case 'during':
      return getDateAfter(projectStart, dayOffset)
    case 'after':
      return getDateAfter(projectStart, trainingDays + dayOffset)
    default:
      return projectStart
  }
}

export function generatePhaseLabel(phaseType: 'before' | 'during' | 'after'): string {
  switch (phaseType) {
    case 'before': return '培训前'
    case 'during': return '培训中'
    case 'after': return '培训后'
  }
}

export function generateNodeLabel(
  phaseType: 'before' | 'during' | 'after',
  dayOffset: number,
  trainingDays: number
): string {
  switch (phaseType) {
    case 'before':
      return `培训前${Math.abs(dayOffset)}天`
    case 'during':
      return `培训第${dayOffset + 1}天`
    case 'after':
      return `培训后${dayOffset - trainingDays + 1}天`
  }
}

export function generateDefaultNodes(
  startDate: string,
  trainingDays: number
): { phaseType: 'before' | 'during' | 'after'; label: string; dayOffset: number; nodeDate: string }[] {
  const nodes: { phaseType: 'before' | 'during' | 'after'; label: string; dayOffset: number; nodeDate: string }[] = []

  // 培训前：默认 -7, -4, -1
  const beforeDays = [-7, -4, -1]
  for (const offset of beforeDays) {
    nodes.push({
      phaseType: 'before',
      label: `培训前${Math.abs(offset)}天`,
      dayOffset: offset,
      nodeDate: calculateNodeDate(startDate, trainingDays, 'before', offset),
    })
  }

  // 培训中：每天
  for (let i = 0; i < trainingDays; i++) {
    nodes.push({
      phaseType: 'during',
      label: `培训第${i + 1}天`,
      dayOffset: i,
      nodeDate: calculateNodeDate(startDate, trainingDays, 'during', i),
    })
  }

  // 培训后：默认 +1, + Serra
  const afterDays = [trainingDays, trainingDays + 2]
  for (const offset of afterDays) {
    nodes.push({
      phaseType: 'after',
      label: `培训后${offset - trainingDays + 1}天`,
      dayOffset: offset,
      nodeDate: calculateNodeDate(startDate, trainingDays, 'after', offset),
    })
  }

  return nodes
}

export function getThemeColors(theme: string) {
  const themes: Record<string, {
    primary: string
    primaryLight: string
    primaryBg: string
    primaryBorder: string
    gradient: string
  }> = {
    blue: {
      primary: '#5B9BD5',
      primaryLight: '#B4D4F0',
      primaryBg: '#EBF4FB',
      primaryBorder: '#C5D9F0',
      gradient: 'from-blue-50 to-indigo-50',
    },
    green: {
      primary: '#6BBF8A',
      primaryLight: '#B5DFC5',
      primaryBg: '#EDF7FPO',
      primaryBorder: '#C5E5D0',
      gradient: 'from-green-50 to-emerald-50',
    },
    pink: {
      primary: '#E8919A',
      primaryLight: '#F5C6CB',
      primaryBg: '#FDF0F2',
      primaryBorder: '#F0D0D5',
      gradient: 'from-pink-50 to-rose-50',
    },
  }
  return themes[theme] || themes.blue
}

// 日期换算：按新开始日期偏移模板中的所有日期
export function recalculateTemplateDates(
  templateNodes: { phaseType: 'before' | 'during' | 'after'; dayOffset: number }[],
  newStartDate: string,
  newTrainingDays: number
): { phaseType: 'before' | 'during' | 'after'; label: string; dayOffset: number; nodeDate: string }[] {
  return templateNodes.map((node) => ({
    ...node,
    label: generateNodeLabel(node.phaseType, node.dayOffset, newTrainingDays),
    nodeDate: calculateNodeDate(newStartDate, newTrainingDays, node.phaseType, node.dayOffset),
  }))
}

export function generateICSContent(project: FullProject): string {
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//TrainingReminder//CN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ]

  for (const phase of project.phases) {
    for (const node of phase.nodes) {
      if (!node.node.node_date) continue
      const uncompletedTasks = node.tasks.filter(t => !t.completed)
      if (uncompletedTasks.length === 0) continue

      const dateStr = node.node.node_date.replace(/-/g, '')
      const summary = `[${project.project.name}] ${node.node.label}`
      const description = uncompletedTasks.map((t, i) => `${i + 1}. ${t.content}`).join('\\n')

      lines.push(
        'BEGIN:VEVENT',
        `DTSTART;VALUE=DATE:${dateStr}`,
        `DTEND;VALUE=DATE:${dateStr}`,
        `SUMMARY:${summary}`,
        `DESCRIPTION:${description}`,
        'TRANSP:TRANSPARENT',
        'END:VEVENT'
      )
    }
  }

  lines.push('END:VCALENDAR')
  return lines.join('\r\n')
}

// 核心类型定义

export type ThemeColor = 'blue' | 'green' | 'pink';

export interface UserProfile {
  id: string;
  email: string;
  created_at: string;
}

export interface ReminderSettings {
  id?: string;
  user_id?: string;
  morning_time: string;
  evening_time: string;
  morning_enabled: boolean;
  evening_enabled: boolean;
  evening_only_unfinished: boolean;
  browser_notification: boolean;
  dingtalk_webhook: string;
  dingtalk_enabled: boolean;
  email_notification: boolean;
}

export interface TrainingProject {
  id?: string;
  user_id?: string;
  name: string;
  start_date: string;
  training_days: number;
  notes: string;
  theme_color: ThemeColor;
  is_template: boolean;
  template_name: string;
  created_at?: string;
  updated_at?: string;
}

export type PhaseType = 'before' | 'during' | 'after';

export interface TrainingPhase {
  id?: string;
  project_id?: string;
  phase_type: PhaseType;
  sort_order: number;
}

export interface DailyNode {
  id?: string;
  phase_id?: string;
  label: string;
  day_offset: number;
  node_date: string | null;
  sort_order: number;
}

export interface Task {
  id?: string;
  node_id?: string;
  content: string;
  completed: boolean;
  completed_at?: string | null;
  reminder_time: string;
  sort_order: number;
}

export interface Template {
  id?: string;
  user_id?: string;
  name: string;
  training_days: number;
  template_data: TemplateData;
  created_at?: string;
}

export interface TemplateData {
  project_name: string;
  training_days: number;
  phases: {
    phase_type: PhaseType;
    nodes: {
      label: string;
      day_offset: number;
      tasks: {
        content: string;
        reminder_time: string;
      }[];
    }[];
  }[];
}

// 用于前端的完整项目数据结构
export interface FullProject {
  project: TrainingProject;
  phases: FullPhase[];
}

export interface FullPhase {
  phase: TrainingPhase;
  nodes: FullNode[];
}

export interface FullNode {
  node: DailyNode;
  tasks: Task[];
}

// 批量添加任务输入
export interface BatchTaskInput {
  nodeId: string;
  tasksText: string; // 多行文本，每行一个任务
  reminderTime: string;
}

// 提醒汇总
export interface ReminderSummary {
  date: string;
  projectName: string;
  phaseLabel: string;
  nodeLabel: string;
  tasks: Task[];
}

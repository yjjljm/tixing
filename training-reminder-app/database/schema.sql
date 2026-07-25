-- 培训提醒应用 - 数据库Schema
-- Supabase PostgreSQL

-- 用户提醒设置
CREATE TABLE IF NOT EXISTS reminder_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE,
  morning_time TIME DEFAULT '08:00',
  evening_time TIME DEFAULT '20:00',
  morning_enabled BOOLEAN DEFAULT true,
  evening_enabled BOOLEAN DEFAULT true,
  evening_only_unfinished BOOLEAN DEFAULT true,
  browser_notification BOOLEAN DEFAULT true,
  dingtalk_webhook TEXT DEFAULT '',
  dingtalk_enabled BOOLEAN DEFAULT false,
  email_notification BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 培训项目
CREATE TABLE IF NOT EXISTS training_projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  name TEXT NOT NULL,
  start_date DATE NOT NULL,
  training_days INTEGER NOT NULL DEFAULT 3,
  notes TEXT DEFAULT '',
  theme_color TEXT DEFAULT 'blue',
  is_template BOOLEAN DEFAULT false,
  template_name TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 培训阶段（前/中/后）
CREATE TABLE IF NOT EXISTS training_phases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES training_projects(id) ON DELETE CASCADE,
  phase_type TEXT NOT NULL CHECK (phase_type IN ('before', 'during', 'after')),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 每日节点（如"培训前7天"、"培训第1天"等）
CREATE TABLE IF NOT EXISTS daily_nodes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phase_id UUID NOT NULL REFERENCES training_phases(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  day_offset INTEGER NOT NULL DEFAULT 0,
  node_date DATE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 待办任务
CREATE TABLE IF NOT EXISTS tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  node_id UUID NOT NULL REFERENCES daily_nodes(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  completed BOOLEAN DEFAULT false,
  completed_at TIMESTAMPTZ,
  reminder_time TIME DEFAULT '09:00',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 模板保存
CREATE TABLE IF NOT EXISTS templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  name TEXT NOT NULL,
  training_days INTEGER NOT NULL DEFAULT 3,
  template_data JSONB NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 启用RLS
ALTER TABLE reminder_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE training_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE training_phases ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_nodes ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE templates ENABLE ROW LEVEL SECURITY;

-- RLS策略：用户只能访问自己的数据
CREATE POLICY "Users can manage their reminder settings"
  ON reminder_settings FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Users can manage their projects"
  ON training_projects FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Users can manage their phases"
  ON training_phases FOR ALL USING (
    project_id IN (SELECT id FROM training_projects WHERE user_id = auth.uid())
  );

CREATE POLICY "Users can manage their daily nodes"
  ON daily_nodes FOR ALL USING (
    phase_id IN (
      SELECT tp.id FROM training_phases tp
      JOIN training_projects p ON tp.project_id = p.id
      WHERE p.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can manage their tasks"
  ON tasks FOR ALL USING (
    node_id IN (
      SELECT dn.id FROM daily_nodes dn
      JOIN training_phases tp ON dn.phase_id = tp.id
      JOIN training_projects p ON tp.project_id = p.id
      WHERE p.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can manage their templates"
  ON templates FOR ALL USING (auth.uid() = user_id);

-- 索引
CREATE INDEX idx_projects_user ON training_projects(user_id);
CREATE INDEX idx_phases_project ON training_phases(project_id);
CREATE INDEX idx_nodes_phase ON daily_nodes(phase_id);
CREATE INDEX idx_tasks_node ON tasks(node_id);
CREATE INDEX idx_templates_user ON templates(user_id);

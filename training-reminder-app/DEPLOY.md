# 培训提醒 App - 部署指南

## 方式一：Vercel 网页部署（推荐，无需命令行）

### 步骤 1：把代码推送到 GitHub
```bash
# 1. 在 GitHub 新建一个仓库（不初始化 README）
# 2. 在本项目目录执行：
git init
git add .
git commit -m "初始化培训提醒应用"
git remote add origin https://github.com/你的用户名/培训提醒.git
git branch -M main
git push -u origin main
```

### 步骤 2：Supabase 配置
1. 打开 https://supabase.com 注册 → 新建项目
2. 进入项目 → **SQL Editor** → 粘贴 `database/schema.sql` 内容 → 运行
3. 进入 **Project Settings → API**，复制：
   - `Project URL` → 填到 `NEXT_PUBLIC_SUPABASE_URL`
   - `anon public key` → 填到 `NEXT_PUBLIC_SUPABASE_ANON_KEY`
4. 进入 **Authentication → Settings**，开启邮箱验证

### 步骤 3：在 Vercel 部署
1. 打开 https://vercel.com → New Project
2. Import 你的 GitHub 仓库
3. 在 Environment Variables 添加：
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
4. 点击 Deploy
5. 部署完成后你就能获得一个公网地址（例如 `training-xxx.vercel.app`）

### 步骤 4：PWA 安装
- **Mac**: 在 Safari/Chrome 打开链接 → 菜单"添加到 Dock"
- **鸿蒙**: 在浏览器打开 → 菜单"添加到桌面"

---

## 方式二：Vercel CLI 部署（需要本地 Node.js）

1. 在本机安装 Vercel CLI：
```bash
npm install -g vercel
```

2. 在项目目录执行：
```bash
cd training-reminder-app

# 先配置 .env.local（填入 Supabase 信息）
cat > .env.local << 'EOF'
NEXT_PUBLIC_SUPABASE_URL=https://你的项目.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=你的anon-key
EOF

# 部署
vercel --prod
```

---

## 部署后域名配置（可选）

如果你想用自定义域名，在 Vercel 项目设置中绑定即可。

**建议**：初次使用先用 Vercel 分配的免费域名（`.vercel.app`），Mac 和鸿蒙手机都能访问。

# 宗亲电子家谱系统

一个界面清雅、开箱即用的多家族电子家谱管理系统。系统**不需要安装 MySQL 等数据库**，所有家族资料、成员世系、公告通知与登录账号均直接以 **Markdown（`.md`）文件**形式保存在本地 `data/` 目录中，既方便网页端可视化维护，也方便人工阅读、备份与 Git 版本管理。

---

## 功能特色

- **身份登录与家族隔离**：读取 `data/users.md` 校验账号与权限。超级管理员（`admin`）可切换和管理全站所有家族；普通成员（`member`）仅能查看自己所属家族的内容。
- **家族首页与公告轮播**：展示家族名称、堂号、祖训、家族简介及成员/世代统计；支持图文公告轮播（置顶优先），点击可阅读完整公告详情。
- **交互式家谱关系图**：
  - 使用 SVG 绘制世系图谱，支持鼠标滚轮缩放、拖拽平移与一键自适应居中；
  - 支持按成员姓名搜索并快速定位高亮；
  - 鼠标悬停显示成员简要信息，支持一键将全族关系图导出为高清 PNG 图片。
- **个人档案与上下 3 辈关系图**：点击图谱中任意成员，可查看其生卒年份、字辈、生平事迹及父母/配偶/子女跳转链接，同时查看并单独导出该成员的“上 3 辈 / 下 3 辈”局部关系图。
- **可视化后台管理（仅管理员）**：支持在网页端直接增删改家族成员、上传头像与公告配图、发布置顶公告、新建或删除家族档案（`.md` 文件）、维护登录账号与权限，保存后自动写回本地文件。

---

## 技术栈

- **前端框架**：React 19 + TypeScript 5.7 + Tailwind CSS 4 + Lucide React
- **构建与本地文件服务**：Vite 7 + 自定义文件系统插件（`vite-plugin-genealogy-fs.ts`）
- **单元测试**：Vitest 3

---

## 运行环境要求

运行本项目前，请先确保电脑已安装以下环境：

| 环境 / 工具 | 版本要求 | 说明 |
| --- | --- | --- |
| **Node.js** | `>= 20.19.0` 或 `>= 22.12.0` | Vite 7 运行必需环境（[官网下载](https://nodejs.org/)） |
| **npm** | 随 Node.js 自带 | 用于安装项目依赖包和运行启动脚本 |
| **浏览器** | Chrome / Edge / Firefox 等 | 建议使用最新版桌面端现代浏览器 |
| **操作系统** | Windows / macOS / Linux | Windows 下可直接双击 `start.bat` 一键启动 |

---

## 快速开始

### 1. 下载项目

```bash
git clone https://github.com/huluwa03/firstOneProject.git
cd firstOneProject
```

### 2. 安装依赖

```bash
npm install
```

### 3. 启动项目

```bash
npm run dev
```

启动成功后，在浏览器中打开：

```text
http://localhost:5173/
```

> **Windows 快捷启动**：也可以直接双击根目录下的 `start.bat`。脚本会自动切换到当前目录，若尚未安装依赖会自动运行 `npm install`，随后打开浏览器并启动服务。

---

## 页面展示

![image-20261214171608271](C:\Users\Administrator\AppData\Roaming\Typora\typora-user-images\image-20261214171608271.png)

![image-20261214171626984](C:\Users\Administrator\AppData\Roaming\Typora\typora-user-images\image-20261214171626984.png)

![image-20261214171655443](C:\Users\Administrator\AppData\Roaming\Typora\typora-user-images\image-20261214171655443.png)

![image-20261214171720040](C:\Users\Administrator\AppData\Roaming\Typora\typora-user-images\image-20261214171720040.png)

![image-20261214171731149](C:\Users\Administrator\AppData\Roaming\Typora\typora-user-images\image-20261214171731149.png)

![image-20261214171751608](C:\Users\Administrator\AppData\Roaming\Typora\typora-user-images\image-20261214171751608.png)

![image-20261214171816361](C:\Users\Administrator\AppData\Roaming\Typora\typora-user-images\image-20261214171816361.png)



## 预设演示账号

项目内置了演示数据（位于 `data/users.md`），登录页面底部也提供了快捷填充按钮，点击即可体验：

| 账号 | 密码 | 角色 | 可访问范围 |
| --- | --- | --- | --- |
| `admin` | `admin@123` | 超级管理员 | 全部家族及后台管理面板 |
| `zhang_wei` | `123456` | 普通成员 | 仅可查看「清河张氏宗亲谱（`zhang`）」 |
| `li_ming` | `123456` | 普通成员 | 仅可查看「陇西李氏宗亲谱（`li`）」 |

> 如果要正式给家族使用，请在登录后进入“家族与系统管理 → 账号权限管理”修改默认管理员密码，或直接编辑 `data/users.md`。

---

## 目录结构说明

```text
.
├── data/                         # 本地数据目录（所有内容直接存储于此）
│   ├── families/                 # 各家族数据文件（每个家族一个 .md 文件）
│   │   ├── li.md                 # 示例：陇西李氏宗亲谱
│   │   └── zhang.md              # 示例：清河张氏宗亲谱
│   ├── images/                   # 按家族 ID 存放的头像与公告图片
│   ├── surnames.md               # 姓氏与郡望字辈参考库
│   └── users.md                  # 系统登录账号与权限配置表
├── src/                          # 前端源代码
│   ├── components/               # 登录页、导航、首页公告、家谱画布、后台管理等组件
│   ├── context/                  # 全局状态与登录上下文
│   ├── types/                    # TypeScript 数据类型定义
│   └── utils/                    # Markdown 编解码、世系布局算法、PNG 导出及单元测试
├── genealogy.config.json         # 数据文件路径配置（可自定义 data 目录位置）
├── vite-plugin-genealogy-fs.ts   # Vite 本地文件读写桥接插件（提供 /__api/* 接口）
├── vite.config.ts                # Vite 配置文件
├── start.bat                     # Windows 一键启动脚本
├── package.json                  # 项目依赖与脚本命令
└── README.md                     # 项目说明文档
```

### 自定义数据存储位置

打开根目录的 `genealogy.config.json`，可以按需修改用户表、姓氏库、家族目录和图片目录的保存路径：

```json
{
  "usersFile": "data/users.md",
  "surnamesFile": "data/surnames.md",
  "familiesDir": "data/families",
  "imagesDir": "data/images"
}
```

---

## 常用命令

| 命令 | 作用 |
| --- | --- |
| `npm run dev` | 启动本地开发服务器（默认地址 `http://localhost:5173/`） |
| `npm run build` | 执行 TypeScript 类型检查并将前端资源打包到 `dist/` |
| `npm run preview` | 本地预览打包产物（同样内置本地文件读写接口） |
| `npm test` | 运行 Vitest 单元测试 |

---

## 重要说明（部署注意事项）

1. **数据读写方式**：本项目的账号校验、读取/保存 `.md` 文件及上传图片功能，均由 `vite-plugin-genealogy-fs.ts` 在 Vite 启动时挂载的本地接口（`/__api/*` 与 `/data/images/*`）完成。
2. **关于静态托管**：打包后的 `dist/` 仅包含纯前端静态文件，**无法直接部署到 GitHub Pages 或纯静态 Nginx 空间中读写本地 Markdown 数据**。如需在局域网或服务器长期使用，请在目标机器安装 Node.js 后执行 `npm run build` 与 `npm run preview -- --host`（或自行接入后端服务）。
3. **明文账号提示**：`data/users.md` 采用明文表格保存演示密码以方便手动编辑，仅建议在个人电脑或受信任的内网环境中使用；若需公开部署到互联网，请先补充密码加密与服务端鉴权。

---

## 开源协议

本项目基于 [MIT License](LICENSE) 开源协议发布。

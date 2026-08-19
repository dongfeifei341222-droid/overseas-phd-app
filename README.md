# 海外申请项目合集

这是一个包含两个独立子项目的仓库，主要用于海外留学/科研机会相关的数据抓取与展示。

- `PhD-Seeker/`：Python CLI 工具，用于抓取并整理 PhD 相关职位/招生信息。
- `overseas-phd-app/`：前端页面项目，提供院校与项目的浏览、筛选和匹配功能。

## 目录结构

```text
.
├─ PhD-Seeker/        # Python 项目
│  ├─ phdseeker/      # 核心爬虫与输出逻辑
│  ├─ setup.py
│  ├─ requirements.txt
│  └─ README.md
└─ overseas-phd-app/  # Web 前端项目
   ├─ index.html
   ├─ css/
   ├─ js/
   ├─ data.js
   └─ projects.js
```

## 快速上手

- `PhD-Seeker`：安装依赖后执行 CLI 命令抓取岗位数据并输出到文件。
- `overseas-phd-app`：直接打开 `index.html` 即可运行前端页面（数据来自 `js/projects.js`）。

## 版本管理

默认分支：`main`

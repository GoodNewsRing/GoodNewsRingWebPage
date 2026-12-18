# 捷音坊 Web

[English](README.md) · [简体中文](README.zh-CN.md)

[捷音坊（GoodNewsRing）](https://github.com/GoodNewsRing/GoodNewsRing) 的 Web 前端。它让团队定义产品真正在意的增长指标，实时看到这些数字的变化，并在某个指标上涨的那一刻标记出来。

这是一个基于 React 18 与 TypeScript、用 Vite 构建的单页应用。它通过 REST 和 WebSocket 与 [捷音坊 API 服务](https://github.com/GoodNewsRing/GoodNewsRingApiServer) 通信，最终以静态文件的形式由 nginx 提供。

## 功能

- **GitHub 登录。** 认证走 GitHub OAuth，API 服务签发 JWT，应用会自动续期。
- **产品与指标。** 创建产品、为产品定义指标，并通过界面或 API Token 上报数值。
- **实时更新。** 指标变化经 WebSocket 推送，断线后按指数退避自动重连，并用 ECharts 绘制图表。
- **告警。** 按指标配置告警规则，通知渠道支持邮件、Slack、Discord、Telegram、通用 Webhook 和浏览器推送。
- **团队协作。** 邀请成员加入产品，管理谁可以查看和编辑。
- **GitHub 指标。** 直接从 GitHub 拉取 star 数等仓库数据作为指标。
- **仪表盘。** 置顶产品、排布指标卡片，并在一组内置主题之间切换，或自己设计主题。
- **国际化。** 界面提供英文（`en-US`）和简体中文（`zh-CN`），默认跟随浏览器语言，也可以随时手动切换。

## 技术栈

| | |
|---|---|
| 界面 | React 18、React Router 6、Ant Design 5 |
| 语言 | TypeScript 5 |
| 构建 | Vite 5 |
| 图表 | ECharts、Recharts |
| 数据 | axios，以及手写的 WebSocket 客户端 |
| 国际化 | i18next、react-i18next |
| 测试 | Vitest、Testing Library、fast-check |

## 环境要求

- Node.js 18 或更高版本
- 一个正在运行的 [捷音坊 API 服务](https://github.com/GoodNewsRing/GoodNewsRingApiServer)（默认地址 `http://localhost:58306`）
- 一个 GitHub OAuth 应用（需要登录功能时）

## 快速开始

```bash
git clone https://github.com/GoodNewsRing/GoodNewsRingWebPage.git
cd GoodNewsRingWebPage

npm install
cp .env.example .env
```

`.env` 里只有一个变量：

| 变量 | 作用 |
|---|---|
| `VITE_API_BASE_URL` | API 服务的基地址，默认 `http://localhost:58306`。 |

登录方式（GitHub 与租户自带的 OIDC provider）运行时从 `GET /api/auth/providers` 拉取，
构建期不再写死 OAuth client_id，同一镜像可用于任意部署。GitHub OAuth 回调地址是
`<API_BASE_URL>/api/auth/github/callback`。

然后启动开发服务器：

```bash
npm run dev
```

应用运行在 <http://localhost:58307>。`npm run dev` 已经绑定 `0.0.0.0` 和该端口。

如果是 API 服务尚未配置的首次部署，打开 <http://localhost:58307/setup> 填写数据库、JWT 和 OAuth 配置，API 服务会写入配置并重启进入正常模式。

## 脚本

| 命令 | 作用 |
|---|---|
| `npm run dev` | 在 58307 端口启动 Vite 开发服务器。 |
| `npm run build` | 先用 `tsc` 做类型检查，再把静态资源构建到 `dist/`。 |
| `npm run preview` | 在本地预览生产构建的结果。 |
| `npm run lint` | 运行 ESLint，不允许任何警告。 |
| `npm test` | 运行一次 Vitest 测试。 |
| `npm run test:watch` | 以监听模式运行 Vitest。 |
| `npm run test:ui` | 打开 Vitest 的浏览器界面。 |

## Docker

镜像采用多阶段构建：Node 18 负责编译，nginx 负责提供静态文件并监听 58307 端口，同时对 `/health` 做健康检查。

```bash
docker build --build-arg VITE_API_BASE_URL=https://api.example.com -t goodnewsring-web .
docker run --rm -p 58307:58307 goodnewsring-web
```

`VITE_API_BASE_URL` 在构建期写入，所以要填浏览器实际访问 API 时用的地址。

## 目录结构

```
src/
├── components/    # 通用界面：图表、导航、通知渠道配置、主题编辑器
├── contexts/      # React 上下文，包括主题提供者
├── hooks/         # WebSocket 连接与未读消息钩子
├── i18n/          # i18next 配置及 en-US、zh-CN 翻译
├── pages/         # 路由级页面：产品、指标、告警、仪表盘、初始化引导
├── services/      # API 客户端、token 续期、按资源划分的服务
└── utils/         # 颜色对比度、校验、主题导入导出、WebSocket 协议
```

## 测试

单元测试追求精确的输入与输出，而不是快照：主题选择与调度、图片和 URL 校验、语言回退顺序、WebSocket 重连状态机，各自的边界情况都有明确断言。用 `npm test` 运行。

## 许可证

[Apache License 2.0](LICENSE)。

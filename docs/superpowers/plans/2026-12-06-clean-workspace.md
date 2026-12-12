# 清爽工具风界面修改计划

> **For agentic workers:** Execute inline in the current session; preserve all existing uncommitted changes. Steps use checkbox tracking.

**Goal:** 突出今日执行清单，统一体重、简报和四项统计的视觉，保留历史数据、月度补录与同步功能。

**Architecture:** 沿用 React 18、TypeScript、Tailwind 3、Recharts、Lucide。仅修改展示组件和共享样式，不修改统计算法、存储格式或同步服务。当前工作区已删除执行矩阵，保留该删除，不重复实现。

**Tech Stack:** React 18 / TypeScript 5.6 / Tailwind 3 / Recharts 2 / Node test runner + Vite SSR.

## Global Constraints
- 清爽工具风：灰白底，适度圆角，细边框，弱阴影。
- 蓝色表示主要操作与学习，绿色表示运动和完成；红色只用于错误或异常。
- 不新增运行时依赖、不引入在线素材、不使用付费生图。
- 保留今日打卡、计时器、体重录入、历史补录、月度热力图、Git 同步与配置。
- 删除近14天明细矩阵，仅删除展示，不删除历史数据。
- 工作区原有 App.tsx 修改和 ExecutionMatrixCard.tsx 删除必须保留。使用 style/clean-workspace 分支，不自动提交或推送。

## 设计决策
- 主视口：1440×900；手机：390×844，补测320px窄屏和768px平板。
- 顶部使用无卡片包裹的短导航和时间；运动/护肤提示降为普通辅助文字。
- 主区保持今日任务5列、体重4列、简报3列；平板让任务独占一行，避免长任务和步进器互相挤压。
- 清单标题18px，正文14px，辅助12px；数字使用等宽数字，当前体重48px；系统字体优先。
- 今日清单与体重是白色主面板；简报不再嵌套小卡片，统计卡使用统一无边框白底。
- 完成勾选具有明确的可访问选中状态；进度条提供数值；导航具有当前页语义；弹窗提供对话框语义。
- 只保留短促的按钮/勾选反馈，减少动态偏好时关闭非必要动画。

## Task 1: 测试与共享样式
Files: tests/ui.test.mjs, src/index.css, tailwind.config.js, src/components/ui.tsx.
- [x] 使用 Vite SSR 和 renderToStaticMarkup 测试真实组件的可访问语义：任务选中态、步进器上下文、进度值、弹窗名称。
- [x] `node --test tests/ui.test.mjs` 确认上述缺失契约失败。
- [x] 共享颜色采用 canvas #F5F6F8、ink #202938、sub #536071、focus #2563EB、ok #16805D；简化卡片与按钮；提高输入框手机字号和焦点可见性。
- [x] 为 ProgressBar 添加 role=progressbar 及 aria-valuenow/min/max；Modal 添加 role=dialog、aria-modal 和可访问标题。

## Task 2: 主页面与组件
Files: src/App.tsx, src/components/Header.tsx, TaskCard.tsx, WeightCard.tsx, InsightsCard.tsx, MetricCards.tsx, MonthView.tsx.
- [x] 重排顶部导航，短标签为今日看板/月度热力图/同步与配置；保留所有入口。
- [x] TaskList checkbox 增加 role 和 aria-checked；Stepper 增加任务相关的 aria-label；布局让手机上的长标题与控件合理换行。
- [x] 今日进度以蓝/绿呈现，空状态使用中性文字；计时器继续使用现有逻辑。
- [x] 体重标题突出数字，将标签改为分组文本，图表保留真实数据和目标线，不生成假曲线。
- [x] 简报去掉嵌套边框和彩色标签；四项统计统一数字、趋势和时间范围标注。
- [x] 热力图与图例颜色保持一致，同时检查各级底色上的文字对比度。

## Task 3: 验证与复查
- [x] 运行 `node --test tests/ui.test.mjs`、`npm test`、`npx tsc -b --pretty false`。
- [x] 使用 Oil UI shoot.mjs 截取改版前后1440px/390px；补测320px/768px，修复溢出、可读性和边框嵌套提示。
- [x] 浏览器验证打卡、步进器、计时器开始/暂停/重置、体重保存刷新读回、月度补录、同步未配置与失败提示。
- [x] 派一次独立复查，只读检查改动和截图，修复真实问题。
- [x] `git diff --check` 与最终 diff 复核；不提交、不推送。

## 已有验证
- 改动前 Git 同步测试：13/13通过。
- 基线截图：`.oil-ui/clean-workspace/before/`。
- 标准截图发现小字对比度与边框嵌套问题，本次一并处理。
- 最终验证：17/17 测试通过，TypeScript 检查及 `git diff --check` 通过。
- 隔离浏览器交互验收全部通过：打卡、步进器、计时器、体重保存与刷新、历史补录、同步未配置与模拟401反馈；320/390/768/1440px 无横向溢出。
- 独立截图复查未发现阻断显示的问题。复查将全勤统计卡内的14天单行概览误认为执行明细矩阵；对照原范围后保留该统计概览，已删除的多任务执行矩阵不恢复。
- 截图、隔离测试脚本和报告保存在 `.oil-ui/clean-workspace/`，已加入 Git 忽略；未提交、未推送。

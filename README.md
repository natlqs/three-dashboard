# 智慧工业大数据可视化平台（Three.js 3D 大屏）

一个纯 HTML/CSS/JS 实现的 3D 数据可视化大屏 Demo：
**Three.js 粒子地球 3D 背景 + ECharts 科技风图表 HUD**，深蓝科技配色，数据每 3 秒自动刷新。

![预览](https://img.shields.io/badge/%E6%8A%80%E6%9C%AF%20stack-Three.js%20%2B%20ECharts-blue)

## 快速开始

**方式一（最简单）**：直接双击 `index.html` 用浏览器打开即可（依赖已本地化到 `lib/`，完全离线可用，无 CORS 问题——全部使用普通 `<script>` 标签，非 ES Module）。

**方式二**：起一个本地 HTTP 服务（推荐 VS Code Live Server 插件）：

```bash
cd three-dashboard
npx serve .
# 或者： python -m http.server 8080
```

> 若 `lib/` 下的库缺失，页面会自动回退到 jsDelivr CDN（需联网）。

## 功能清单

### 3D 场景（`js/scene.js`，Three.js r149 UMD 版）
- 粒子地球：5200 个斐波那契球面采样点，3% 橙色点模拟"活跃数据节点"
- 大气辉光：Fresnel 自定义 Shader（背面渲染 + 加法混合）
- 贝塞尔飞线：16 条二次贝塞尔弧线，彗尾渐隐动画 + 起终点脉冲光斑
- 三层旋转光环 + 轨道小球、2600 颗星空粒子、呼吸地面网格、指数雾
- 自研相机控制：拖拽旋转 / 滚轮缩放 / 空闲自动环绕（带阻尼插值）
- WebGL 初始化失败时降级：仅图表可用，控制台输出错误

### 大屏 HUD（`js/charts.js` + `css/style.css`）
- 顶部标题栏：发光标题、实时时钟日期、在线状态呼吸灯
- KPI 翻牌：今日总产量 / 在线设备 / 综合能耗 / 今日告警（easeOutCubic 数字动画 + 涨跌徽标）
- 左列：产能趋势双折线（渐变面积）、设备类型环形图（中心总数）
- 右列：告警类型渐变柱状图、车间产量横向排行（名次渐变色）
- 底部：实时流量滑动窗口双折线（20 点窗口，每 3 秒滑动）
- 面板四角装饰、扫描线叠层、响应式布局（≤1280px / ≤900px 断点）

## 目录结构

```
three-dashboard/
├── index.html          # 页面骨架（HUD 布局 + 脚本引入）
├── css/
│   └── style.css       # 科技风样式 / 布局 / 动画
├── js/
│   ├── data.js         # 模拟数据生成器（window.FakeData）
│   ├── scene.js        # Three.js 3D 场景（window.Scene3D）
│   ├── charts.js       # ECharts 图表模块（window.DashboardCharts）
│   └── main.js         # 入口：时钟 / KPI 动画 / 定时刷新调度
└── lib/
    ├── three.min.js    # three@0.149.0（本地化）
    └── echarts.min.js  # echarts@5.4.3（本地化）
```

## 接入真实数据

所有数据都经过 `js/data.js` 的 `FakeData` 汇总，替换它即可对接真实接口：

- `FakeData.nextKpi()` → `{ output, devices, energy, alarm, outputTrend, ... }`
- `FakeData.nextTrend()` → `{ months: [], plan: [], actual: [] }`
- `FakeData.nextDevice()` → `[{ name, value }]`
- `FakeData.nextAlarm()` → `number[]`（对应 6 个告警类别）
- `FakeData.nextRank()` → `[{ name, value }]`
- `FakeData.nextFlow()` → `{ times: [], network: [], orders: [] }`

例如把 `nextKpi` 换成 `fetch('/api/kpi').then(r => r.json())`，在 `main.js` 的
`refreshKpi` 中调用即可；图表刷新间隔在 `js/main.js` 的 `setInterval` 中调整。

## 常见调整

| 需求 | 位置 |
| --- | --- |
| 换标题文案 | `index.html` 的 `<h1>` |
| 换配色 | `css/style.css` 顶部 `:root` CSS 变量；`js/charts.js` 的 `C` 常量 |
| 飞线数量/速度 | `js/scene.js` 的 `buildArcs()`：`ARC_COUNT`、`speed` |
| 地球粒子密度 | `js/scene.js` 的 `buildGlobe()`：`n = 5200` |
| 数据刷新频率 | `js/main.js` 中的 `setInterval`（3000 / 15000 毫秒） |

## 说明与限制

- 选用 **Three.js 0.149.0（UMD 版）** 是为了 `file://` 协议下双击即用（r150+ 移除了
  UMD 构建，r148+ 移除了非 Module 的 examples/js，故不使用 OrbitControls，改为自研控制）。
- 大屏按 16:9 桌面端优化；≤900px 时面板纵向堆叠，适合简单查看，非移动端专项适配。
- 所有数据为随机模拟，仅用于演示。

# N次启动 · FitLog（极简运动日志 PWA）

> 推荐仓库名：`fitlog`（在线地址：`https://shyichen.github.io/fitlog/`）

零构建、零依赖、本地优先的个人健身与运动记录 Web App（PWA）。过去 55 周的历史数据已预先转换为结构化文件 `data/fitlog.json` 嵌入仓库，打开即可直接查看并持续记录，无需重复解析备忘录。

## 核心特性

- **细分运动分类与独立色彩标记**：
  - **健身**（蓝圆点）：胸 / 肩 / 背 / 腿 / 核心力量分化训练
  - **羽毛球**（绿圆点）
  - **游泳**（青菱形，自动累计次数）
  - **跑步**（橙胶囊）
  - **其他有氧**（紫方块：骑行 / 爬楼 / 有氧爬坡 / 网球等）
- **直观可视化**：月历多色分类圆点打卡 + 年度热力图 + 每周训练频次柱状图 + 健身部位与有氧细分类别统计。
- **单手极速记录**：默认 `- [N 组] +` 点选模式，按需展开每组次数/重量/PR；内置 A/B/C/D 阶段计划模板、一键复用上次部位、动作发力要领自动提醒、组间倒计时。
- **GitHub 私有仓库同步**：本地 IndexedDB 秒开，配置 GitHub Fine-grained Token 后自动双向同步至私有仓库 `data/fitlog.json`。
- **Apple Watch 热量与时长联动**：支持 iOS 快捷指令 URL 参数自动写入当日动态热量、时长与心率，或导入 Health Auto Export JSON。

## 部署到 GitHub Pages

1. 在 **GitHub Desktop** 中点击 **Publish repository** 将本仓库推送到你的 GitHub 账号。
2. 进入 GitHub 仓库网页 → **Settings → Pages → Build and deployment**：
   - Source 选择 **Deploy from a branch**
   - Branch 选择 **main** / `/ (root)` → 点击 **Save**。
3. 约 1 分钟后即可通过 `https://<你的用户名>.github.io/<仓库名>/` 访问，并在 iPhone Safari 点击「分享 → 添加到主屏幕」。

## 配置云同步（可选）

1. 在 GitHub 生成一个 Fine-grained Personal Access Token（仅授权数据仓库的 `Contents: Read and write`）。
2. 在 App 的 **「同步」** 页面填入 `用户名/仓库名`（可直接使用本仓库或单独建一个私有数据仓库）和 Token，点击 **「立即双向同步」** 即可。

# dsh-exp-stats-bedding

**`maid-atelier` 主题的短期伴随补丁。** 只做一件事：给内置实验统计页（表格 + 底部工具栏）铺上主题自己的玻璃衬底——主题把页面表面压成透明后，这两处没有背景，统计文字直接浮在宫殿背景图上。它是可随时丢弃的补丁：宿主或主题自己接管统计页衬底后立即退役。

- 宿主：DeepSeek Harness 桌面版，源码基线 `0.3.0-rc.4`；声明范围 `engines.dsh: >=0.2.2-alpha.2 <0.5.0-0`（已审计的统计组件生命周期）。
- 主题：`@smalltailqwq/dsh-client-ui-skin-maid-atelier` `0.3.0-rc.2`。
- 运行时依赖：无；无构建步骤。宿主半是空转 ESM，浏览器半是手写 bundle。
- 无设置页、无面板、无命令、无网络、无凭据、无 `eval`、不导入任何 `@deepseek-ai/*`。

## 它补的是什么

`maid-atelier` 把页面表面变透明并重设 `--dsw-alias-bg-layer-*` 令牌。内置组件 `@deepseek-ai/dsh-experimental-client-ui-stats` 的 `.root`、`.table`、`.toolbar` 都没有声明 `background`，所以主题下统计文字悬在背景图上。这与上游提案 `fix/stats-surface` 指出的缺口相同；本包把同一语义的外置化样式做成独立插件，不改安装目录。

## 它做什么

只写两条语义规则，并全部限定在 `body[data-dsh-maid-atelier]` 之下：

```css
/* ROOT 同时命中两代宿主，不依赖任何哈希类名：
   - DSH 0.2.2-alpha.2 .. 0.4.0-alpha.1：[data-conversation-composer-overlay]:has(> [role="region"]:first-child)
   - DSH 0.4.0-alpha.2+（含 rc.1）：overlay 属性已删除；根是「第一个子元素为直接持有统计表的
     role=region 滚动区」的 div：div:has(> [role="region"]:first-child > table)              */
/* 基座：纯表格（Era A 全部发布）以及 Era B 的宽表 / 紧凑表 */
body[data-dsh-maid-atelier] :is(ROOT_LEGACY, ROOT_STRUCTURAL) > [role="region"] > table,
body[data-dsh-maid-atelier] :is(ROOT_LEGACY, ROOT_STRUCTURAL) > div:last-child {
  background: var(--dsw-alias-bg-layer-1) !important;
}
/* 卡片布局（宿主 0.2.3-alpha.4 起，容器 < 1024px）：行卡自带 layer-1 */
@container stats (max-width: 1023px) {
  body[data-dsh-maid-atelier] :is(ROOT_LEGACY, ROOT_STRUCTURAL) > [role="region"] > table {
    background: transparent !important;
  }
}
```

（实际样式里 `ROOT_LEGACY` 写作 `[data-conversation-composer-overlay]:has(> [role="region"]:first-child)`，`ROOT_STRUCTURAL` 写作 `div:has(> [role="region"]:first-child > table)`。）

- **DSH 0.4.0-alpha.2+（rc.1）**：宿主从统计根删除了 `data-conversation-composer-overlay`（`StatsView.tsx`：`<div className={css.root}>`），且 CSS Module 类名是构建哈希（已发布的 0.4.0-rc.1 包里是 `OiOZ0a_root` / `_scroll` / `_toolbar`），旧属性和字面量类名都不再是稳定锚点。结构锚只认仍然存在的 DOM 契约：根 `div` → 第一个子元素 `role="region"` 滚动区 → 直接子 `<table>`，页脚工具栏是根最后一个直接 `div`。只命中一个根。旧属性锚保留给 0.2.2-alpha.2 .. 0.4.0-alpha.1。

- 只写 `background`：padding / margin / border / 颜色 / 字体 / 网格 / 断点 / 交互行为一概不动。
- 颜色取自主题令牌而非硬编码：亮色 `#f8faffb8` → `rgba(248, 250, 255, 0.72)`；暗色（`[data-ds-dark-theme]`）`#121f43e6` → `rgba(18, 31, 67, 0.9)`。
- 卡片布局下行卡是半透明 layer-1；若再给整张 table 上同色会双重叠加发暗。因此卡片模式下 table 保持透明，工具栏仍补衬底，宿主行卡保留自己的 layer-1 / layer-2。

| 主题 | 容器 ≥ 1024px（宽表 / 紧凑表） | 容器 < 1024px（卡片，Era B） |
|---|---|---|
| 亮色 | 表 + 工具栏 = `rgba(248, 250, 255, 0.72)` | 表透明、行卡保留宿主底色，工具栏 = `rgba(248, 250, 255, 0.72)` |
| 暗色 | 表 + 工具栏 = `rgba(18, 31, 67, 0.9)` | 表透明、行卡保留宿主底色，工具栏 = `rgba(18, 31, 67, 0.9)` |

## 何时生效、何时不生效

- 主题未激活（body 上没有 `data-dsh-maid-atelier`）：0 命中、零效果。
- 统计视图未渲染：0 命中。0.2.2 .. 0.4.0-alpha.1 上轨迹视图虽同样使用 `data-conversation-composer-overlay`，但首子不是 `role="region"`，被排除；rc.1 上它既无该属性也没有「`role="region"` 直接持有统计表」的滚动区，结构锚同样排除。
- 主题卸载或本插件清理执行：body 属性消失或 `<style>` 被移除，表面立即回到原本透明状态；无 MutationObserver、无事件监听。
- 未来未知结构：fail-safe，不命中也不误伤；不承诺自动适配未发布版本。
- 非目标：空态 `.empty`（无 turns）、顶部「统计」页签文字、原生会话统计弹窗、composer 的 token 胶囊，以及一切非统计表面。

## 生命周期一句话

统计组件真实发布 18 个版本（`0.0.0-stage` 只是占位）：Era A 纯表格 `0.2.2-alpha.2` … `0.2.3-alpha.3` 共 10 个；Era B 容器响应式 `0.2.3-alpha.4` … `0.4.0-alpha.1` 共 8 个。18 个版本共享同一套 root / region / table / toolbar 契约，且三处节点都不自带背景。一条基座规则 + 一条 `@container stats` 分支即可覆盖已知生命周期。完整矩阵、审计命令与证据层级见 [`docs/LIFECYCLE.md`](docs/LIFECYCLE.md)，实测数字见 [`docs/VALIDATION.md`](docs/VALIDATION.md)。

## 安装

已发布到 npm：`dsh-exp-stats-bedding`（源 `https://registry.npmjs.org`）。只面向当前 desktop profile。

1. **先试标准入口**：`dsh plugin --profile desktop add dsh-exp-stats-bedding` 或插件管理页。若被桌面独占守卫拒绝（历史上有过），走下面的手工步骤。
2. **手工（profile 级）**：
   - 带时间戳备份 profile 的 `package.json` 与锁文件。
   - 把 tarball 放进 `<profile>/vendor/`（取自 npm：`npm pack dsh-exp-stats-bedding@0.1.0 --registry=https://registry.npmjs.org`）。
   - 在 `dependencies` 加 `"dsh-exp-stats-bedding": "file:./vendor/dsh-exp-stats-bedding-0.1.0.tgz"`。
   - 在 `dsh.profile.bundles` 追加 `"dsh-exp-stats-bedding"`。
   - 在 profile 目录执行 `pnpm install`，然后完全重启桌面宿主并强制刷新窗口。

安装目录（`resources/app.asar`）、内置统计包与主题包都不会被修改。

> 本轮有意没有替你装进正在运行的桌面（需要完全重启宿主）。已实测范围见 [`docs/VALIDATION.md`](docs/VALIDATION.md)：真实 `client.js` 样式表在确定性夹具上跑 Chromium 计算样式矩阵。

## 禁用与卸载

- **禁用**：从 `dsh.profile.bundles` 移除 `dsh-exp-stats-bedding`（或在 profile patch 中禁用该行），重启/刷新后样式节点消失，统计表与工具栏恢复透明。
- **卸载**：删掉依赖行与 `vendor` 里的 tarball，`pnpm install`，重启。插件不拥有包外文件或存储，无残留。

## 何时退役

- 宿主并入了 `fix/stats-surface` 同义修复（统计 `.table` / `.toolbar` 自带背景）；
- `maid-atelier` 或其继任主题自己绘制了统计页表面；
- 你不再使用该主题。

第一动作都是：只读核对已装统计样式的 `.table` / `.toolbar`（或主题包）是否已自带背景，然后停用/卸载并确认 `#dsh-exp-stats-bedding-style` 不存在。不要把本补丁做成通用主题产品。

## 仓库结构

| 路径 | 作用 |
|---|---|
| `package.json` | 清单：`dsh.bundle.patch`、`dsh.client.platform: web`、`engines.dsh`、`files` 白名单 |
| `entry.js` | 宿主半：`name` + 空 `apply` |
| `cordis.patch.yml` | bundle patch：一行 `insert`，id/name 为 `dsh-exp-stats-bedding` |
| `client.js` | 浏览器半：`__ModuleLoader__.load`、样式表、幂等安装且只清理自有节点的 `apply(ctx)` |
| `tests/client.test.mjs` | 单测（假 loader/document/ctx 加载真实 `client.js`） |
| `tests/fixtures/` | 确定性 DOM/CSS 夹具：`legacy-stats`、`container-wide`、`container-card`、`trajectory`、`no-maid`、`unknown-structure` |
| `tests/browser-matrix.mjs` | 零依赖 Chromium DevTools 计算样式矩阵脚本 |
| `scripts/audit-lifecycle*.mjs` | 对上游 tag 与 npm tarball 的生命周期审计 |
| `docs/` | 生命周期矩阵与验证证据 |
| `evidence/` | 原始矩阵 JSON 与前后对比截图（仅仓库，不打入包） |

## 开发

```console
node --test tests/*.test.mjs
node tests/browser-matrix.mjs --shots evidence/screenshots --out evidence/browser-matrix.json
node scripts/audit-lifecycle.mjs --upstream <deepseek-harness checkout>
```

需要 Node 22+ 与本机 Chromium（Chrome 或 Edge；用 `--chrome <exe>` 或 `CHROME_PATH` 指定）。单测无其他依赖。

## 许可

MIT。与 DeepSeek 及 maid-atelier 主题作者无隶属关系。

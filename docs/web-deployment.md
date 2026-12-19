# 网页版制作与部署流程

本文记录 dumb clap 从现有游戏代码到公网好友对战的完整流程。方案使用免费 Supabase 房间服务和静态网页托管，不需要小程序、WebRTC 或常驻游戏服务器。

## 1. 总体架构

```text
玩家 A 浏览器                    玩家 B 浏览器
     │                               │
     └─────── 静态网页（花生壳）───────┘
                         │
                Supabase Edge Function
                         │
              私有房间表 dumb_clap_rooms
```

- 静态网页负责选人、输入、动画、音效和回放。
- `friend-room` 函数负责建房、加入、准备、选招、结算、重连和过期清理。
- 浏览器只保存 Project URL 和 publishable key。
- `service_role` 仅由函数环境使用，房间表禁止匿名客户端直接读写。
- 双方身份经过哈希处理，亮招前不会返回对方选择。

## 2. 关键文件

| 文件 | 用途 |
| --- | --- |
| `src/duel.js` | 英雄、技能、伤害与胜负规则 |
| `src/room.js` | 房间状态、回合计时、出招期限与重连 |
| `src/cloud-room.js` | Supabase 数据表读写、身份哈希和并发版本控制 |
| `supabase/friend-room.js` | Edge Function 源文件 |
| `supabase/functions/friend-room/index.js` | 可部署的函数打包产物 |
| `supabase/schema.sql` | 私有房间表、索引和 RLS 配置 |
| `src/online-config.js` | 网页公开 Supabase 配置 |
| `src/web-host.js` | 局域网与云端两种传输方式 |
| `src/mini.js`、`src/mini-view.js` | 游戏流程与界面 |
| `tests/supabase.test.js` | 云端房间单元测试 |
| `tests/online.cjs` | 模拟 Supabase 的双窗口浏览器测试 |

## 3. 准备环境

需要：

- Node.js 18 或更新版本
- Git
- 免费 Supabase 项目
- 贝锐花生壳账号
- Chrome 或 Edge；运行浏览器测试时还需要 Playwright

## 4. 初始化 Supabase

当前六英雄版本使用 `friend-room-v2` 和独立的 `dumb_clap_rooms_v2` 数据表，旧 `friend-room` 继续保留，避免影响旧版房间。

### 4.1 创建数据表

在 Supabase SQL Editor 执行 `supabase/schema-v2.sql`。脚本会：

- 创建 `dumb_clap_rooms_v2` 表。
- 为过期时间创建索引。
- 启用行级安全（RLS）。
- 撤销 `anon` 和 `authenticated` 的直接表访问权限。

### 4.2 打包函数

修改 `supabase/friend-room-v2.js` 或共享规则后，重新生成部署文件：

```bash
npx esbuild supabase/friend-room-v2.js \
  --bundle --format=esm --platform=neutral --target=es2022 \
  --external:npm:@supabase/supabase-js@2 \
  --outfile=supabase/functions/friend-room-v2/index.js
```

### 4.3 部署函数

```bash
npx supabase functions deploy friend-room-v2 --project-ref <项目参考ID>
```

也可以将打包后的 `index.js` 粘贴到 Supabase 控制台的函数编辑器中，函数名填写 `friend-room-v2` 后部署。

### 4.4 配置网页

在 `web/src/online-config.js` 填入：

```js
window.CLAP_SUPABASE={
  url:'https://<项目参考ID>.supabase.co',
  anonKey:'<publishable key>',
  functionName:'friend-room-v2'
};
```

不要把 `service_role` 或 Secret key 写入该文件、网页或公开仓库。

## 5. 本地开发与验证

启动原局域网试玩：

```bash
node scripts/play.cjs
```

构建包含全部素材的单文件版：

```bash
node scripts/build.cjs
```

运行规则与云端单元测试：

```bash
node --test \
  tests/balance.test.js \
  tests/duel.test.js \
  tests/heroes.test.js \
  tests/replay.test.js \
  tests/rooms.test.js \
  tests/supabase.test.js
```

运行浏览器回归：

```bash
node tests/friends.cjs
node tests/online.cjs
node tests/browser.cjs "dumb clap.html"
```

六英雄版本及其云端房间运行：

```bash
node --test web/tests/*.test.cjs
node web/tests/online.cjs
```

真实云端验收应覆盖：

1. 创建一个房间并取得六位房号。
2. 第二个独立窗口通过房号加入。
3. 双方准备并进入对战。
4. 双方出招后，结果顺序和伤害一致。
5. 刷新后恢复席位。
6. 检查亮招前不会公开对手选择。

## 6. 发布静态网页

### 6.1 准备发布目录

只包含运行游戏所需文件，不要上传 `.git`、测试、构建工具或云函数源码。六英雄版本使用 `web/index.html`、`web/src`、`web/assets` 以及根目录 `assets`：

```text
web-dist/
├─ index.html
├─ src/
└─ assets/
```

单文件离线版可留在项目中，但在线好友房需要保留 `index.html + src + assets` 的目录结构。

### 6.2 使用花生壳 CLI 发布

以下示例按公开、非敏感游戏文件发布：

```bash
npx @aweray/hsk-cli file-hosting web-dist \
  --format json --timeout 15 \
  --context '{"task_goal":"share_file","content_sensitivity":"non_sensitive","reviewed_files":"index.html, src, assets","sensitivity_signals":"none"}'
```

命令会生成托管资源和公开链接。按页面提示登录并认领后，链接才可正式开放访问。

当前发布地址：

- 游戏：https://gicp.fun/s/x5srn5
- 托管资源 ID：`1797642439635036527`

## 7. 后续更新

### 7.1 更新静态页面

修改 `index.html`、`src` 或 `assets` 后，更新原托管资源，链接保持不变：

```bash
npx @aweray/hsk-cli file-hosting update web-dist \
  --resource-id 1797642439635036527 \
  --yes --format json \
  --context '{"task_goal":"share_file","content_sensitivity":"non_sensitive","reviewed_files":"index.html, src, assets","sensitivity_signals":"none"}'
```

### 7.2 更新云函数

修改 `web/src/duel.js`、`web/src/room.js`、`web/src/cloud-room.js` 或 `supabase/friend-room-v2.js` 后：

1. 重新运行 esbuild。
2. 重新部署 `friend-room-v2`。
3. 同步更新静态网页，避免客户端与函数规则不一致。

修改 `supabase/schema-v2.sql` 时，还需要在 Supabase SQL Editor 执行相应的数据表变更。

## 8. 合并 PR 后的建议流程

1. 合并功能 PR。
2. 在主分支重新运行测试。
3. 构建单文件版。
4. 更新花生壳静态资源。
5. 必要时重新部署 Supabase 函数。
6. 用两个独立浏览器窗口做一次真实建房与对战验收。

如果希望合并后自动完成这些步骤，可在 GitHub Actions 中配置部署工作流，并将部署凭据保存为仓库 Secrets。凭据不要写入工作流日志或公开配置文件。

## 9. 免费额度与故障排查

- 静态托管和 Supabase 免费额度足够两名玩家测试与日常对战。
- 静态托管只提供文件，不提供 WebSocket 服务端或动态 API。
- 页面一直显示加载失败时，检查 `src`、`assets` 是否按原目录上传。
- 云端请求失败时，检查 Project URL、publishable key、函数部署状态和数据表是否创建。
- 微信旧 `tests/cloud.test.js` 需要先按现有流程构建 `generated/room`，与 Supabase 网页联机无关。

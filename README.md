# dumb clap

**六英雄平衡试玩：** [当前网页版入口](web/index.html) · [六英雄技能与验证命令](docs/web-hero-skills.md)。此入口只提供人机与回放；下文和仓库根目录对应原版（包含好友房、离线版和微信工程）。


和朋友各选一位英雄，听两拍，第三拍同时出招。保留人机练习，双人对战改为两个设备各自操作。

## 好友试玩

| 场景 | 启动方式 |
| --- | --- |
| 跨网络浏览器（免费） | 按下方「免费云端好友房」部署 Supabase 函数，再将静态网页发布到花生壳 Drop 或其他静态托管。 |
| 微信小游戏 | 两人用不同微信打开同一个获准试玩的版本。进入「好友对战」，一人建房，另一人用六位房号加入。 |
| 自己先试 | 双击 [开始试玩.cmd](开始试玩.cmd)，选择人机练习。也可创建好友房后点「打开对手窗口」。 |
| 同一 Wi-Fi 的两个人 | 房主双击 [同网好友试玩.cmd](同网好友试玩.cmd)，创建房间，点「邀请好友」。朋友用手机浏览器扫二维码就能加入。 |
| 单人离线版 | 用 Chrome 或 Edge 打开 [dumb clap.html](dumb%20clap.html)，可调节人机节奏、提示音和音量。 |

微信云房和浏览器局域网房的房号不能互通。微信云房无需两人连接同一 Wi-Fi。Windows 浏览器试玩服务需要 Node.js 18 或更新版本，请在可信网络使用并保持服务窗口打开，关闭后内存中的房间消失。详见[试玩说明](试玩说明.txt)。

## 免费云端好友房

静态网页通过 Supabase Edge Function 复用 [src/room.js](src/room.js) 的房间规则。当前六英雄网页版使用 `friend-room-v2` 和独立的 `dumb_clap_rooms_v2` 数据表，旧 `friend-room` 保留用于旧版房间。函数使用服务角色读写私有数据表，浏览器只持有项目公开的匿名密钥；双方身份标识经过哈希处理，未亮招前不会返回对方选择。免费 Supabase 项目即可承载两人对战。

1. 在 Supabase 创建免费项目，在 SQL Editor 执行 [supabase/schema-v2.sql](supabase/schema-v2.sql)，创建 v2 房间表并禁止匿名客户端直接读写。
2. 安装并登录 Supabase CLI，部署已打包的 v2 函数：

   ```bash
   npx supabase functions deploy friend-room-v2 --project-ref <项目参考 ID>
   ```

3. 在 Supabase「Project Settings → API」取得 Project URL 和公开的 anon / publishable key，连同 `friend-room-v2` 一起填入 [web/src/online-config.js](web/src/online-config.js)。服务角色密钥只由函数环境自动使用，不要写入此文件。
4. 将 `web/index.html`、`web/src`、`web/assets` 和根目录 `assets` 按目录结构发布到静态托管。网页检测到有效配置后会自动启用云端好友房，房号和邀请链接在不同网络间通用。
5. 修改函数源文件 [supabase/friend-room-v2.js](supabase/friend-room-v2.js) 后，重新生成部署入口：

   ```bash
   npx esbuild supabase/friend-room-v2.js --bundle --format=esm --platform=neutral --target=es2022 --external:npm:@supabase/supabase-js@2 --outfile=supabase/functions/friend-room-v2/index.js
   ```

使用 `node --test web/tests/*.test.cjs` 验证六英雄规则与云端房间。具备 Playwright 和 Chrome 时，用 `node web/tests/online.cjs` 验证静态客户端和模拟 Supabase 的双窗口对战。

- 双方各自选人并准备，倒数 3 秒后开始。好友房第一、二拍各 1.5 秒，可以改选。
- 如果两人都已选招，第二拍结束就亮招。否则锁定已选招式，最多再等 3 秒，另一方补选后立刻亮招。超时自动蓄能。
- 对战期间在同一窗口刷新可恢复席位，回合计时继续。连续失联 15 秒判负。结算后可以换英雄再战。
- 双方都在自己的屏幕左下角，手机点技能，电脑使用同一套快捷键。服务器只在结算时公开双方出招。

![螳螂战士向熊战士的护盾挥出双镰](docs/mantis-duel.png)

## 战斗回放

人机和好友对局结算后点击「观看回放」。拖动进度条或点上一回合、下一回合定位，可以暂停、重新播放或选 0.5×、1×、2×。电脑可用空格暂停或继续、左右键跳回合、Esc 退出。准备再战后请先取消准备再看回放。

回放保留本局英雄和已经亮出的招式，由 [回放模块](src/replay.js) 调用战斗规则重建。好友房在设备上暂存本局记录，刷新重连后可接着记录。若掉线错过了部分亮招，结算页会标出「片段回放」。新对局或离开房间后不提供历史回放。

## 选择英雄

点左侧头像选自己。人机模式可以点右侧头像指定电脑的英雄。开局每人 3 点生命；螳螂战士和敖饼 1 点能量，其他英雄 0 点能量。

**敖饼**开局有 1 点能量，用「海汐」替代破防。海汐花 1 点能量，遇到防御就扣对手 1 血，遇到蓄能就夺走对方这回合新蓄的 1 点能量，遇到普攻则双方抵消。海汐会输给蜂刺和破防，两道海汐相遇也会抵消，可以连续使用。详见[敖饼的玩法与美术](docs/aobing.md)。

![海汐迎向熊战士的护盾](docs/aobing-duel.png)

**海洞**以「洞」替代破防，开局 0 点能量，每局前两次洞免费，之后仍可消耗 1 点能量继续使用。洞吸收本次攻击伤害；若对方使用普攻、蜂刺、破防或海汐，返还实际消耗并额外获得 1 点能量，即净增加 1 点。吸收破防、海汐或熊战士普攻时，还会对攻击者造成 1 点反击伤害；破防反击额外获得 1 点能量，海汐反击只返还洞的实际消耗、不额外回能。蜂刺被洞吸收会返还，但不累计蜂毒反噬次数。当前使用蓝色边黑洞作为占位形象。

**螳螂战士**开局有 1 点能量，靠「双镰」把每次破防的消耗降到 2 点。开局再蓄能一次就能出招，中间可以穿插防御。双镰和其他英雄的破防同级，遇到熊战士同时破防，熊战士获胜。

**蜂王**每局额外获得两次蜂刺，开局就能用。每次消耗一枚蜂刺，不扣能量；蜂刺被防住时会返还本次消耗。蜂刺与普通攻击同级。如果两次蜂刺都被对方用防御挡住，蜂王会中毒身亡；被洞吸收不累计反噬次数。中间穿插其他招式不重置格挡记录。蜂刺与攻击对消、输给强攻或被破防压制都不算被挡。

**熊战士**在同级攻击对撞时发动强攻，扣对手 1 点生命。普攻对蜂刺、普攻对普攻、破防对破防都能触发。强攻无法让普攻击败破防。两只熊的同级攻击互相抵消。

## 出招

| 按键 | 技能 | 效果 |
| --- | --- | --- |
| A | 蓄能 | 获得 1 点能量，无上限。被击中也能蓄能。 |
| S | 防御 | 挡住普攻和蜂刺，可连续使用。 |
| D | 攻击 | 消耗 1 点能量，命中扣 1 点生命。 |
| F | 海汐 | 敖饼专属，耗 1 点能量，克制防御和蓄能，与普攻抵消，输给蜂刺和破防，可连续使用。 |
| F | 洞 | 海洞专属，前两次免费，之后耗 1 点能量；吸收攻击并回能，破防、海汐和熊普攻会反击；破防额外回能，海汐只返还。 |
| F | 破防 | 螳螂消耗 2 点能量，蜂王和熊战士消耗 3 点。击穿防御，压过普攻和蜂刺，命中扣 1 点生命。 |
| Q | 蜂刺 | 蜂王专属，每局两次，被防住会返还；两次被防会反噬，被洞吸收不累计反噬。 |

## 微信小游戏工程

[wechat](wechat) 目录包含微信开发者工具工程。网页版、离线文件和小游戏都用同一套 [游戏逻辑](src/mini.js)、[画面及触控布局](src/mini-view.js)、[场景](src/arena.js)、[音效](src/audio.js)、[回放](src/replay.js) 和[战斗规则](src/duel.js)。[浏览器入口](src/web-host.js) 和[微信入口](wechat/game/game.js) 处理各平台的图片、输入、存储和联网接口。直接打开网页或离线文件可人机练习，启动本地服务后可创建浏览器好友房。

从仓库重新构建时，先让 Node.js 能加载 `sharp`，然后运行 `node scripts/wechat.cjs`。脚本把十三张图片压缩为 PNG 和 JPEG，嵌入微信客户端，并拷贝共享源码。导入 [wechat/project.config.json](wechat/project.config.json) 所在目录。未提供本机配置时使用游客模式，模拟器可连接电脑上的 `node scripts/play.cjs`，与本机浏览器配对。

配置小游戏 AppID 和关联的云环境后，模拟器和手机都使用 [friendRoom 云函数](wechat/cloudfunctions/friendRoom/index.js)。可在「工具 → 多账号调试」里选择一个内置虚拟测试号验证双端对战。详见[微信好友体验版接入与验证](docs/wechat.md)。

## 开发与验证

- [src/room.js](src/room.js) 管理房间、选招期限、结果与重连。[scripts/play.cjs](scripts/play.cjs) 默认只监听本机 8736 端口，加上 `--lan` 时使用 8737 端口，同时监听本机与一个局域网地址。二维码采用本地打包的 [uqr 0.1.3](scripts/vendor/uqr.LICENSE)。
- 用 `node scripts/build.cjs` 重新生成独立的单人版。美术详见[螳螂战士](docs/mantis.md)和[蜂王、熊战士与场地](docs/heroes.md)。
- 用 `node scripts/balance.cjs --games=10000 --mode=all` 运行双端胜率、五类策略和混合策略评估；加 `--json` 可输出结构化结果。
- 构建微信工程后，用 `node --test tests/balance.test.js tests/duel.test.js tests/heroes.test.js tests/replay.test.js tests/rooms.test.js tests/cloud.test.js tests/supabase.test.js` 运行胜率评估器、规则、回放、房间和模拟云端测试。
- 具备 Playwright 和 Chrome 时，运行 `node tests/friends.cjs` 检查双窗口对战，`node tests/online.cjs` 检查 Supabase 静态客户端，`node tests/browser.cjs "dumb clap.html"` 检查离线版，`node tests/wechat.cjs` 检查微信入口的浏览器模拟环境。模拟测试不覆盖真实微信客户端与云服务。

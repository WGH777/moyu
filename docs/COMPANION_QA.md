# 团团的海湾 · 集中验收

分支 `feature/tuantuan-layered-response` · [草稿 PR #4](https://github.com/WGH777/moyu/pull/4)

## 2026-12-15 · 喂食后的小铃铛

基于 [2c6e050](https://github.com/WGH777/moyu/commit/2c6e0502376392be0a3b827b8707c3d1d2690a9a)。在原有待机时段里增加一段三秒无声动作。沿用原画和表情系统，小铃铛上的高光由组件自行绘制。没有引入外部素材、依赖、网络请求、存档字段或新权限。

### 如何复查

1. 关闭「减少动态」，在喂食冷却结束后点「喂食」。让页面保持可见，指针停在按钮上。记下喂完后的亲密度。
2. 约 42 秒后看团团的眼神先向下，再看它低头、展开胸鳍。铃铛闪一次，团团眨眼、脸红、移开视线，约第 45 秒回到待机。小动作期间不应有新台词、铃声或亲密度奖励。
3. 下一次成功喂食后，在低头时轻抚。团团应立即回应，松手后不补演。再单独检查暂停和切后台时能保留剩余时间，开启「减少动态」时不演。

### 验证记录

| 检查 | 结果及边界 |
| --- | --- |
| Chrome 本地离线版 | 页面保持前台，按实际时间观察一轮。喂食让亲密度从 5/20 升至 8/20。约 42 秒后页面出现找铃铛动作及高光图层，随后回到普通待机。动作中和结束时都无气泡台词，进度仍为 8/20。 |
| 分层画面 | 临时检查页使用实际角色组件，按模拟时间取 380、820、1330、1660、2220、2950 毫秒六个姿势。金橘、樱雪、青瓷共 18 个定格，抽查视线、鳍根和高光位置，未见明显错位。定格检查不代表连续播放帧率。 |
| 自动化 | Linux、Node 24.24.0、pnpm 11.25.0。90 项通过，其中新增 10 项。类型检查、Web 构建和离线单文件构建通过。 |
| 模拟范围 | 30、60、90、120、144 Hz 下的动作顺序与高光次数，六个时点切入轻抚。另覆盖暂停、隐藏、倾听、小憩、减少动态、喂食冷却、升级、存档写入次数、滑停与恢复、画线和靠岸。 |
| 待验证 | Windows 10 和 11 原生小窗、实际帧率、资源占用与长时间使用感受。没有运行 Windows CI 或发布试玩版。 |

### 相对 2c6e050 的改动文件

- 进食与待机由 `src/App.vue`、`src/pet/life.ts`、`src/pet/useCompanion.ts` 协作。
- 眼神、表情与高光在 `src/pet/FaceLayer.vue`、`src/pet/choreography.ts`、`src/components/experiments/TuantuanIdlePreview.vue`。
- 滑停在 `src/pet/swimming.ts` 和 `src/pet/useSwimming.ts`。
- 回归用例在 `tests/choreography.test.mjs`、`tests/company.test.mjs`、`tests/swimming.test.mjs`。
- 使用说明、验收与计划见 `README.md`、`docs/COMPANION_QA.md`、`docs/plans/COMPANION_DIRECTION.md`。

## 2026-12-15 · 安静待机与游姿

基于 [51b346b](https://github.com/WGH777/moyu/commit/51b346b7843dd6befba20d31a802a493bc7fb1d5)。[后续开发指南](plans/COMPANION_DIRECTION.md)区分当前实现、下阶段方案和需要实机验证的部分。

| 检查 | 结果及边界 |
| --- | --- |
| 自动化 | Linux、Node 24.24.0、pnpm 11.25.0。80 项通过。类型检查、Web 构建和离线单文件构建通过。 |
| 待机和倾听 | 模拟 5 分钟无输入，只有一段表情组合，然后犯困、打哈欠、睡着。没有自动台词或存档写入。覆盖四种互动后的表情、主动打断、隐藏、失焦、暂停、减少动态、靠近停留、问候间隔和未受邀请时不出主意。 |
| 巡游 | 检查收尾后仍向前滑、转弯用鳍、到达目标时减速、按住停留、重新出发和边界。修复了按住期间就扣除松手后停留时间的问题。桌面小窗不自动移动。 |
| Chrome 开发检查 | 390×824、320×620、340×390 的本地页面。启动无台词。小窗鼠标靠近出现问候，短时间再次靠近没有重复，进度不变。窄屏 Web 点游泳、观察移动并靠岸。最后一次时间采样修正后，复查了 320 宽页面的起游、巡游位置和靠岸后恢复。 |
| 未测 | Windows 10 / 11 原生渲染、实体输入法、透明区、焦点、跨屏、长期资源开销、实际帧率和主观自然度。没有发布试玩版或运行 Windows CI。 |

### 轨迹一致性

在 `tests/swimming.test.mjs` 使用 1363×656 CSS 像素海湾、430 像素鱼身、初始偏移为零的固定输入。以 120 Hz 模拟轨迹为参考，连续 80 秒，每秒比较一次位置。下表为 80 个采样点中最大的平面距离。可在项目根目录运行 `pnpm.cmd test` 复查小于 1 CSS 像素的回归条件。

| 模拟输入节奏 | 最大位置差（CSS 像素） |
| --- | ---: |
| 90 Hz | 0.312 |
| 144 Hz | 0.156 |
| 165 Hz | 0.255 |
| 16、17、10、22、15、25、7 毫秒循环 | 0.131 |
| 18、33、44、17、9、18 毫秒循环 | 0.173 |

本轮新巡游算法的开发初稿在 90 Hz 对照下曾达到 85.574 像素。复查发现，推进力跨过阈值时突然切换阻力，不同采样时刻会累积偏差。改为在每个小时间段中点取样、阻力连续变化、用前后速度均值推进。这是同一路径的模拟一致性检查，无法说明两次采样之间的最大差异，也没有测量屏幕掉帧、功耗或 CPU。

### 相对 51b346b 的改动文件

- 角色与交互涉及 `src/App.vue`、`src/components/experiments/TuantuanIdlePreview.vue`、`src/pet/life.ts`、`src/pet/useCompanion.ts`、`src/pet/swimming.ts` 和 `src/pet/listeningWords.ts`。
- 测试涉及 `tests/company.test.mjs`、`tests/life.test.mjs`、`tests/swimming.test.mjs` 和 `tests/listening.test.mjs`。
- 文档涉及 `README.md`、`docs/COMPANION_QA.md`、`docs/plans/COMPANION_DIRECTION.md` 和 `docs/security/reviews/tuantuan-companion.md`。

## 2026-12-15 · 拥抱与对话收起

基于 [a69bdec](https://github.com/WGH777/moyu/commit/a69bdec279c2ed4431aae270173b4da77ed3e9b6)。[对话收起](https://github.com/WGH777/moyu/commit/088e50217f586030b8594b9afa667976cefe83bb) 独立提交。以下为开发检查。

| 环境 | 结果和范围 |
| --- | --- |
| Linux、Node 24.24.0、pnpm 11.25.0 | 对话收起后 65 项测试通过，加入拥抱后 72 项通过。类型检查、Web 与离线构建、差异格式检查通过。 |
| 自动化 | 覆盖失焦、切换窗口、按键重复、模拟选词、否定和改口、只听不追问、安静拥抱与松开、无奖励和存档。模拟闭眼后的连续 600 帧检查脸部重绘条件，未测 CPU 或实际帧率。 |
| Chrome 本地 HTTP | 在 390×824、320×620 和 340×390 的页面中抽查界面。核查面试话题、只听、换行、Esc、切换焦点后手动恢复、安静拥抱、松开和结束后重开。修正右胸鳍根部遮罩后，另复查金橘在 390 宽度展开和合鳍的画面。 |
| 待实测 | Windows 10 与 11 原生拖动、透明区域、焦点、小窗切换、中文输入法、实体触屏、长时间资源开销。Linux 环境无法执行 Windows 实机验收。未运行 Windows CI。 |

本次改动包括以下文件。

- 页面与角色涉及 `src/App.vue`、`src/components/experiments/TuantuanIdlePreview.vue`、`src/pet/FaceLayer.vue`、`src/pet/choreography.ts`、`src/pet/closedFace.ts`、`src/pet/shore.css`。
- 陪伴涉及 `src/pet/ListeningPanel.vue`、`src/pet/conversationCues.ts`、`src/pet/listening.ts`、`src/pet/listeningWords.ts`、`src/pet/listeningMotion.ts`、`src/pet/useCompanion.ts`、`src/pet/useConversationPrivacy.ts`。
- 测试和记录涉及 `tests/company.test.mjs`、`tests/conversationPrivacy.test.mjs`、`tests/embrace.test.mjs`、`README.md`、`docs/COMPANION_QA.md` 和 `docs/security/reviews/tuantuan-companion.md`。

## 2026-12-15 · 本地陪伴、游泳和配色

基于 [b408902](https://github.com/WGH777/moyu/commit/b408902527b991333882e00c08796db8b364b1d2)。[游泳和长抚摸](https://github.com/WGH777/moyu/commit/c530f9b2fcdfac7573889ca5445cd0efa26a0ee4) 独立提交。本节记录开发检查，未发布新体验版。此前的实测记录仅适用于各自版本。

| 检查 | 结果和范围 |
| --- | --- |
| Linux、Node 24.24.0、pnpm 11.25.0 | 61 项测试通过，原有 32 项，新增 29 项。类型检查、Vite 标准构建、离线单文件构建通过。 |
| 对话规则和动作 | 覆盖情绪转折、否定、情境和偏好、纠正、静默、明显危险表达的优先级、5 个故事与 10 个结局、点头、减少动态及结束后的 24 秒。用例通过无法推算真实用户的识别准确率。 |
| 存档隔离 | 在测试宿主中挂载 Vue，观察实际写入调用。倾听、静默、退出未写入存档或奖励。随后喂食只写回原有字段。模拟暂停和隐藏后恢复，静默时间未被扣除，轻抚可立即接管。 |
| 动作和配色 | 模拟 30、60、120 Hz 输入、转向、命中、画圈、长路径压缩、重播与中断、长抚摸和颜色映射。未测实际设备帧率。 |
| Chrome 本地 HTTP | 390×824、320×620、340×390 三种布局，包含标准构建和单文件。切换两种新配色，复查窄屏名称不换行。喂食后问候触发鱼粮故事，空闲触发海螺故事。选结局后能继续输入。 |
| Chrome 对话 | 改回第一版 → 吐槽 → 想哭时切到安慰。另测只听、改选吐槽、纠正猜测、还是难受、好些了、安静陪伴与恢复。结束后重开无上次回复。聊天中亲密度保持不变。 |
| 待验证 | Windows 原生窗口、拖动与输入焦点、实体触屏与中文输入法、软键盘、长时间 CPU 和内存、电量、实际帧率及不同显示缩放。当前 Linux 环境没有 Windows 编译工具链。未启动 Windows CI。 |

### 本轮改动文件

- 页面与交互涉及 `index.html`、`src/App.vue`、`src/pet/Glyph.vue`、`src/pet/shore.css`、`src/pet/interaction.ts`、`src/pet/useCompanion.ts`。
- 表情与外观涉及 `src/components/experiments/TuantuanIdlePreview.vue`、`src/components/experiments/layeredMotion.ts`、`src/pet/choreography.ts`、`src/pet/coats.ts`。
- 倾听与故事涉及 `src/pet/ListeningPanel.vue`、`src/pet/listening.ts`、`src/pet/listeningWords.ts`、`src/pet/listeningMotion.ts`、`src/pet/bayStories.ts`。
- 游泳涉及 `src/pet/Pearls.vue`、`src/pet/swimming.ts`、`src/pet/useSwimming.ts`、`src/pet/swimTrail.ts`。
- 测试涉及 `tests/listening.test.mjs`、`tests/company.test.mjs`、`tests/bayStories.test.mjs`、`tests/coats.test.mjs`、`tests/swimming.test.mjs`。
- 记录涉及 `README.md`、`docs/COMPANION_QA.md`、`docs/security/reviews/tuantuan-companion.md`、`docs/plans/COMPANION_DIRECTION.md`。

## 2026-12-14 · 此前的开发检查

本轮在鱼鳍修复提交 `8ca2f921c42d5818456415bb2fc81418e4bbe218` 上开发。原网页入口保留在开发模式的 `?lab`。以下为开发检查，用户总验收待进行。

## Windows 鼠标拖动中断与恢复

基于 [22eb668](https://github.com/WGH777/moyu/commit/22eb6680d4f1b53425487a742c612dc35f71a727)。原生鼠标按下后，由同一个处理器决定轻点或移动窗口。交给系统拖动前即释放捕获并清理监听，避免窗口没有收到松手事件时阻塞下一次操作。Web 仍由页面内手势处理。没有更改窗口权限、锁文件、工作流或自动发布设置。

- Linux、Node 24.24.0 下 32 项自动化测试通过。新增 6 项使用模拟事件检查 6 像素边界、没有松手事件、失焦及取消、控件排除、初始化失败、原生调用失败与重试。类型检查、标准 Web 构建、离线构建通过。
- Windows 实机待测。模拟测试没有打开系统窗口。记录提交、Windows 版本、WebView2、显示缩放和实际结果。

1. 左键轻点鱼身，确认回应一次。按住并移动超过 6 像素，确认移动的是桌宠窗口，拖动没有增加亲密度。
2. 放开后再次轻点，确认立即回应。连续拖动多次，确认每次都能重新拖起。
3. 按住鱼身尚未拖动时切换应用，再回来轻点。随后试用暂停、设置与置顶，确认按钮不会带动窗口。
4. 有多台显示器时，分别在不同缩放比例和跨屏移动时检查。透明区域能否透传点击单独记录。

## 鱼鳍形变和手势复查

基于 [b868174](https://github.com/WGH777/moyu/commit/b868174fb5fb21338cf792ee6658fc41fa18158c) 增加尾鳍和两侧胸鳍的延迟弯曲、靠近时的视线、三次进食动作，以及前台播放计时。原始位图、存档键、依赖、原生权限和工作流未改。回退时可独立检出上述基线对照。

- Node 24.24.0 自动化 26 项通过，包括 7 项新增测试，覆盖轻点、长按、持续滑动、暂停计时与奖励冷却、视线和抚摸的区别、鳍根约束和鳍尖延迟、三次咀嚼。类型检查、Web 构建、离线构建和差异格式检查通过。
- Chrome 预览检查了鼠标拖动、喂食升级、刷新后读取存档和暂停续播。选择大笑后暂停，超过通常显示时长再继续，仍能看到大笑和对应台词，随后恢复待机。单文件经本地 HTTP 加载，确认可启动和小憩。
- 390×824 预览使用合成触摸事件。轻微抖动后按住约 540 毫秒再拖，位移为 25、70 像素，进度保持 0/20。接着轻划，位移为 0、0，进度升至 1/20。测试页固定事件目标，未覆盖真实触摸屏的指针捕获、系统手势或长按菜单。
- 真机复查时，轻划超过一秒再换向，观察胸鳍和尾尖随后转向。长按半秒再拖，确认没有抚摸加分。试试暂停后继续、切后台返回和减少动态。Windows 需另验原生拖动、置顶与透明窗口。新弯曲绘制的实际开销、帧率和电量影响均未测。

## 连续动作复查

在 `c0c1b6f10574765bf4516e5d1fcef905fceb46cd` 上更新了动作。参考团团精灵表的节奏以及情绪拆解图的姿势。每次显示前单独计算眼睑、嘴型、重心和各鳍的位置，中途切换保留当前姿势与速度。动画不再按固定 30 Hz 抽帧。

- Node 24.24.0 下 `pnpm test` 共 19 项通过，含下表的原 12 项。新增检查覆盖 16 种表情中途打断、眨眼、入睡与唤醒、错峰摆鳍、持续抚摸、减少动态与跳帧。30、60、120 Hz 仅为模拟输入。
- `pnpm run build` 和 `pnpm run offline` 通过，含 TypeScript 检查。Chrome 标准页面与 390×824 窄屏预览抽查了摸摸、暂停和继续、入睡与唤醒、星星眼及委屈，观察到眼睑、嘴型的中间姿势。
- 预览环境中的动画回调间隔不稳定，独立空白页移动色块也有约 600 毫秒的间隔。该环境无法判定手机流畅度。尚未测量实体手机、Windows 原生或资源占用。
- 复查时先轻划鱼身并连续往返 10 秒，再松手。点「小憩」，等团团垂眼、打哈欠、闭嘴，再点「唤醒」。重复一次，在哈欠中途切到「疑惑」，观察眼睛逐渐睁开、鱼尾持续摆动。保留系统减少动态时的静态展示。

## 前一版已执行

| 环境 | 检查 | 结果 |
| --- | --- | --- |
| Linux、Node 24.24.0、pnpm 11.25.0 | 类型检查、Vite 标准构建、离线构建 | 通过 |
| Node 自动化 | 采样间隔、模拟连续 10 秒抚摸、拖动断流、快扫、表情、眨眼、困倦、透明度边界、拖动边界、奖励、存档及权限配置 | 12 项通过 |
| Chrome | 本地 HTTP 打开单文件，点击、拖动、归位、摸摸、暂停、喂食和冷却、五颗泡泡、小憩唤醒、逐一选择 16 种表情、音效开关 | 操作与页面反馈通过，未评价实际音质 |
| Chrome | 修改昵称、主题、鱼色与大小后刷新，打开小窗互动，通过按钮返回以及直接关闭小窗 | 进度保留，能继续互动 |
| Chrome 窄屏 | 390×824、320×620、340×390 布局预览 | 已检查，未用实体触摸屏测试 |
| Tauri | 对照随仓库 CLI 提供的 JSON Schema 检查窗口配置 | 通过，仅覆盖配置格式 |
| Windows 构建 | 在 Linux 上尝试 x64 MSVC 目标，Cargo 元数据命令缺失 | 阻塞，未生成 EXE |
| GitHub Actions | 手动工作流保留原有 HOLD | 未触发 |

## 总验收建议

1. **Web** 在实际电脑上下载并打开离线 HTML，断网刷新。试慢划、快扫、上下移动和连续往返 10 秒。观察鳍根、鱼尾和眼睛，确认停手能收势，鱼身透明角落不计抚摸。确认按住拖动时不给抚摸奖励。
2. **Web** 再试一次改名、喂食、泡泡、睡醒和小窗往返。静置约 92 秒检查自然入睡。打开减少动态，应保留静态操作和表情选择。用手机检查抚摸与长按拖动的区别。
3. **Windows 原生** 用相同提交的 EXE 记录 Windows 版本、WebView2、分辨率、缩放。检查透明、无边框、无阴影、启动焦点、按住移动超过 6 像素后拖动、松手恢复抚摸、按钮不拖动、置顶切换、关闭退出。对照桌面图标，单独记录透明区域是否拦截点击。
4. **性能** 分别记录静置、持续抚摸、后台三种状态的测量工具、窗口时长、CPU、内存及帧时间。未实测均填「未测」。浏览器结果不能替代 Windows 原生结果。

| 平台 | 提交 SHA | 系统与缩放 | 操作 | 实际结果 | 截图或录屏 |
| --- | --- | --- | --- | --- | --- |
| Web | 待填 | 待填 | 总验收 | 待确认 | 待填 |
| Windows 10 | 待填 | 待填 | 桌宠 | 待实测 | 待填 |
| Windows 11 | 待填 | 待填 | 桌宠 | 待实测 | 待填 |

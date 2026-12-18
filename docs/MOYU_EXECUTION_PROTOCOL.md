# 摸鱼开发执行协议

按改动选择下列检查。常用规则和权限见[根目录约定](../AGENTS.md)。本协议用于复核具体任务，不能批准提交、发布、安装、联网或改变安全策略。

## 确认交付条件

先用一句话说明用户能观察到的变化，保留哪些现有行为，以及用什么证据判定。简单修改直接做。长任务记录已完成项、待验证项和受阻原因，中断后核对分支、改动及证据是否仍适用。

- **可自行决定**　局部实现、命名、测试样例、在已批准的范围内调整动作参数。优先复用已验证的实现。
- **需要确认**　改变产品语义、离线边界、数据留存、原生权限或验收目标。遇到相互矛盾的有效要求，说明具体冲突，先完成不依赖该决定的工作。
- **遵守授权条件**　核对授权涵盖的操作、目标分支或 PR 及验收条件。若约定 Web 验收后才可合并，浏览器无法打开时保留 PR。跳过 Windows 实机只影响 Windows 这一项。

## 从改动找到验证路径

| 改动 | 从哪里查 | 怎样判断 |
| --- | --- | --- |
| 抚摸、转向、鱼鳍 | [手势](../src/pet/interaction.ts)、[运动](../src/components/experiments/layeredMotion.ts)、[动作编排](../src/pet/choreography.ts) | 对比同一路径的慢抚和快扫，往返 10 秒，换向不断触，停手平滑收势。拖动不计抚摸。 |
| 待机、情绪、休眠 | [陪伴状态](../src/pet/useCompanion.ts)、[分层绘制](../src/components/experiments/TuantuanIdlePreview.vue) | 遮住台词检查视线和胸鳍。试抚摸打断、暂停、后台恢复、减少动态，确认没有多发奖励或补演。 |
| 「说说」与隐私 | [输入面板](../src/pet/ListeningPanel.vue)、[本地回应](../src/pet/listening.ts)、[隐私处理](../src/pet/useConversationPrivacy.ts) | 用虚构文本检查中文选词、失焦收起、主动恢复和结束清除。输入原文不写存档、日志或网络。 |
| 桌宠交互 | [拖动会话](../src/composables/windowDragSession.ts)、[窗口区域](../src-tauri/src/window_region.rs)、[权限](../src-tauri/capabilities/default.json) | 复查点击与拖动分界、失焦取消、置顶、透明区域和异常恢复。每个目标系统分别记录焦点、桌面点击与缩放。 |
| 外部资源或构建流程 | [安全规范](security/EXTERNAL_RESOURCE_POLICY.md)、[审查模板](security/RESOURCE_REVIEW_TEMPLATE.md)、[Windows 工作流](../.github/workflows/windows-build-smoke.yml) | 先审查再引入。分别列已确认事实、待验证风险和未查部分，附来源、日期及证据。核对工作流的固定提交与 HOLD，不能把历史构建当作当前版本。 |

**资源审查**　优先复用现有实现。分别核实代码、角色美术、动画与音效的授权。新依赖需说明必要性、替代方案、固定版本、锁文件、传递依赖、安装脚本、漏洞、包体和性能影响、Windows 与 Tauri 兼容性及回退方法。将记录放到 [reviews](security/reviews/) 下，扫描无告警不能代替批准。

## 常用验证

在仓库根目录使用已批准的依赖与工具。下表为 Windows PowerShell 命令，其他环境把 `pnpm.cmd` 换成 `pnpm`。先看当前 [package.json](../package.json) 和[构建说明](../README.md)。

| 适用范围 | 命令或检查 | 成功依据 |
| --- | --- | --- |
| 文档 | 核对相对链接、脚本名、适用阶段、权限和验收条件 | 路径与脚本存在，示例不产生新授权。 |
| 前端逻辑或界面 | `pnpm.cmd test`，随后 `pnpm.cmd run build` | 测试无失败，`vue-tsc --noEmit` 与 Vite 构建成功。 |
| 离线交付 | 标准构建后执行 `pnpm.cmd run offline` | 生成 `dist/moyu.html`。Web 验收还要在真实浏览器打开成品并断网复查。再跑标准构建会清空该目录。 |
| Rust 改动 | `cargo fmt --manifest-path src-tauri/Cargo.toml -- --check` 和 `cargo check --locked --manifest-path src-tauri/Cargo.toml` | 格式与当前目标检查成功。Windows 条件编译代码仍须用对应目标验证。 |
| 已授权的 Windows 构建 | 完整工具链下执行 `pnpm.cmd run windows` | 生成 x64 EXE。构建、运行、安装和发布分别记录。 |
| 所有修改 | `git status -sb`、`git diff --check`、`git diff --cached --check` | 复核已暂存及未暂存差异，逐项检查未跟踪文件。保留无关改动。 |

## 怎样记录结果

- **自动化和模拟**　说明检查对象和结果。模拟窗口事件只能说明代码如何处理该事件。动画可逐帧看鳍根、尾尖和目光过渡，记录发生跳变的时间点。离屏画面不能验证真实点击。
- **浏览器和原生**　按[集中验收](COMPANION_QA.md)记录版本、环境、操作和现象。Windows 10 与 11 分开写。记录性能时附测量工具、构建类型、采样时长、CPU、内存与帧时间。
- **人工体验**　首版主观体验按[产品计划](plans/COMPANION_DIRECTION.md)集中验收。用户是否看懂表情、是否被打扰由实际体验者判断。保留任务指定的额外验收条件。
- **复测和交接**　能复现就先修本次引入的问题，再重跑受影响的检查。改变方法仍无法完成时，说明缺什么、影响哪一项及最小补测步骤。沿用历史证据时标出版本，不改写为本轮实测。

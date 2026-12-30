# 工作区体检 · DSH Workspace doctor

为 DeepSeek Harness（DSH）桌面 / Web 界面增加一个「工作区体检」面板：自动读取当前 profile 的 DSH 工作区登记，发现文件夹重命名、移动、已进入回收站或路径失效，并给出可执行的修复或清理操作。

**English overview:** Workspace doctor adds a sidebar panel to DeepSeek Harness that scans the current profile's workspace registry, detects moved, renamed, missing, or recycled workspace folders, and offers one-click in-place relinking or record-only cleanup. It preserves workspace IDs, ordering, sessions, and custom titles; relinking migrates session working directories and keeps a hidden compatibility link at the old path. Automatic scans are configurable (hourly, every 6 hours, daily, weekly, or a custom whole number of hours, days, or calendar months). The plugin has no third-party runtime dependencies.

版本更新说明见 [CHANGELOG.md](CHANGELOG.md)。

## 功能

- **自动识别（频率可选）**：Host 半侧直接读取 `ctx.workspaceRegistry`，不是扫描某个固定目录。面板顶部有「自动扫描：…」按钮，可选 **每小时、每 6 小时、每天、每周**，或自定义 **数字 + 小时 / 天 / 月**（整数 1–9999；按日历月计算）。默认每天一次。到期前再次打开面板、重启或定时检查都直接返回 `last-scan.json` 缓存，不会重新扫描文件系统或回收站；到期后才真正重扫。手动点「重新扫描」以及更新 / 清理操作后的刷新不受间隔限制。
- **路径变动 → 原地更新并继续**：当工作区登记的文件夹不存在，但找到它移动 / 重命名后的位置时，提供「更新并继续」。如果 DSH 在新建会话时又把旧路径自动补建成了一个空目录，这个空目录会掩盖目录已被移走的事实；插件会把这种明显晚于工作区登记创建的空壳目录按路径变动的候选处理，找到可靠目标时同样标记为可更新。**不会新建另一个 DSH 工作区，也不会在桌面留下可见文件夹**：目标路径空闲时，直接把左侧栏原有工作区的路径改为新位置，保留同一个工作区 ID、原有排序和会话归属，侧栏条目随文件夹名更新；如果原工作区名字是自定义的，则保留自定义标题。DSH 0.3 会自动迁移旧会话记录的工作目录；DSH 0.4+ 由默认环境和旧路径的隐藏兼容联接把旧会话目录继续解析到新路径（桌面默认不显示该联接），不会重新打开或释放旧会话。
  - 优先使用目录身份（NTFS 文件索引 `dev + ino`）识别同一文件夹；插件运行过至少一次后会自动记住每个健康工作区的身份和顶层内容指纹（仅保存文件名的 SHA-256 截断值，不保存原始文件名）。因此**改名成完全无关的名字**也能在下次扫描时按同一文件身份找回，不依赖名称。
  - 首次运行前就已改名、没有历史身份时，会检查同一父目录的浅层子目录及已有 DSH 工作区，结合**目录创建时间与工作区登记时间**、名称（忽略编号 / 副本后缀、前缀、编辑距离）和内容指纹匹配。实测 DSH 创建工作区通常滞后于目录创建十几秒，所以创建时间相差不到 2 分钟且在同批候选中唯一时，会作为很强的“建议确认”信号；若同一时间窗内有多个候选，则只列提示、不自动采用。
  - 仅名称相似、且目标已是另一个 DSH 工作区的目录，只作为低可信提示，不会自动合并。
  - 找不到可靠候选时，可以用「选择其他位置…」调用 DSH 原生目录选择器手动指定。
- **已进回收站 / 路径失效 → 清理**：读取 Windows 回收站 `$I*` 元数据（仅元数据），比对原路径、删除时间及 `$R*` 负载是否仍存在。确认已进回收站的记录显示删除时间；没有有效回收站记录但目录确实不存在时显示「路径失效」。两种情况都可以「一键删除」失效的 DSH 工作区登记。
- **只动登记，不动文件**：清理调用 DSH 原生 `workspaceRegistry.delete()`，只移除 DSH 工作区登记，不删除目录、不还原或清空回收站、不删除会话日志；相关会话会变为未分组。
- **中文 / English** 界面，自动跟随 DSH 当前语言；仅使用 DSH 主题变量，适配明暗主题。

## 更新操作的准确语义

DSH 0.3.0-rc.2 的公开 `workspaceRegistry` API 没有修改路径的方法，且 `SessionHeader.cwd` 在创建后不可变。插件没有直接改写 `workspace.json`：在 DSH 0.3 上通过工作区实体的 `WorkspaceEntity.mutate()` 更新 `path`；在 DSH 0.4 上工作区不再直接持有路径，改为调用 `workspaceRegistry.environments.setResources()` 替换默认环境的主目录（保留其它目录资源），需要时再用 `Workspace.setTitle()` 更新标题。同时用目录联接保持旧会话可用：

1. 在旧路径创建一个指向新路径的**隐藏兼容目录联接**（Windows NTFS junction + `Hidden/System` 属性；其它系统为目录符号链接），不移动或复制任何文件。`attrib +H +S /L` 只作用于联接本身，不会隐藏真实目标目录。
2. 预检旧工作区的每个会话：其原始 `header.cwd` 经兼容联接解析后必须等于目标路径，且更新后仍能通过工作区成员校验；任一不满足就中止并移除联接，不改登记。
3. 目标路径没有被其他 DSH 工作区占用时：DSH 0.3 调用现有工作区实体的 `mutate()` 更新 `path` 与标题；DSH 0.4 通过 `environments.setResources()` 只替换环境资源列表的第一项（主目录），保留其余资源，若标题仍是旧文件夹名则调用 `setTitle()` 改为新文件夹名。工作区 ID、侧栏顺序、创建时间和原会话顺序全部保持不变；DSH 工作区 feed 会随即发布同一个工作区的 upsert，侧栏条目原地更新。
4. **工作目录迁移按 DSH 版本区分**。DSH 0.3 上对工作区内的每个旧会话调用 `workingDirectory.set(agent, 新路径)`，向 Session 日志追加 `workspace-root/change`；不在内存中的会话由插件临时 `agents.resume()` 打开、写入后立即 `dispose()`。DSH 0.4+ 的目录由工作区默认环境统一管理，插件只更新环境的目录资源，不再为改写 cwd 而恢复并释放旧会话：临时 `dispose()` 会让客户端收到会话移除事件、把旧会话从当前侧栏摘要里去掉；而且兼容联接建立后旧路径已解析到同一个物理目录，`workingDirectory.set()` 会按“同一目录”跳过写入。0.4+ 的会话继续通过隐藏兼容联接把旧的 `header.cwd` / 工作目录投影解析到新目录。
5. **保留隐藏兼容联接**。原因是 `SessionHeader.cwd` 不可变：DSH 0.3 的工作区注册表在重启时用原始 header cwd 的 `realpath` 校验成员关系，DSH 0.4+ 的会话仍按原 header.cwd 解析主目录；`dsh-invest` 等第三方插件也会按原始 header cwd 再通过 `workspaceRegistry.resolveByPath()` 归一到工作区路径。如果旧路径消失或被重建为独立目录，这些会话会被踢出工作区并掉进「未分组」，插件数据还可能重新写到旧路径。隐藏联接让旧路径始终解析到新路径，同时桌面 / 资源管理器默认不显示它。
6. 如果目标路径已经是**另一个**已登记 DSH 工作区：注册表不允许两个工作区使用相同规范路径，此时才走合并分支——移除失效的旧登记，把其会话并入已有目标工作区（DSH 0.3 还会迁移其工作目录），旧路径同样保留为隐藏兼容联接。

旧会话的不可变 `SessionHeader.cwd` 仍保留原路径；DSH 0.3 的 `workingDirectory` 投影以追加的 `workspace-root/change` 为准，DSH 0.4+ 则由默认环境和隐藏兼容联接共同把旧路径解析到新目录。若旧路径的父目录也丢失，或旧路径已被其他文件 / 非空独立目录占用，更新会安全中止并说明原因；如果旧路径只是 DSH 自动补建的空目录，更新时会先把该空目录移到同父目录下的临时备份，兼容联接创建或校验失败就把空目录原样移回，成功后再删除这个空备份。

## 检测规则

| 状态 | 条件 | 可用操作 |
|---|---|---|
| `ok` 正常 | 登记路径当前是存在的目录 | 无（可展开查看） |
| `changed` 可更新 | 找到同一目录的新位置（身份一致），或高可信的名称 / 内容候选，或唯一的目录创建时间特征 | 更新并继续、选择其他位置 |
| `recycled` 回收站中 | 路径不存在，回收站 `$I` 元数据原路径匹配、`$R` 负载仍在，且删除时间不早于工作区创建时间 / 上次健康快照 | 删除记录、选择其他位置 |
| `missing` 路径失效 | 路径不存在，无有效回收站证据，也没有可靠的自动候选 | 选择其他位置、删除记录；会列出低可信相似目录供参考 |

回收站中更早的同路径历史记录（例如同名目录以前删除过）不会作为当前证据，只显示数量。非 Windows 系统不做回收站判断。

## 安装

从 GitHub 安装：在 DSH 的 **插件 → 添加插件** 中填入
`github:Hefeizhang-doc/dsh-workspace-doctor`，或使用 CLI：

```powershell
dsh plugin add github:Hefeizhang-doc/dsh-workspace-doctor
```

桌面端可指定 profile：`dsh plugin --profile desktop add github:Hefeizhang-doc/dsh-workspace-doctor`。本地开发时，目录本身也可作为 `plugin_manager` 的 `install_bundle` 目标（绝对路径）。安装后插件清单中显示 **Workspace doctor / 工作区体检**，侧栏底部图标区出现入口。当前包声明 `engines.dsh: >=0.3.0-rc.2 <0.5.0`。

本包无第三方运行时依赖，不需要构建步骤。Host 入口为 `index.js`，浏览器入口为 `client.js`，通过 `window.__ModuleLoader__.load` 注册 `main` 与 `sidebar.panellist` 槽位。

## 权限与本地数据

- HTTP 接口固定为 `POST /workspace-doctor/api`，由 DSH WebServer 要求认证，并再次检查调用者为 `owner`（非本机所有者拒绝）。
- 插件状态位于 `$DSH_HOME/workspace-doctor/`（默认 `~/.dsh/workspace-doctor/`）：`state.json` 保存工作区快照（路径、标题、文件身份、顶层名称哈希）与隐藏兼容联接记录；`last-scan.json` 保存上次扫描缓存及下次自动扫描时间；`settings.json` 保存选择的自动扫描间隔。
- Host 只读访问工作区路径状态、回收站元数据；写操作只有：创建 / 隐藏 / 回滚移除由本插件创建的兼容目录联接、通过 DSH 工作区 API 写入路径 / 标题、在 DSH 0.3 上为旧会话写入 `workspace-root/change`、合并冲突时调用工作区登记 API。不会直接修改 `workspace.json`、profile 配置或会话日志文件（会话变更通过 DSH 的 Session / workingDirectory API 提交）。

## 已知限制

- 如果插件**首次运行之前**文件夹就已改名，且新目录已登记成另一个 DSH 工作区，插件只有名称信息，不会自动合并；请用「选择其他位置…」手动确认后更新。
- 原地更新兼容 DSH 0.3 的 `WorkspaceEntity.mutate()` 与 DSH 0.4+ 的 `environments.setResources()` / `Workspace.setTitle()`；插件会先做能力检测，缺失时中止并保持登记不变。以后升级 DSH 若再次改动工作区 / 环境结构，需要重新验证本插件。
- 跨磁盘移动会改变文件身份；首次运行前发生跨盘移动时依赖名称 / 内容指纹，若名称也完全无关则只能手动选择位置。
- 旧路径的父目录被一起改名 / 移动时无法在原路径创建联接，更新会中止；请先把父目录恢复到原位置（或手动建立等效联接）再试。
- DSH 0.3 上如果个别旧会话在写入工作目录事件时失败，旧路径兼容联接会保留作为回退；这类旧会话需要保留联接才能打开，直到迁移成功。DSH 0.4+ 不逐个改写旧会话的 cwd，兼容联接需要长期保留。
- 隐藏兼容联接默认不在资源管理器显示；如果开启了「显示隐藏的文件、文件夹和驱动器」仍可能看到它（半透明）。不要删除它或把旧路径重新建成独立文件夹，否则依赖旧路径的自动化任务（如 `dsh-invest`）会找不到工作区并入「未分组」。
- 不要递归删除兼容目录联接。插件回滚时只对仍指向目标同一文件身份的原路径调用非递归 `rmdir`，不会删除目标目录。
- Windows 回收站元数据格式由系统维护；遇到无权读取的其他用户 SID 或损坏的 `$I` 文件会跳过。

## 测试

```powershell
cd dsh-workspace-doctor
node --test test/doctor.test.mjs test/registry-04.test.mjs test/client-smoke.mjs
```

测试覆盖：真实目录改名后的身份识别与**原地更新**（工作区 ID、排序、会话顺序、默认标题跟随与自定义标题保留）、旧会话工作目录迁移与隐藏兼容联接保留、运行时不可用时的联接回退、自动扫描缓存与自定义小时 / 天 / 日历月间隔、非法间隔校验、设置持久化与重载、目标已是工作区时的合并、更新前目标预检、首次扫描前发生且名称完全无关的改名（创建时间特征）、多候选时间歧义保护、仅名称匹配的自动 / 提示边界、回收站证据与过期历史、只清理登记的删除保护、占用旧路径时的安全中止、`$I` v2 元数据解析，DSH 0.4 默认环境目录的扫描 / 原地更新 / 合并 / 清理 / 空壳目录识别 / 目录资源保留与回滚，以及客户端槽位注册、中文标签、问题卡片、删除弹窗安全默认焦点、原地更新确认文案、自动扫描频率弹窗和时间单位选项的静态渲染冒烟测试。

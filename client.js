window.__ModuleLoader__.load({
  id: '@local/dsh-workspace-doctor',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const NS = 'workspace-doctor'
    const PANEL_ID = 'workspace-doctor'
    const API_PATH = 'workspace-doctor/api'

    const zh = {
      nav: '工作区体检',
      title: '工作区体检',
      subtitle: '自动读取本机 DSH 工作区，发现路径变动、回收站记录与失效路径。',
      refresh: '重新扫描',
      scanning: '扫描中…',
      lastScanned: '上次扫描 {time}',
      noScanYet: '尚未扫描',
      statIssues: '待处理合计',
      statChanged: '可更新',
      statRecycled: '回收站中',
      statMissing: '路径失效',
      statHealthy: '正常',
      sectionChanged: '路径变动 · 可更新后继续使用',
      sectionDeleted: '已删除或路径失效',
      sectionHealthy: '访问正常的工作区',
      sessions: '{count} 个会话',
      pathOld: '原路径',
      pathNew: '建议的新路径',
      pathChosen: '所选路径',
      confidenceHigh: '高可信',
      confidenceMedium: '建议确认',
      confidenceLow: '仅相似，需手动确认',
      'reason.same-identity': '目录身份一致（同一文件夹被重命名或移动）',
      'reason.name-renamed-copy': '名称仅差编号或副本后缀',
      'reason.name-letter-case': '仅名称大小写不同',
      'reason.name-prefix': '名称前缀相同',
      'reason.name-similar': '名称相似',
      'reason.content-similar': '顶层内容相似',
      'reason.recently-changed': '修改时间接近',
      'reason.creation-time-match': '目录创建时间与工作区登记时间高度吻合（相差不到 2 分钟）',
      'reason.creation-time-near': '目录创建时间接近工作区登记时间',
      'reason.creation-time-ambiguous': '有多个目录的创建时间都很接近，需人工确认',
      updateContinue: '更新并继续',
      chooseLocation: '选择其他位置…',
      deleteRecord: '删除记录',
      oneClickDelete: '删除记录',
      targetExisting: '目标路径已有工作区「{title}」。更新后会合并会话并沿用该工作区。',
      targetNew: '将在新路径建立 DSH 工作区，并把旧会话迁入。',
      statusChanged: '可更新',
      statusRecycled: '已进回收站',
      statusMissing: '路径失效',
      statusHealthy: '正常',
      deletedAt: '回收站删除时间：{time}',
      recycleHistory: '另有 {count} 条同路径的旧回收记录未作为依据。',
      recycleUnsupported: '当前系统不支持读取回收站元数据，仅按路径是否存在判断。',
      missingDesc: '文件夹不存在，也没有有效的回收站记录。它可能已被移动、重命名、永久删除，或所在磁盘当前离线。',
      missingHints: '发现的相似目录（未自动采用）：',
      hintExisting: '已是另一个 DSH 工作区',
      bridgeNote: '已修复：旧路径保留隐藏兼容联接（桌面不显示）→ 新路径',
      footerNote: '扫描为只读，自动扫描按设定的间隔执行，到期前只读缓存。更新会原地更新工作区路径，并把旧会话的工作目录记录迁到新路径；旧路径保留为隐藏兼容联接，桌面不显示，供旧会话和依赖旧路径的工具继续使用。删除只移除 DSH 工作区登记，不删除真实文件、回收站内容或会话日志。',
      autoScanLabel: '自动扫描：{schedule}',
      autoScanTitle: '更改自动扫描频率',
      intervalHourly: '每小时',
      intervalEvery6Hours: '每 6 小时',
      intervalDaily: '每天',
      intervalWeekly: '每周',
      everyHours: '每 {value} 小时',
      everyDays: '每 {value} 天',
      everyMonths: '每 {value} 个月',
      scheduleTitle: '自动扫描频率',
      scheduleSubtitle: '选择工作区体检自动检查的间隔。到期前只读取缓存，不会扫描文件或回收站。',
      schedulePresetHour: '每小时（1 小时）',
      schedulePreset6Hours: '每 6 小时',
      schedulePresetDay: '每天（24 小时）',
      schedulePresetWeek: '每周（7 天）',
      scheduleCustom: '自定义',
      scheduleUnitHours: '小时',
      scheduleUnitDays: '天',
      scheduleUnitMonths: '月',
      scheduleCustomHint: '数字范围 1–9999；单位可选小时、天或月，按月时按日历月计算。',
      scheduleInvalid: '请输入 1–9999 的整数间隔。',
      scheduleSave: '保存频率',
      scheduleSaving: '正在保存…',
      toastScheduleSaved: '自动扫描频率已设为：{schedule}',
      'err.invalidScanInterval': '扫描间隔必须是 1–9999 的整数。',
      'err.invalidScanUnit': '扫描间隔单位只能是小时、天或月。',
      'err.settingsSaveFailed': '无法保存扫描频率设置。',
      errorTitle: '暂时无法读取工作区状态',
      errorRetry: '重试',
      noWorkspacesTitle: '还没有 DSH 工作区',
      noWorkspacesBody: '创建或打开一个工作区后，再回来扫描。',
      allOkTitle: '所有工作区都能正常访问',
      allOkBody: '没有发现需要更新的路径，也没有失效的 DSH 工作区记录。',
      loading: '正在扫描 DSH 工作区…',
      loadingHint: '读取工作区登记与回收站元数据',
      dialogUpdateTitle: '更新工作区位置？',
      dialogUpdateSubtitle: '将左侧栏中的工作区「{title}」重新连接到新路径。',
      dialogUpdateTargetExisting: '目标路径已有工作区「{title}」。确认后会合并到该工作区，并沿用目标工作区的标题。',
      dialogUpdateTargetNew: '不会新建 DSH 工作区。将直接把左侧栏中「{title}」这一项的路径更新到新位置，保留工作区身份、排序和会话；标题若仍是旧文件夹名，会同步改为「{newTitle}」。旧路径只保留隐藏的兼容联接，桌面不显示。',
      dialogUpdateStep1: '在旧路径创建指向新路径的兼容目录联接并设为隐藏（不复制、不移动文件）。',
      dialogUpdateStep2: '创建或复用新路径的 DSH 工作区，并把 {count} 个旧会话迁入。',
      dialogUpdateStep3: '让旧会话的工作目录记录指向目标路径；隐藏联接继续供旧会话和依赖旧路径的工具使用。',
      dialogMergeStep2: '复用目标路径已有的 DSH 工作区，并把 {count} 个旧会话迁入。',
      dialogInplaceStep1: '在旧路径创建指向新路径的兼容目录联接并设为隐藏（不复制、不移动文件）。',
      dialogInplaceStep2: '把左侧栏对应工作区的路径原地更新为新位置，保留工作区 ID、排序和 {count} 个会话。',
      dialogInplaceStep3: '让旧会话的工作目录记录也指向新路径；旧路径保留为隐藏兼容联接（桌面不显示），供旧会话与依赖旧路径的工具继续使用。标题若仍是旧文件夹名则同步改为「{newTitle}」，自定义标题保持不变。',
      dialogUpdateNote: '隐藏兼容联接用于兼容不可变的旧会话路径，桌面默认不显示。旧路径的父目录必须仍然存在；若旧路径已被其他文件或目录占用，会中止操作。',
      dialogUpdateConfirm: '确认更新',
      dialogUpdateWorking: '正在更新…',
      dialogRemoveTitle: '删除这条 DSH 工作区记录？',
      dialogRemoveSubtitle: '即将从 DSH 移除「{title}」。',
      dialogRemoveStep1: '只移除 DSH 工作区列表中的这条登记。',
      dialogRemoveStep2: '不删除任何真实文件，也不清空或修改回收站。',
      dialogRemoveStep3: '不删除会话日志；相关会话会显示为未分组。',
      dialogRemoveConfirm: '删除工作区记录',
      dialogRemoveWorking: '正在删除…',
      cancel: '取消',
      close: '关闭',
      toastUpdated: '已将「{title}」更新到新位置，迁移了 {count} 个会话。',
      toastUpdatedMerged: '已将「{oldTitle}」的 {count} 个会话合并到「{title}」。',
      toastRelinked: '已将工作区「{oldTitle}」原地重新连接到「{newTitle}」，保留了 {count} 个会话。',
      toastRelinkedBridge: '已将工作区「{oldTitle}」原地重新连接到「{newTitle}」，保留了 {count} 个会话；有 {failed} 个旧会话未能更新工作目录记录，隐藏兼容联接仍可使用。',
      toastRemoved: '已从 DSH 移除「{title}」的记录，文件与会话日志均已保留。',
      pickerError: '无法打开目录选择器：{error}',
      noticeClose: '关闭通知',
      'err.workspaceNotFound': 'DSH 工作区不存在或已被删除。',
      'err.workspaceHealthy': '该工作区的文件夹当前存在，已拒绝删除以避免误操作。',
      'err.oldPathExists': '旧路径目前仍被文件、目录或失效链接占用，无法原地更新。请先处理旧路径。',
      'err.oldParentMissing': '旧路径的父目录也不存在，无法创建兼容目录联接。请先把父目录恢复到原位置。',
      'err.targetNotFound': '所选的新位置不存在或无法访问。',
      'err.targetNotDirectory': '所选的新位置不是文件夹。',
      'err.targetCreateFailed': '无法在目标路径建立 DSH 工作区，请检查路径权限或目标是否已被占用。',
      'err.bridgeCreateFailed': '无法在旧路径创建兼容目录联接，请检查父目录权限。',
      'err.bridgeVerifyFailed': '兼容目录联接创建后校验失败，已尝试回滚。',
      'err.samePath': '新旧路径相同，无需更新。',
      'err.sessionPreflightFailed': '无法读取旧工作区的会话信息，更新已中止。',
      'err.sessionPathUnresolved': '旧会话的原工作目录仍无法解析，更新已中止。',
      'err.sessionPathMismatch': '旧会话的工作目录无法解析到所选新路径，更新已中止。',
      'err.targetInvalid': '目标工作区解析异常，更新已中止。',
      'err.oldDeleteFailed': '无法移除旧工作区登记，更新已中止。',
      'err.inplaceUnsupported': '当前 DSH 版本不支持原地更新工作区路径，未做任何修改。',
      'err.sessionIndexMismatch': '部分旧会话无法在更新路径后保留，已中止更新，未修改任何登记。',
      'err.inplaceUpdateFailed': '无法原地更新工作区路径，已尝试回滚兼容目录联接。',
      'err.previewFailed': '无法预检所选路径：{error}',
      'err.invalidPath': '新位置必须是绝对路径。',
      'err.invalidRequest': '请求缺少必要参数。',
      'err.unknownOperation': '不支持的操作。',
      'err.partialAttach': '工作区已指向新位置，但有 {failed} 个会话未能迁移；旧路径兼容联接已保留。',
      'err.generic': '操作失败：{error}',
      inlineError: '{title}：{error}',
    }

    const en = {
      nav: 'Workspace doctor',
      title: 'Workspace doctor',
      subtitle: 'Reads local DSH workspaces and finds path changes, recycled folders, and broken paths.',
      refresh: 'Scan again',
      scanning: 'Scanning…',
      lastScanned: 'Last scan {time}',
      noScanYet: 'Not scanned yet',
      statIssues: 'Total to review',
      statChanged: 'Can update',
      statRecycled: 'In Recycle Bin',
      statMissing: 'Broken paths',
      statHealthy: 'Healthy',
      sectionChanged: 'Path changed · update and continue',
      sectionDeleted: 'Deleted or broken paths',
      sectionHealthy: 'Healthy workspaces',
      sessions: '{count} sessions',
      pathOld: 'Previous path',
      pathNew: 'Suggested new path',
      pathChosen: 'Selected path',
      confidenceHigh: 'High confidence',
      confidenceMedium: 'Confirm before updating',
      confidenceLow: 'Name match only — confirm manually',
      'reason.same-identity': 'Same directory identity (renamed or moved)',
      'reason.name-renamed-copy': 'Name differs only by a copy suffix or number',
      'reason.name-letter-case': 'Name differs only by letter case',
      'reason.name-prefix': 'Shared name prefix',
      'reason.name-similar': 'Similar name',
      'reason.content-similar': 'Similar top-level contents',
      'reason.recently-changed': 'Similar modification time',
      'reason.creation-time-match': 'Folder creation time closely matches workspace registration (within 2 minutes)',
      'reason.creation-time-near': 'Folder creation time is near workspace registration time',
      'reason.creation-time-ambiguous': 'Several folders have close creation times; confirm manually',
      updateContinue: 'Update and continue',
      chooseLocation: 'Choose another location…',
      deleteRecord: 'Delete record',
      oneClickDelete: 'Delete record',
      targetExisting: 'A workspace already exists at the new path: “{title}”. Updating merges sessions into it and keeps its title.',
      targetNew: 'A new DSH workspace will be created at the new path and the old sessions will be moved into it.',
      statusChanged: 'Can update',
      statusRecycled: 'In Recycle Bin',
      statusMissing: 'Broken path',
      statusHealthy: 'Healthy',
      deletedAt: 'Deleted to Recycle Bin: {time}',
      recycleHistory: '{count} older recycle record(s) for this path were not used as evidence.',
      recycleUnsupported: 'Recycle Bin metadata is unavailable on this system, so only directory existence is checked.',
      missingDesc: 'The folder is missing and no valid Recycle Bin record was found. It may have been moved, renamed, permanently deleted, or its drive may be offline.',
      missingHints: 'Similar folders found (not applied automatically):',
      hintExisting: 'Already another DSH workspace',
      bridgeNote: 'Repaired: hidden compatibility link kept at the old path (not shown on the desktop) → new path',
      footerNote: 'Scanning is read-only and automatic scans follow the configured interval; cached results are reused until they are due. Updating changes the workspace path in place and moves old session working-directory records to the new path. The old path stays as a hidden compatibility link, not shown on the desktop, so old sessions and tools that reference the old path keep working. Deleting removes only the DSH workspace registration; files, Recycle Bin contents, and session logs are kept.',
      autoScanLabel: 'Auto scan: {schedule}',
      autoScanTitle: 'Change automatic scan interval',
      intervalHourly: 'Every hour',
      intervalEvery6Hours: 'Every 6 hours',
      intervalDaily: 'Every day',
      intervalWeekly: 'Every week',
      everyHours: 'Every {value} hours',
      everyDays: 'Every {value} days',
      everyMonths: 'Every {value} months',
      scheduleTitle: 'Automatic scan interval',
      scheduleSubtitle: 'Choose how often Workspace doctor checks for workspace changes. Cached results are reused until due, without scanning files or the Recycle Bin.',
      schedulePresetHour: 'Every hour (1 hour)',
      schedulePreset6Hours: 'Every 6 hours',
      schedulePresetDay: 'Every day (24 hours)',
      schedulePresetWeek: 'Every week (7 days)',
      scheduleCustom: 'Custom',
      scheduleUnitHours: 'Hours',
      scheduleUnitDays: 'Days',
      scheduleUnitMonths: 'Months',
      scheduleCustomHint: 'Enter a whole number from 1 to 9999 and choose hours, days, or months (calendar months).',
      scheduleInvalid: 'Enter a whole-number interval from 1 to 9999.',
      scheduleSave: 'Save interval',
      scheduleSaving: 'Saving…',
      toastScheduleSaved: 'Automatic scan interval set to: {schedule}',
      'err.invalidScanInterval': 'The scan interval must be a whole number from 1 to 9999.',
      'err.invalidScanUnit': 'The scan interval unit must be hours, days, or months.',
      'err.settingsSaveFailed': 'Could not save the scan interval setting.',
      errorTitle: 'Workspace status is temporarily unavailable',
      errorRetry: 'Retry',
      noWorkspacesTitle: 'No DSH workspaces yet',
      noWorkspacesBody: 'Create or open a workspace, then come back and scan.',
      allOkTitle: 'All workspaces are accessible',
      allOkBody: 'No paths need updating, and there are no broken DSH workspace records.',
      loading: 'Scanning DSH workspaces…',
      loadingHint: 'Reading workspace registrations and Recycle Bin metadata',
      dialogUpdateTitle: 'Update workspace location?',
      dialogUpdateSubtitle: 'Reconnect the sidebar workspace “{title}” to its new path.',
      dialogUpdateTargetExisting: 'A workspace already exists at the new path: “{title}”. Confirming merges into it and keeps its title.',
      dialogUpdateTargetNew: 'No new DSH workspace will be created. The path of “{title}” in the sidebar is updated in place, keeping its identity, position, and sessions. If its title is still the old folder name, it changes to “{newTitle}”. Only a hidden compatibility link remains at the old path; it is not shown on the desktop.',
      dialogUpdateStep1: 'Create a compatibility directory link at the old path and mark it hidden (no files are moved or copied).',
      dialogUpdateStep2: 'Create or reuse the DSH workspace at the new path and move {count} old session(s) into it.',
      dialogUpdateStep3: 'Point old session working-directory records at the target path; the hidden link keeps serving old sessions and tools that reference the old path.',
      dialogMergeStep2: 'Reuse the DSH workspace already at the new path and move {count} old session(s) into it.',
      dialogInplaceStep1: 'Create a compatibility directory link at the old path and mark it hidden (no files are moved or copied).',
      dialogInplaceStep2: 'Update the sidebar workspace path in place, keeping its workspace ID, position, and {count} session(s).',
      dialogInplaceStep3: 'Point old session working-directory records at the new path; the old path remains as a hidden compatibility link (not shown on the desktop) for old sessions and tools that use it. If the title is still the old folder name it changes to “{newTitle}”; a custom title is kept.',
      dialogUpdateNote: 'The hidden compatibility link preserves immutable old session paths and is not shown on the desktop by default. The old parent directory must still exist; if another file or directory occupies the old path, the update stops without changing anything.',
      dialogUpdateConfirm: 'Confirm update',
      dialogUpdateWorking: 'Updating…',
      dialogRemoveTitle: 'Delete this DSH workspace record?',
      dialogRemoveSubtitle: '“{title}” will be removed from DSH.',
      dialogRemoveStep1: 'Only this registration is removed from the DSH workspace list.',
      dialogRemoveStep2: 'No real files are deleted, and Recycle Bin contents are neither emptied nor changed.',
      dialogRemoveStep3: 'Session logs are kept; affected sessions become ungrouped.',
      dialogRemoveConfirm: 'Delete workspace record',
      dialogRemoveWorking: 'Deleting…',
      cancel: 'Cancel',
      close: 'Close',
      toastUpdated: 'Updated “{title}” to the new location and moved {count} session(s).',
      toastUpdatedMerged: 'Merged {count} session(s) from “{oldTitle}” into “{title}”.',
      toastRelinked: 'Reconnected workspace “{oldTitle}” to “{newTitle}” in place, keeping {count} session(s).',
      toastRelinkedBridge: 'Reconnected workspace “{oldTitle}” to “{newTitle}” in place, keeping {count} session(s); {failed} old session(s) could not update their working-directory record, and the hidden compatibility link remains usable.',
      toastRemoved: 'Removed the DSH record for “{title}”. Files and session logs were kept.',
      pickerError: 'Could not open the directory picker: {error}',
      noticeClose: 'Dismiss notification',
      'err.workspaceNotFound': 'The DSH workspace no longer exists.',
      'err.workspaceHealthy': 'The workspace folder currently exists, so deletion was refused.',
      'err.oldPathExists': 'The old path is still occupied by a file, folder, or broken link, so it cannot be relinked. Clear the old path first.',
      'err.oldParentMissing': 'The old parent directory is also missing, so a compatibility link cannot be created. Restore the parent directory first.',
      'err.targetNotFound': 'The selected new location does not exist or cannot be accessed.',
      'err.targetNotDirectory': 'The selected new location is not a folder.',
      'err.targetCreateFailed': 'Could not create a DSH workspace at the target path. Check permissions or whether the target is already claimed.',
      'err.bridgeCreateFailed': 'Could not create the compatibility directory link at the old path. Check parent-directory permissions.',
      'err.bridgeVerifyFailed': 'The compatibility directory link failed verification after creation and was rolled back.',
      'err.samePath': 'The old and new paths are the same; no update is needed.',
      'err.sessionPreflightFailed': 'Could not read the old workspace session headers; the update was stopped.',
      'err.sessionPathUnresolved': 'An old session working directory still cannot be resolved; the update was stopped.',
      'err.sessionPathMismatch': 'An old session working directory does not resolve to the selected new path; the update was stopped.',
      'err.targetInvalid': 'The target workspace resolved unexpectedly; the update was stopped.',
      'err.oldDeleteFailed': 'Could not remove the old workspace registration; the update was stopped.',
      'err.inplaceUnsupported': 'This DSH version does not support updating a workspace path in place; nothing was changed.',
      'err.sessionIndexMismatch': 'Some old sessions could not be kept after the path update; the update was stopped and no registration was changed.',
      'err.inplaceUpdateFailed': 'Could not update the workspace path in place; the compatibility link was rolled back.',
      'err.previewFailed': 'Could not check the selected path: {error}',
      'err.invalidPath': 'The new location must be an absolute path.',
      'err.invalidRequest': 'The request is missing a required parameter.',
      'err.unknownOperation': 'Unsupported operation.',
      'err.partialAttach': 'The workspace now points to the new location, but {failed} session(s) could not be migrated. The compatibility link was kept.',
      'err.generic': 'Operation failed: {error}',
      inlineError: '{title}: {error}',
    }

    const dictionaries = { zh, en }
    const ERROR_KEYS = {
      'workspace-not-found': 'err.workspaceNotFound',
      'workspace-healthy': 'err.workspaceHealthy',
      'old-path-exists': 'err.oldPathExists',
      'old-parent-missing': 'err.oldParentMissing',
      'target-not-found': 'err.targetNotFound',
      'target-not-directory': 'err.targetNotDirectory',
      'target-create-failed': 'err.targetCreateFailed',
      'bridge-create-failed': 'err.bridgeCreateFailed',
      'bridge-verify-failed': 'err.bridgeVerifyFailed',
      'same-path': 'err.samePath',
      'session-preflight-failed': 'err.sessionPreflightFailed',
      'session-path-unresolved': 'err.sessionPathUnresolved',
      'session-path-mismatch': 'err.sessionPathMismatch',
      'target-invalid': 'err.targetInvalid',
      'old-delete-failed': 'err.oldDeleteFailed',
      'inplace-unsupported': 'err.inplaceUnsupported',
      'session-index-mismatch': 'err.sessionIndexMismatch',
      'inplace-update-failed': 'err.inplaceUpdateFailed',
      'invalid-path': 'err.invalidPath',
      'invalid-request': 'err.invalidRequest',
      'unknown-operation': 'err.unknownOperation',
      'invalid-scan-interval': 'err.invalidScanInterval',
      'invalid-scan-unit': 'err.invalidScanUnit',
      'settings-save-failed': 'err.settingsSaveFailed',
      'partial-attach': 'err.partialAttach',
    }

    function hasTranslations(key) {
      return Object.prototype.hasOwnProperty.call(zh, key) || Object.prototype.hasOwnProperty.call(en, key)
    }

    function localizeError(t, error) {
      const code = error?.code
      const key = code ? ERROR_KEYS[code] : undefined
      if (key && hasTranslations(key)) {
        const params = { error: error?.message || String(error) }
        if (code === 'partial-attach') {
          params.failed = Array.isArray(error?.details?.failedSessions) ? error.details.failedSessions.length : '?'
        }
        return t(key, params)
      }
      if (hasTranslations('err.' + code)) return t('err.' + code, { error: error?.message || String(error) })
      return t('err.generic', { error: error?.message || String(error) })
    }

    function createStore() {
      let snapshot = {
        phase: 'idle',
        data: null,
        refreshing: false,
        error: null,
        busy: null,
        notice: null,
        lastAttemptAt: 0,
      }
      const listeners = new Set()
      let inflight = null
      let noticeTimer = null
      let noticeSeq = 0
      let disposed = false

      function emit() {
        for (const listener of [...listeners]) {
          try {
            listener()
          } catch (error) {
            console.error('[workspace-doctor] subscriber failed', error)
          }
        }
      }

      function set(patch) {
        if (disposed) return
        snapshot = { ...snapshot, ...patch }
        emit()
      }

      async function request(payload) {
        const relative = API_PATH.replace(/^\/+/, '')
        const pathname = typeof document === 'undefined' ? `/${relative}` : new URL(relative, document.baseURI).pathname
        let response
        try {
          response = await fetch(pathname, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(payload),
            cache: 'no-store',
          })
        } catch (error) {
          throw new Error(error?.message || String(error))
        }
        let body = null
        try {
          body = await response.json()
        } catch {
          body = null
        }
        if (!response.ok || body?.ok !== true) {
          const error = new Error(body?.error || `HTTP ${response.status}`)
          error.code = body?.code
          error.details = body?.details
          error.status = response.status
          throw error
        }
        return body.data
      }

      async function refresh(force = false) {
        if (disposed) return
        if (inflight) {
          if (!force) return inflight
          try {
            await inflight
          } catch {
            // The fresh scan below owns the final state.
          }
          if (disposed) return
        }
        if (!force && snapshot.data !== null && Date.now() - snapshot.lastAttemptAt < 2500) return
        inflight = (async () => {
          set({ refreshing: true, phase: snapshot.data === null ? 'scanning' : 'ready', error: null })
          try {
            const data = await request({ op: 'scan', ...(force ? { force: true } : {}) })
            set({ data, phase: 'ready', refreshing: false, error: null, lastAttemptAt: Date.now() })
          } catch (error) {
            set({
              phase: snapshot.data === null ? 'error' : 'ready',
              refreshing: false,
              error: error?.message || String(error),
              lastAttemptAt: Date.now(),
            })
          } finally {
            inflight = null
          }
        })()
        return inflight
      }

      function notify(kind, text) {
        if (disposed) return
        if (noticeTimer !== null) clearTimeout(noticeTimer)
        noticeTimer = null
        set({ notice: { kind, text, id: ++noticeSeq } })
        if (kind !== 'error') {
          noticeTimer = setTimeout(() => {
            noticeTimer = null
            set({ notice: null })
          }, 8000)
        }
      }

      function clearNotice() {
        if (noticeTimer !== null) {
          clearTimeout(noticeTimer)
          noticeTimer = null
        }
        set({ notice: null })
      }

      async function relink(workspaceId, newPath) {
        if (snapshot.busy !== null) return { ok: false, error: new Error('busy') }
        set({ busy: { op: 'relink', workspaceId }, notice: null })
        try {
          const result = await request({ op: 'relink', workspaceId, newPath })
          await refresh(true)
          return { ok: true, data: result }
        } catch (error) {
          await refresh(true)
          return { ok: false, error }
        } finally {
          set({ busy: null })
        }
      }

      async function remove(workspaceId) {
        if (snapshot.busy !== null) return { ok: false, error: new Error('busy') }
        set({ busy: { op: 'remove', workspaceId }, notice: null })
        try {
          const result = await request({ op: 'remove', workspaceId })
          await refresh(true)
          return { ok: true, data: result }
        } catch (error) {
          await refresh(true)
          return { ok: false, error }
        } finally {
          set({ busy: null })
        }
      }

      async function previewRelink(workspaceId, newPath) {
        return await request({ op: 'preview-relink', workspaceId, newPath })
      }

      async function updateSettings(scanInterval) {
        if (snapshot.busy !== null) return { ok: false, error: new Error('busy') }
        set({ busy: { op: 'settings', workspaceId: null }, notice: null })
        try {
          const result = await request({ op: 'set-settings', scanInterval })
          set({ lastAttemptAt: 0 })
          await refresh(false)
          return { ok: true, data: result }
        } catch (error) {
          return { ok: false, error }
        } finally {
          set({ busy: null })
        }
      }

      function subscribe(listener) {
        listeners.add(listener)
        return () => { listeners.delete(listener) }
      }

      function dispose() {
        disposed = true
        if (noticeTimer !== null) clearTimeout(noticeTimer)
        noticeTimer = null
        listeners.clear()
      }

      return {
        getSnapshot: () => snapshot,
        subscribe,
        refresh,
        relink,
        remove,
        previewRelink,
        updateSettings,
        notify,
        clearNotice,
        dispose,
      }
    }

    function useDoctor(store) {
      const [, bump] = React.useState(0)
      React.useEffect(() => store.subscribe(() => bump(value => value + 1)), [store])
      return store.getSnapshot()
    }

    function SvgIcon({ size = 18, children }) {
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.8,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': true,
        focusable: 'false',
      }, children)
    }

    function IconRefresh({ size = 16, spinning = false }) {
      return h(SvgIcon, { size },
        h('path', { d: 'M20 11a8 8 0 0 0-14.9-4M4 4v4h4' }),
        h('path', { d: 'M4 13a8 8 0 0 0 14.9 4M20 20v-4h-4' }))
    }
    function IconArrowRight({ size = 18 }) {
      return h(SvgIcon, { size }, h('path', { d: 'M5 12h14M13 6l6 6-6 6' }))
    }
    function IconCheck({ size = 18 }) {
      return h(SvgIcon, { size }, h('circle', { cx: 12, cy: 12, r: 9 }), h('path', { d: 'M8 12.2l2.7 2.7L16.2 9' }))
    }
    function IconWarning({ size = 18 }) {
      return h(SvgIcon, { size }, h('path', { d: 'M12 3.5l9.2 16.2H2.8L12 3.5z' }), h('path', { d: 'M12 9.2v4.4M12 16.9h.01' }))
    }
    function IconTrash({ size = 16 }) {
      return h(SvgIcon, { size }, h('path', { d: 'M4 7h16M9 7V4.5h6V7M6.5 7l.9 12.5h9.2L17.5 7M10 11v5M14 11v5' }))
    }
    function IconFolder({ size = 16 }) {
      return h(SvgIcon, { size }, h('path', { d: 'M3.5 7.5A2.5 2.5 0 0 1 6 5h3.4l2 2H18a2.5 2.5 0 0 1 2.5 2.5v7A2.5 2.5 0 0 1 18 19H6a2.5 2.5 0 0 1-2.5-2.5v-9z' }))
    }
    function IconLink({ size = 16 }) {
      return h(SvgIcon, { size },
        h('path', { d: 'M10.2 13.8a4.5 4.5 0 0 0 6.4 0l2-2a4.5 4.5 0 0 0-6.4-6.4l-1 1' }),
        h('path', { d: 'M13.8 10.2a4.5 4.5 0 0 0-6.4 0l-2 2a4.5 4.5 0 0 0 6.4 6.4l1-1' }))
    }
    function IconClose({ size = 18 }) {
      return h(SvgIcon, { size }, h('path', { d: 'M6 6l12 12M18 6L6 18' }))
    }
    function IconInfo({ size = 16 }) {
      return h(SvgIcon, { size }, h('circle', { cx: 12, cy: 12, r: 9 }), h('path', { d: 'M12 11v5M12 8h.01' }))
    }
    function IconClock({ size = 16 }) {
      return h(SvgIcon, { size }, h('circle', { cx: 12, cy: 12, r: 9 }), h('path', { d: 'M12 7.5V12l3 1.8' }))
    }
    function IconChevron({ size = 16 }) {
      return h(SvgIcon, { size }, h('path', { d: 'M6 9l6 6 6-6' }))
    }

    function FolderPulseGlyph({ size = 28 }) {
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 36 36',
        fill: 'none',
        'aria-hidden': true,
        focusable: 'false',
      },
      h('path', {
        d: 'M4.5 11.5A2.5 2.5 0 0 1 7 9h6l2.7 3H29a2.5 2.5 0 0 1 2.5 2.5v11A2.5 2.5 0 0 1 29 28H7a2.5 2.5 0 0 1-2.5-2.5v-14z',
        stroke: 'currentColor',
        strokeWidth: 2.2,
        strokeLinejoin: 'round',
      }),
      h('path', {
        d: 'M10 21h3.2l2.1-4.2 3 7 2.1-2.8H26',
        stroke: '#2e9b8a',
        strokeWidth: 2.2,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
      }))
    }

    function NavIcon({ size = 20, store }) {
      const snapshot = useDoctor(store)
      const issues = snapshot.data?.summary?.issues ?? 0
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 36 36',
        fill: 'none',
        'aria-hidden': true,
        focusable: 'false',
        style: { display: 'block' },
      },
      h(FolderPulseGlyph, { size: 36 }),
      issues > 0 ? h('circle', {
        cx: 28.6,
        cy: 8.2,
        r: 4.4,
        fill: '#d97706',
        stroke: 'var(--dsw-alias-bg-base, #ffffff)',
        strokeWidth: 1.6,
      }) : null)
    }

    function formatDate(iso, localeId, options) {
      if (!iso) return ''
      const date = new Date(iso)
      if (Number.isNaN(date.getTime())) return iso
      try {
        return new Intl.DateTimeFormat(localeId || undefined, options).format(date)
      } catch {
        return date.toLocaleString()
      }
    }

    function pathBaseName(value) {
      const parts = String(value ?? '').split(/[\\/]+/).filter(Boolean)
      return parts.length > 0 ? parts[parts.length - 1] : String(value ?? '')
    }

    const DEFAULT_SCAN_INTERVAL = { value: 1, unit: 'days' }
    const SCAN_PRESETS = [
      { key: '1h', value: 1, unit: 'hours', labelKey: 'schedulePresetHour' },
      { key: '6h', value: 6, unit: 'hours', labelKey: 'schedulePreset6Hours' },
      { key: '1d', value: 1, unit: 'days', labelKey: 'schedulePresetDay' },
      { key: '1w', value: 7, unit: 'days', labelKey: 'schedulePresetWeek' },
    ]

    function sameScanInterval(left, right) {
      return Boolean(left && right && left.value === right.value && left.unit === right.unit)
    }

    function formatScanInterval(t, interval) {
      const value = interval?.value
      const unit = interval?.unit
      if (unit === 'hours') {
        if (value === 1) return t('intervalHourly')
        if (value === 6) return t('intervalEvery6Hours')
        return t('everyHours', { value })
      }
      if (unit === 'days') {
        if (value === 1) return t('intervalDaily')
        if (value === 7) return t('intervalWeekly')
        return t('everyDays', { value })
      }
      if (unit === 'months') return t('everyMonths', { value })
      return t('intervalDaily')
    }

    function confidenceLabel(t, confidence) {
      if (confidence === 'high') return t('confidenceHigh')
      if (confidence === 'medium') return t('confidenceMedium')
      return t('confidenceLow')
    }

    function reasonLabels(t, reasons) {
      if (!Array.isArray(reasons)) return []
      return reasons.map(reason => {
        const key = 'reason.' + reason
        return hasTranslations(key) ? t(key) : reason
      })
    }

    function StatusBadge({ t, status }) {
      const map = {
        ok: ['statusHealthy', 'ok'],
        changed: ['statusChanged', 'warn'],
        recycled: ['statusRecycled', 'error'],
        missing: ['statusMissing', 'idle'],
      }
      const entry = map[status] || ['statusMissing', 'idle']
      return h('span', { className: 'wdoctor-badge wdoctor-badge-' + entry[1] }, t(entry[0]))
    }

    function StatCard({ label, value, tone }) {
      return h('div', { className: 'wdoctor-stat' + (tone ? ' wdoctor-stat-' + tone : '') },
        h('div', { className: 'wdoctor-statLabel' }, label),
        h('div', { className: 'wdoctor-statValue' }, String(value)))
    }

    function PathBlock({ label, value, tone }) {
      return h('div', { className: 'wdoctor-pathBlock' },
        h('div', { className: 'wdoctor-pathLabel' }, label),
        h('div', { className: 'wdoctor-pathValue' + (tone ? ' wdoctor-pathValue-' + tone : ''), title: value }, value))
    }

    function useDialogFocus(working, onCancel) {
      const modalRef = React.useRef(null)
      const workingRef = React.useRef(working)
      const cancelRef = React.useRef(onCancel)
      workingRef.current = working
      cancelRef.current = onCancel

      React.useEffect(() => {
        const previousFocus = document.activeElement
        const node = modalRef.current
        if (node) {
          const initial = node.querySelector('[data-autofocus="true"]') || node
          try { initial.focus({ preventScroll: true }) } catch { initial.focus?.() }
        }
        function onKeyDown(event) {
          if (event.key === 'Escape') {
            if (!workingRef.current) {
              event.preventDefault()
              cancelRef.current()
            }
            return
          }
          if (event.key !== 'Tab' || !node) return
          const focusable = [...node.querySelectorAll('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')]
            .filter(element => element.getAttribute('aria-hidden') !== 'true')
          if (focusable.length === 0) {
            event.preventDefault()
            try { node.focus({ preventScroll: true }) } catch { node.focus?.() }
            return
          }
          const first = focusable[0]
          const last = focusable[focusable.length - 1]
          if (!node.contains(document.activeElement)) {
            event.preventDefault()
            first.focus()
          } else if (event.shiftKey && document.activeElement === first) {
            event.preventDefault()
            last.focus()
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault()
            first.focus()
          }
        }
        document.addEventListener('keydown', onKeyDown)
        return () => {
          document.removeEventListener('keydown', onKeyDown)
          // On a successful mutation the original trigger card may be gone;
          // the panel then moves focus to the new notice instead.
          if (previousFocus && previousFocus.isConnected !== false && typeof previousFocus.focus === 'function') {
            try { previousFocus.focus({ preventScroll: true }) } catch { /* ignore */ }
          }
        }
      }, [])

      React.useEffect(() => {
        if (!working) return
        const node = modalRef.current
        if (node) {
          try { node.focus({ preventScroll: true }) } catch { node.focus?.() }
        }
      }, [working])

      return modalRef
    }

    function RelinkDialog({ dialog, t, busy, onCancel, onConfirm }) {
      const item = dialog.item
      const targetInfo = dialog.targetInfo || item.target || null
      const targetPath = dialog.newPath || targetInfo?.path || item.target?.path || ''
      const targetExisting = targetInfo?.existingWorkspace === true
      const targetTitle = targetExisting ? (targetInfo.title || targetPath) : ''
      const oldBase = pathBaseName(item.path)
      const newBase = pathBaseName(targetPath)
      const inplaceTitle = targetInfo?.title || (item.title === oldBase && newBase ? newBase : item.title)
      const working = busy?.op === 'relink'
      const modalRef = useDialogFocus(working, onCancel)

      return h('div', {
        className: 'wdoctor-modalBackdrop',
        onMouseDown: (event) => { if (event.target === event.currentTarget && !working) onCancel() },
      },
      h('div', {
        ref: modalRef,
        className: 'wdoctor-modal',
        tabIndex: -1,
        role: 'dialog',
        'aria-modal': 'true',
        'aria-labelledby': 'wdoctor-update-title',
      },
      h('button', {
        type: 'button',
        className: 'wdoctor-iconBtn wdoctor-modalClose',
        onClick: onCancel,
        disabled: working,
        'aria-label': t('close'),
        title: t('close'),
      }, h(IconClose, { size: 18 })),
      h('div', { className: 'wdoctor-modalIcon wdoctor-modalIconWarn' }, h(IconLink, { size: 22 })),
      h('h3', { id: 'wdoctor-update-title', className: 'wdoctor-modalTitle' }, t('dialogUpdateTitle')),
      h('p', { className: 'wdoctor-modalSubtitle' }, t('dialogUpdateSubtitle', { title: item.title })),
      h('div', { className: 'wdoctor-modalPaths' },
        h(PathBlock, { label: t('pathOld'), value: item.path, tone: 'muted' }),
        h('div', { className: 'wdoctor-modalArrow' }, h(IconArrowRight, { size: 18 })),
        h(PathBlock, { label: dialog.fromSuggestion ? t('pathNew') : t('pathChosen'), value: targetPath, tone: 'strong' })),
      h('div', { className: 'wdoctor-dialogNote' + (targetExisting ? ' wdoctor-dialogNoteWarn' : '') },
        targetExisting
          ? t('dialogUpdateTargetExisting', { title: targetTitle })
          : t('dialogUpdateTargetNew', { title: item.title, newTitle: inplaceTitle })),
      h('ol', { className: 'wdoctor-steps' },
        ...(targetExisting
          ? [
              h('li', { key: 'step-1' }, t('dialogUpdateStep1')),
              h('li', { key: 'step-2' }, t('dialogMergeStep2', { count: item.sessionCount })),
              h('li', { key: 'step-3' }, t('dialogUpdateStep3')),
            ]
          : [
              h('li', { key: 'step-1' }, t('dialogInplaceStep1')),
              h('li', { key: 'step-2' }, t('dialogInplaceStep2', { count: item.sessionCount })),
              h('li', { key: 'step-3' }, t('dialogInplaceStep3', { newTitle: inplaceTitle })),
            ])),
      h('p', { className: 'wdoctor-fineNote' }, t('dialogUpdateNote')),
      h('div', { className: 'wdoctor-modalActions' },
        h('button', {
          type: 'button',
          className: 'wdoctor-btn wdoctor-btnSecondary',
          onClick: onCancel,
          disabled: working,
        }, t('cancel')),
        h('button', {
          type: 'button',
          className: 'wdoctor-btn wdoctor-btnPrimary',
          onClick: onConfirm,
          disabled: working,
          'data-autofocus': 'true',
        }, working ? t('dialogUpdateWorking') : t('dialogUpdateConfirm')))))
    }

    function RemoveDialog({ dialog, t, busy, onCancel, onConfirm }) {
      const item = dialog.item
      const working = busy?.op === 'remove'
      const modalRef = useDialogFocus(working, onCancel)
      return h('div', {
        className: 'wdoctor-modalBackdrop',
        onMouseDown: (event) => { if (event.target === event.currentTarget && !working) onCancel() },
      },
      h('div', {
        ref: modalRef,
        className: 'wdoctor-modal',
        tabIndex: -1,
        role: 'dialog',
        'aria-modal': 'true',
        'aria-labelledby': 'wdoctor-remove-title',
      },
      h('button', {
        type: 'button',
        className: 'wdoctor-iconBtn wdoctor-modalClose',
        onClick: onCancel,
        disabled: working,
        'aria-label': t('close'),
        title: t('close'),
      }, h(IconClose, { size: 18 })),
      h('div', { className: 'wdoctor-modalIcon wdoctor-modalIconError' }, h(IconTrash, { size: 22 })),
      h('h3', { id: 'wdoctor-remove-title', className: 'wdoctor-modalTitle' }, t('dialogRemoveTitle')),
      h('p', { className: 'wdoctor-modalSubtitle' }, t('dialogRemoveSubtitle', { title: item.title })),
      h('div', { className: 'wdoctor-modalPaths' }, h(PathBlock, { label: t('pathOld'), value: item.path, tone: 'muted' })),
      h('ul', { className: 'wdoctor-safetyList' },
        h('li', null, h(IconCheck, { size: 16 }), h('span', null, t('dialogRemoveStep1'))),
        h('li', null, h(IconCheck, { size: 16 }), h('span', null, t('dialogRemoveStep2'))),
        h('li', null, h(IconCheck, { size: 16 }), h('span', null, t('dialogRemoveStep3')))),
      h('div', { className: 'wdoctor-modalActions' },
        h('button', {
          type: 'button',
          className: 'wdoctor-btn wdoctor-btnSecondary',
          onClick: onCancel,
          disabled: working,
          'data-autofocus': 'true',
        }, t('cancel')),
        h('button', {
          type: 'button',
          className: 'wdoctor-btn wdoctor-btnDanger',
          onClick: onConfirm,
          disabled: working,
        }, working ? t('dialogRemoveWorking') : t('dialogRemoveConfirm')))))
    }

    function ScheduleDialog({ t, busy, currentInterval, onCancel, onSave }) {
      const initial = currentInterval || DEFAULT_SCAN_INTERVAL
      const matchedPreset = SCAN_PRESETS.find(preset => sameScanInterval(preset, initial))
      const [selectedKey, setSelectedKey] = React.useState(matchedPreset ? matchedPreset.key : 'custom')
      const [customValue, setCustomValue] = React.useState(String(initial.value))
      const [customUnit, setCustomUnit] = React.useState(initial.unit)
      const working = busy?.op === 'settings'
      const modalRef = useDialogFocus(working, onCancel)
      const trimmedValue = String(customValue).trim()
      const customNumber = Number(trimmedValue)
      const customValid = /^\d+$/.test(trimmedValue) && Number.isInteger(customNumber) && customNumber >= 1 && customNumber <= 9999
      const selectedPreset = SCAN_PRESETS.find(preset => preset.key === selectedKey)
      const resolved = selectedKey === 'custom'
        ? (customValid ? { value: customNumber, unit: customUnit } : null)
        : (selectedPreset ? { value: selectedPreset.value, unit: selectedPreset.unit } : null)
      const showInvalid = selectedKey === 'custom' && !customValid

      function submit() {
        if (working || resolved === null) return
        onSave(resolved)
      }

      return h('div', {
        className: 'wdoctor-modalBackdrop',
        onMouseDown: (event) => { if (event.target === event.currentTarget && !working) onCancel() },
      },
      h('div', {
        ref: modalRef,
        className: 'wdoctor-modal wdoctor-scheduleModal',
        tabIndex: -1,
        role: 'dialog',
        'aria-modal': 'true',
        'aria-labelledby': 'wdoctor-schedule-title',
      },
      h('button', {
        type: 'button',
        className: 'wdoctor-iconBtn wdoctor-modalClose',
        onClick: onCancel,
        disabled: working,
        'aria-label': t('close'),
        title: t('close'),
      }, h(IconClose, { size: 18 })),
      h('div', { className: 'wdoctor-modalIcon wdoctor-modalIconBrand' }, h(IconClock, { size: 22 })),
      h('h3', { id: 'wdoctor-schedule-title', className: 'wdoctor-modalTitle' }, t('scheduleTitle')),
      h('p', { className: 'wdoctor-modalSubtitle' }, t('scheduleSubtitle')),
      h('div', { className: 'wdoctor-radioList', role: 'radiogroup', 'aria-label': t('scheduleTitle') },
        ...SCAN_PRESETS.map(preset => h('label', {
          key: preset.key,
          className: 'wdoctor-radioRow' + (selectedKey === preset.key ? ' wdoctor-radioRowActive' : ''),
        },
        h('input', {
          type: 'radio',
          name: 'wdoctor-scan-interval',
          value: preset.key,
          checked: selectedKey === preset.key,
          disabled: working,
          onChange: () => setSelectedKey(preset.key),
          'data-autofocus': matchedPreset?.key === preset.key ? 'true' : undefined,
        }),
        h('span', { className: 'wdoctor-radioLabel' }, t(preset.labelKey)))),
        h('div', { className: 'wdoctor-radioRow wdoctor-radioRowCustom' + (selectedKey === 'custom' ? ' wdoctor-radioRowActive' : '') },
          h('label', { className: 'wdoctor-radioMain' },
            h('input', {
              type: 'radio',
              name: 'wdoctor-scan-interval',
              value: 'custom',
              checked: selectedKey === 'custom',
              disabled: working,
              onChange: () => setSelectedKey('custom'),
              'data-autofocus': matchedPreset === undefined ? 'true' : undefined,
            }),
            h('span', { className: 'wdoctor-radioLabel' }, t('scheduleCustom'))),
          h('div', { className: 'wdoctor-customControls' },
            h('input', {
              type: 'number',
              className: 'wdoctor-numberInput',
              min: 1,
              max: 9999,
              step: 1,
              value: customValue,
              disabled: working,
              inputMode: 'numeric',
              'aria-label': t('scheduleCustom'),
              'aria-invalid': showInvalid ? 'true' : 'false',
              onFocus: () => setSelectedKey('custom'),
              onChange: (event) => {
                setSelectedKey('custom')
                setCustomValue(event.target.value)
              },
            }),
            h('select', {
              className: 'wdoctor-selectInput',
              value: customUnit,
              disabled: working,
              'aria-label': t('scheduleCustom'),
              onChange: (event) => {
                setSelectedKey('custom')
                setCustomUnit(event.target.value)
              },
            },
            h('option', { value: 'hours' }, t('scheduleUnitHours')),
            h('option', { value: 'days' }, t('scheduleUnitDays')),
            h('option', { value: 'months' }, t('scheduleUnitMonths')))))),
      h('p', { className: 'wdoctor-fineNote wdoctor-scheduleHint' }, t('scheduleCustomHint')),
      showInvalid ? h('p', { className: 'wdoctor-formError', role: 'alert' }, t('scheduleInvalid')) : null,
      h('div', { className: 'wdoctor-modalActions' },
        h('button', {
          type: 'button',
          className: 'wdoctor-btn wdoctor-btnSecondary',
          onClick: onCancel,
          disabled: working,
        }, t('cancel')),
        h('button', {
          type: 'button',
          className: 'wdoctor-btn wdoctor-btnPrimary',
          onClick: submit,
          disabled: working || resolved === null,
        }, working ? t('scheduleSaving') : t('scheduleSave')))))
    }

    function Panel({ store, t, locale, pickDirectory }) {
      const snapshot = useDoctor(store)
      const [dialog, setDialog] = React.useState(null)
      const noticeRef = React.useRef(null)
      const lastNoticeIdRef = React.useRef(null)
      const data = snapshot.data
      const items = data?.workspaces ?? []
      const changedItems = items.filter(item => item.status === 'changed')
      const deletedItems = items.filter(item => item.status === 'recycled' || item.status === 'missing')
      const healthyItems = items.filter(item => item.status === 'ok')
      const busy = snapshot.busy
      const anyBusy = busy !== null
      const localeId = locale?.getSnapshot?.().active
      const scannedTime = data?.scannedAt ? formatDate(data.scannedAt, localeId, { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : ''
      const currentInterval = data?.scanInterval || DEFAULT_SCAN_INTERVAL
      const scheduleText = formatScanInterval(t, currentInterval)
      const closeDialog = React.useCallback(() => {
        if (store.getSnapshot().busy === null) setDialog(null)
      }, [store])

      React.useEffect(() => {
        store.refresh()
      }, [store])

      React.useEffect(() => {
        const notice = snapshot.notice
        if (notice === null) return
        if (lastNoticeIdRef.current === notice.id) return
        lastNoticeIdRef.current = notice.id
        const frame = requestAnimationFrame(() => {
          try { noticeRef.current?.focus?.({ preventScroll: true }) } catch { /* ignore */ }
        })
        return () => cancelAnimationFrame(frame)
      }, [snapshot.notice])

      async function chooseLocation(item) {
        if (anyBusy) return
        if (typeof pickDirectory !== 'function') {
          store.notify('error', t('pickerError', { error: 'directory picker unavailable' }))
          return
        }
        try {
          const picked = await pickDirectory()
          if (typeof picked === 'string' && picked.length > 0) {
            try {
              const preview = await store.previewRelink(item.workspaceId, picked)
              setDialog({
                type: 'relink',
                item: { ...item, sessionCount: preview.sessionCount ?? item.sessionCount },
                newPath: preview.path,
                fromSuggestion: false,
                targetInfo: {
                  existingWorkspace: preview.existingWorkspace,
                  workspaceId: preview.workspaceId,
                  title: preview.title,
                  path: preview.path,
                },
              })
            } catch (error) {
              store.notify('error', localizeError(t, error))
            }
          }
        } catch (error) {
          store.notify('error', t('pickerError', { error: error?.message || String(error) }))
        }
      }

      async function confirmRelink() {
        if (dialog?.type !== 'relink' || anyBusy) return
        const newPath = dialog.newPath || dialog.item.target?.path
        if (!newPath) return
        const result = await store.relink(dialog.item.workspaceId, newPath)
        setDialog(null)
        if (result.ok) {
          const info = result.data
          if (info.mode === 'inplace') {
            const failures = Array.isArray(info.failedSessions) ? info.failedSessions.length : 0
            const params = {
              oldTitle: info.oldTitle || dialog.item.title,
              newTitle: info.title,
              count: info.keptSessions ?? info.totalSessions ?? dialog.item.sessionCount,
              failed: failures,
            }
            store.notify('success', failures > 0
              ? t('toastRelinkedBridge', params)
              : t('toastRelinked', params))
          } else if (info.merged) {
            store.notify('success', t('toastUpdatedMerged', {
              oldTitle: info.oldTitle || dialog.item.title,
              title: info.title,
              count: info.movedSessions,
            }))
          } else {
            store.notify('success', t('toastUpdated', { title: info.title, count: info.movedSessions }))
          }
        } else {
          store.notify('error', localizeError(t, result.error))
        }
      }

      async function confirmRemove() {
        if (dialog?.type !== 'remove' || anyBusy) return
        const result = await store.remove(dialog.item.workspaceId)
        setDialog(null)
        if (result.ok) store.notify('success', t('toastRemoved', { title: result.data.title }))
        else store.notify('error', localizeError(t, result.error))
      }

      async function saveSchedule(scanInterval) {
        if (anyBusy) return
        const result = await store.updateSettings(scanInterval)
        setDialog(null)
        if (result.ok) {
          store.notify('success', t('toastScheduleSaved', {
            schedule: formatScanInterval(t, result.data.scanInterval),
          }))
        } else {
          store.notify('error', localizeError(t, result.error))
        }
      }

      let body
      if (data === null && (snapshot.phase === 'scanning' || snapshot.phase === 'idle')) {
        body = h('div', { className: 'wdoctor-loading', role: 'status', 'aria-live': 'polite' },
          h('div', { className: 'wdoctor-spinner', 'aria-hidden': true }),
          h('div', { className: 'wdoctor-loadingTitle' }, t('loading')),
          h('div', { className: 'wdoctor-loadingHint' }, t('loadingHint')))
      } else if (data === null && snapshot.phase === 'error') {
        body = h('div', { className: 'wdoctor-errorState', role: 'alert' },
          h('div', { className: 'wdoctor-errorStateIcon' }, h(IconWarning, { size: 26 })),
          h('h2', null, t('errorTitle')),
          h('p', { className: 'wdoctor-errorDetail' }, snapshot.error || ''),
          h('button', {
            type: 'button',
            className: 'wdoctor-btn wdoctor-btnPrimary',
            onClick: () => store.refresh(true),
            disabled: snapshot.refreshing,
          }, h(IconRefresh, { size: 16 }), snapshot.refreshing ? t('scanning') : t('errorRetry')))
      } else {
        const summary = data.summary
        const hasIssues = summary.issues > 0
        body = h(React.Fragment, null,
          h('div', { className: 'wdoctor-summary', 'aria-label': t('title') },
            h(StatCard, { label: t('statIssues'), value: summary.issues, tone: summary.issues > 0 ? 'warn' : 'ok' }),
            h(StatCard, { label: t('statChanged'), value: summary.changed, tone: summary.changed > 0 ? 'brand' : '' }),
            h(StatCard, { label: t('statRecycled'), value: summary.recycled, tone: summary.recycled > 0 ? 'error' : '' }),
            h(StatCard, { label: t('statMissing'), value: summary.missing, tone: summary.missing > 0 ? 'warn' : '' }),
            h(StatCard, { label: t('statHealthy'), value: summary.healthy, tone: 'ok' })),
          summary.total === 0
            ? h('div', { className: 'wdoctor-empty' },
                h('div', { className: 'wdoctor-emptyIcon wdoctor-emptyIconMuted' }, h(IconFolder, { size: 30 })),
                h('h2', null, t('noWorkspacesTitle')),
                h('p', null, t('noWorkspacesBody')))
            : !hasIssues
              ? h('div', { className: 'wdoctor-empty wdoctor-emptyOk' },
                  h('div', { className: 'wdoctor-emptyIcon' }, h(IconCheck, { size: 32 })),
                  h('h2', null, t('allOkTitle')),
                  h('p', null, t('allOkBody')))
              : null,
          changedItems.length > 0 ? h('section', { className: 'wdoctor-section', 'aria-labelledby': 'wdoctor-changed-heading' },
            h('div', { className: 'wdoctor-sectionHead' },
              h('span', { className: 'wdoctor-sectionDot wdoctor-dotWarn', 'aria-hidden': true }),
              h('h2', { id: 'wdoctor-changed-heading' }, t('sectionChanged')),
              h('span', { className: 'wdoctor-countPill' }, String(changedItems.length))),
            h('div', { className: 'wdoctor-list' },
              changedItems.map(item => h(ChangedCard, {
                key: item.workspaceId,
                item,
                t,
                anyBusy,
                onUpdate: () => setDialog({
                  type: 'relink',
                  item,
                  newPath: item.target?.path,
                  fromSuggestion: true,
                  targetInfo: item.target,
                }),
                onChoose: () => chooseLocation(item),
              })))) : null,
          deletedItems.length > 0 ? h('section', { className: 'wdoctor-section', 'aria-labelledby': 'wdoctor-deleted-heading' },
            h('div', { className: 'wdoctor-sectionHead' },
              h('span', { className: 'wdoctor-sectionDot wdoctor-dotError', 'aria-hidden': true }),
              h('h2', { id: 'wdoctor-deleted-heading' }, t('sectionDeleted')),
              h('span', { className: 'wdoctor-countPill' }, String(deletedItems.length))),
            h('div', { className: 'wdoctor-list' },
              deletedItems.map(item => h(DeletedCard, {
                key: item.workspaceId,
                item,
                t,
                anyBusy,
                localeId,
                onDelete: () => setDialog({ type: 'remove', item }),
                onChoose: () => chooseLocation(item),
              })))) : null,
          healthyItems.length > 0 ? h('details', { className: 'wdoctor-healthy' },
            h('summary', null,
              h('span', { className: 'wdoctor-sectionDot wdoctor-dotOk', 'aria-hidden': true }),
              h('span', { className: 'wdoctor-summaryLabel' }, t('sectionHealthy')),
              h('span', { className: 'wdoctor-countPill' }, String(healthyItems.length)),
              h('span', { className: 'wdoctor-summaryChevron' }, h(IconChevron, { size: 16 }))),
            h('div', { className: 'wdoctor-healthyList' },
              healthyItems.map(item => h(HealthyRow, { key: item.workspaceId, item, t })))) : null)
      }

      return h(React.Fragment, null,
        h('style', { key: 'wdoctor-style' }, CSS),
        h('div', { className: 'wdoctor-page', 'data-testid': 'workspace-doctor' },
          h('div', { className: 'wdoctor-scroll' },
            h('div', { className: 'wdoctor-container' },
              h('header', { className: 'wdoctor-header' },
                h('div', { className: 'wdoctor-titleWrap' },
                  h('div', { className: 'wdoctor-mark' }, h(FolderPulseGlyph, { size: 27 })),
                  h('div', { className: 'wdoctor-titles' },
                    h('h1', null, t('title')),
                    h('p', { className: 'wdoctor-subtitle' }, t('subtitle')))),
                h('div', { className: 'wdoctor-headerActions' },
                  h('button', {
                    type: 'button',
                    className: 'wdoctor-btn wdoctor-btnSecondary wdoctor-scheduleBtn',
                    onClick: () => setDialog({ type: 'schedule' }),
                    disabled: anyBusy,
                    title: t('autoScanTitle'),
                    'aria-label': t('autoScanTitle') + ' · ' + t('autoScanLabel', { schedule: scheduleText }),
                  },
                  h(IconClock, { size: 15 }),
                  h('span', null, t('autoScanLabel', { schedule: scheduleText })),
                  h('span', { className: 'wdoctor-scheduleChevron' }, h(IconChevron, { size: 14 }))),
                  h('span', { className: 'wdoctor-updated' },
                    data?.scannedAt ? t('lastScanned', { time: scannedTime }) : t('noScanYet')),
                  h('button', {
                    type: 'button',
                    className: 'wdoctor-btn wdoctor-btnSecondary',
                    onClick: () => store.refresh(true),
                    disabled: snapshot.refreshing || anyBusy,
                  },
                  h('span', { className: snapshot.refreshing ? 'wdoctor-spin' : '' }, h(IconRefresh, { size: 16 })),
                  snapshot.refreshing ? t('scanning') : t('refresh')))),
              snapshot.notice !== null ? h('div', {
                ref: noticeRef,
                tabIndex: -1,
                className: 'wdoctor-notice ' + (snapshot.notice.kind === 'success' ? 'wdoctor-noticeSuccess' : 'wdoctor-noticeError'),
                role: snapshot.notice.kind === 'error' ? 'alert' : 'status',
              },
              h('span', { className: 'wdoctor-noticeIcon' }, snapshot.notice.kind === 'success' ? h(IconCheck, { size: 18 }) : h(IconWarning, { size: 18 })),
              h('span', { className: 'wdoctor-noticeText' }, snapshot.notice.text),
              h('button', {
                type: 'button',
                className: 'wdoctor-iconBtn wdoctor-noticeClose',
                onClick: store.clearNotice,
                'aria-label': t('noticeClose'),
                title: t('noticeClose'),
              }, h(IconClose, { size: 16 }))) : null,
              data !== null && snapshot.error !== null ? h('div', { className: 'wdoctor-inlineError', role: 'alert' },
                h(IconWarning, { size: 16 }),
                h('span', null, t('inlineError', { title: t('errorTitle'), error: snapshot.error })),
                h('button', { type: 'button', className: 'wdoctor-textBtn', onClick: () => store.refresh(true) }, t('errorRetry'))) : null,
              body,
              h('footer', { className: 'wdoctor-footer' },
                h('span', { className: 'wdoctor-footerIcon' }, h(IconInfo, { size: 16 })),
                h('div', null,
                  h('div', null, t('footerNote')),
                  data?.capabilities && data.capabilities.recycleBin === false
                    ? h('div', { className: 'wdoctor-fineNote' }, t('recycleUnsupported'))
                    : null))))),
          dialog?.type === 'relink' ? h(RelinkDialog, {
            dialog,
            t,
            busy,
            onCancel: closeDialog,
            onConfirm: confirmRelink,
          }) : null,
          dialog?.type === 'remove' ? h(RemoveDialog, {
            dialog,
            t,
            busy,
            onCancel: closeDialog,
            onConfirm: confirmRemove,
          }) : null,
          dialog?.type === 'schedule' ? h(ScheduleDialog, {
            t,
            busy,
            currentInterval,
            onCancel: closeDialog,
            onSave: saveSchedule,
          }) : null)
    }

    function ChangedCard({ item, t, anyBusy, onUpdate, onChoose }) {
      const target = item.target
      const reasons = reasonLabels(t, target?.reasons)
      const confidence = target?.confidence || 'medium'
      return h('article', { className: 'wdoctor-card wdoctor-cardChanged' },
        h('div', { className: 'wdoctor-cardHead' },
          h('div', { className: 'wdoctor-titleGroup' },
            h('div', { className: 'wdoctor-cardTitleRow' },
              h('div', { className: 'wdoctor-cardTitle' }, item.title),
              h(StatusBadge, { t, status: 'changed' })),
            h('div', { className: 'wdoctor-sessionText' }, t('sessions', { count: item.sessionCount })))),
        h('div', { className: 'wdoctor-pathPair' },
          h(PathBlock, { label: t('pathOld'), value: item.path, tone: 'muted' }),
          h('div', { className: 'wdoctor-pairArrow', 'aria-hidden': true }, h(IconArrowRight, { size: 18 })),
          h(PathBlock, { label: t('pathNew'), value: target?.path || '', tone: 'strong' })),
        target?.existingWorkspace ? h('div', { className: 'wdoctor-note' },
          h(IconInfo, { size: 16 }),
          h('span', null, t('targetExisting', { title: target.title || target.path }))) : null,
        h('div', { className: 'wdoctor-cardFoot' },
          h('div', { className: 'wdoctor-metaRow' },
            h('span', { className: 'wdoctor-chip wdoctor-chip-' + confidence }, confidenceLabel(t, confidence)),
            ...reasons.map((label, index) => h('span', { key: label + index, className: 'wdoctor-chip' }, label))),
          h('div', { className: 'wdoctor-cardActions' },
            h('button', {
              type: 'button',
              className: 'wdoctor-btn wdoctor-btnSecondary',
              onClick: onChoose,
              disabled: anyBusy,
            }, h(IconFolder, { size: 16 }), t('chooseLocation')),
            h('button', {
              type: 'button',
              className: 'wdoctor-btn wdoctor-btnPrimary',
              onClick: onUpdate,
              disabled: anyBusy,
            }, h(IconLink, { size: 16 }), t('updateContinue')))))
    }

    function DeletedCard({ item, t, anyBusy, localeId, onDelete, onChoose }) {
      const recycled = item.status === 'recycled'
      const hints = Array.isArray(item.hints) ? item.hints : []
      const historyCount = item.recycleHistoryCount || 0
      const showHistory = historyCount > (recycled ? 1 : 0)
      return h('article', { className: 'wdoctor-card wdoctor-cardDeleted' },
        h('div', { className: 'wdoctor-cardHead' },
          h('div', { className: 'wdoctor-titleGroup' },
            h('div', { className: 'wdoctor-cardTitleRow' },
              h('div', { className: 'wdoctor-cardTitle' }, item.title),
              h(StatusBadge, { t, status: item.status })),
            h('div', { className: 'wdoctor-sessionText' }, t('sessions', { count: item.sessionCount })))),
        h('div', { className: 'wdoctor-singlePath' },
          h(PathBlock, { label: t('pathOld'), value: item.path, tone: 'muted' })),
        recycled && item.recycled?.deletedAt
          ? h('div', { className: 'wdoctor-recycleMeta' },
              h(IconTrash, { size: 16 }),
              h('span', null, t('deletedAt', {
                time: formatDate(item.recycled.deletedAt, localeId, { dateStyle: 'medium', timeStyle: 'short' }),
              })))
          : h('p', { className: 'wdoctor-bodyText' }, t('missingDesc')),
        hints.length > 0 ? h('div', { className: 'wdoctor-hints' },
          h('div', { className: 'wdoctor-hintsTitle' }, t('missingHints')),
          ...hints.map((hint, index) => h('div', { key: hint.path + index, className: 'wdoctor-hintRow' },
            h('span', { className: 'wdoctor-hintPath' }, hint.path),
            hint.existingWorkspace ? h('span', { className: 'wdoctor-chip wdoctor-chip-low' }, t('hintExisting')) : null,
            h('div', { className: 'wdoctor-metaRow' },
              ...reasonLabels(t, hint.reasons).map((label, reasonIndex) => h('span', { key: label + reasonIndex, className: 'wdoctor-chip' }, label)))))) : null,
        showHistory ? h('div', { className: 'wdoctor-fineNote' }, t('recycleHistory', { count: recycled ? historyCount - 1 : historyCount })) : null,
        h('div', { className: 'wdoctor-cardFoot' },
          h('div', { className: 'wdoctor-metaRow' }),
          h('div', { className: 'wdoctor-cardActions' },
            h('button', {
              type: 'button',
              className: 'wdoctor-btn wdoctor-btnSecondary',
              onClick: onChoose,
              disabled: anyBusy,
            }, h(IconFolder, { size: 16 }), t('chooseLocation')),
            h('button', {
              type: 'button',
              className: 'wdoctor-btn wdoctor-btnDangerOutline',
              onClick: onDelete,
              disabled: anyBusy,
            }, h(IconTrash, { size: 16 }), recycled ? t('oneClickDelete') : t('deleteRecord')))))
    }

    function HealthyRow({ item, t }) {
      return h('div', { className: 'wdoctor-healthyRow' },
        h('div', { className: 'wdoctor-healthyMain' },
          h('div', { className: 'wdoctor-healthyTitle' }, item.title),
          h('div', { className: 'wdoctor-healthyPath', title: item.path }, item.path),
          item.bridge ? h('div', { className: 'wdoctor-bridgeNote' }, h(IconLink, { size: 14 }), h('span', null, t('bridgeNote'))) : null),
        h('div', { className: 'wdoctor-healthySide' },
          h('span', { className: 'wdoctor-sessionText' }, t('sessions', { count: item.sessionCount })),
          h('span', { className: 'wdoctor-okIcon' }, h(IconCheck, { size: 18 }))))
    }

    const CSS = `
.wdoctor-page{position:relative;box-sizing:border-box;display:flex;flex-direction:column;width:100%;height:100%;min-height:0;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-family:inherit;font-size:14px;line-height:1.5;container-type:inline-size;container-name:wdoctor}
.wdoctor-page *{box-sizing:border-box}
.wdoctor-scroll{flex:1 1 auto;min-height:0;overflow-y:auto;scrollbar-gutter:stable}
.wdoctor-container{width:100%;max-width:1040px;margin:0 auto;padding:30px 32px 40px}
.wdoctor-header{display:flex;align-items:flex-start;justify-content:space-between;gap:18px;flex-wrap:wrap;margin-bottom:22px}
.wdoctor-titleWrap{display:flex;align-items:center;gap:14px;min-width:0}
.wdoctor-mark{width:48px;height:48px;flex:none;display:flex;align-items:center;justify-content:center;color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,var(--dsw-alias-bg-layer-1));border:1px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 18%,var(--dsw-alias-border-l1));border-radius:14px}
.wdoctor-titles{min-width:0}
.wdoctor-titles h1{margin:0;font-size:24px;line-height:1.25;font-weight:650;letter-spacing:-0.02em}
.wdoctor-subtitle{margin:5px 0 0;color:var(--dsw-alias-label-secondary);font-size:13px;line-height:1.55}
.wdoctor-headerActions{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding-top:4px}
.wdoctor-updated{color:var(--dsw-alias-label-secondary);font-size:12px;font-variant-numeric:tabular-nums}
.wdoctor-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:34px;padding:0 13px;border-radius:9px;border:1px solid transparent;font-family:inherit;font-size:13px;font-weight:600;line-height:1;white-space:nowrap;cursor:pointer;transition:background-color .15s ease,border-color .15s ease,color .15s ease,opacity .15s ease;text-decoration:none}
.wdoctor-btn:disabled{opacity:.55;cursor:not-allowed}
.wdoctor-btn:focus-visible,.wdoctor-iconBtn:focus-visible,.wdoctor-textBtn:focus-visible,.wdoctor-healthy summary:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.wdoctor-btnPrimary{background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base);border-color:var(--dsw-alias-brand-primary)}
.wdoctor-btnPrimary:hover:enabled{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 88%,var(--dsw-alias-label-primary))}
.wdoctor-btnSecondary{background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-border-l2)}
.wdoctor-btnSecondary:hover:enabled{background:var(--dsw-alias-bg-layer-2);border-color:var(--dsw-alias-label-secondary)}
.wdoctor-btnDanger{background:var(--dsw-alias-state-error-primary);color:var(--dsw-alias-bg-base);border-color:var(--dsw-alias-state-error-primary)}
.wdoctor-btnDanger:hover:enabled{background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 88%,var(--dsw-alias-label-primary))}
.wdoctor-btnDangerOutline{background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 7%,var(--dsw-alias-bg-layer-1));color:var(--dsw-alias-state-error-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 35%,var(--dsw-alias-border-l1))}
.wdoctor-btnDangerOutline:hover:enabled{background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 13%,var(--dsw-alias-bg-layer-1));border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 60%,var(--dsw-alias-border-l2))}
.wdoctor-iconBtn{display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;padding:0;border:0;border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer}
.wdoctor-iconBtn:hover:enabled{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
.wdoctor-iconBtn:disabled{opacity:.45;cursor:not-allowed}
.wdoctor-textBtn{padding:0;border:0;background:transparent;color:var(--dsw-alias-brand-primary);font:inherit;font-weight:600;cursor:pointer}
.wdoctor-textBtn:hover{text-decoration:underline;text-underline-offset:2px}
.wdoctor-summary{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px;margin-bottom:22px}
.wdoctor-stat{min-width:0;padding:12px 14px 13px;border:1px solid var(--dsw-alias-border-l1);border-radius:12px;background:var(--dsw-alias-bg-layer-1)}
.wdoctor-statLabel{color:var(--dsw-alias-label-secondary);font-size:12px;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.wdoctor-statValue{margin-top:3px;font-size:25px;line-height:1.15;font-weight:650;letter-spacing:-0.02em;font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-primary)}
.wdoctor-stat-warn .wdoctor-statValue{color:var(--dsw-alias-state-warn-primary)}
.wdoctor-stat-error .wdoctor-statValue{color:var(--dsw-alias-state-error-primary)}
.wdoctor-stat-ok .wdoctor-statValue{color:var(--dsw-alias-state-success-primary)}
.wdoctor-stat-brand .wdoctor-statValue{color:var(--dsw-alias-brand-primary)}
.wdoctor-section{margin-top:24px}
.wdoctor-sectionHead{display:flex;align-items:center;gap:8px;margin:0 0 10px;min-width:0}
.wdoctor-sectionHead h2{margin:0;font-size:14px;line-height:1.4;font-weight:650;letter-spacing:-0.005em}
.wdoctor-sectionDot{width:8px;height:8px;flex:none;border-radius:50%}
.wdoctor-dotWarn{background:var(--dsw-alias-state-warn-primary)}
.wdoctor-dotError{background:var(--dsw-alias-state-error-primary)}
.wdoctor-dotOk{background:var(--dsw-alias-state-success-primary)}
.wdoctor-countPill{flex:none;display:inline-flex;align-items:center;justify-content:center;min-width:22px;height:20px;padding:0 7px;border:1px solid var(--dsw-alias-border-l1);border-radius:999px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-size:11px;font-weight:600;font-variant-numeric:tabular-nums}
.wdoctor-list{display:flex;flex-direction:column;gap:10px}
.wdoctor-card{display:flex;flex-direction:column;gap:12px;min-width:0;padding:15px 17px 14px;border:1px solid var(--dsw-alias-border-l1);border-radius:14px;background:var(--dsw-alias-bg-layer-1);transition:border-color .15s ease,background-color .15s ease}
.wdoctor-card:hover{border-color:var(--dsw-alias-border-l2)}
.wdoctor-cardChanged{border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 25%,var(--dsw-alias-border-l1));background:linear-gradient(135deg,color-mix(in srgb,var(--dsw-alias-state-warn-primary) 4%,var(--dsw-alias-bg-layer-1)) 0%,var(--dsw-alias-bg-layer-1) 42%)}
.wdoctor-cardDeleted{border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 16%,var(--dsw-alias-border-l1))}
.wdoctor-cardHead{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;min-width:0}
.wdoctor-titleGroup{min-width:0;display:flex;flex-direction:column;gap:3px}
.wdoctor-cardTitleRow{display:flex;align-items:center;flex-wrap:wrap;gap:8px;min-width:0}
.wdoctor-cardTitle{min-width:0;font-size:15px;line-height:1.4;font-weight:650;overflow-wrap:anywhere}
.wdoctor-sessionText{color:var(--dsw-alias-label-secondary);font-size:12px;line-height:1.4;font-variant-numeric:tabular-nums}
.wdoctor-badge{display:inline-flex;align-items:center;white-space:nowrap;height:22px;padding:0 8px;border-radius:999px;border:1px solid transparent;font-size:11px;line-height:1;font-weight:600}
.wdoctor-badge-ok{color:var(--dsw-alias-state-success-primary);background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 11%,transparent);border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 24%,transparent)}
.wdoctor-badge-warn{color:var(--dsw-alias-state-warn-primary);background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 11%,transparent);border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 26%,transparent)}
.wdoctor-badge-error{color:var(--dsw-alias-state-error-primary);background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 10%,transparent);border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 25%,transparent)}
.wdoctor-badge-idle{color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-bg-layer-2);border-color:var(--dsw-alias-border-l1)}
.wdoctor-pathPair{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:center;gap:10px;min-width:0;padding:11px 13px;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-base)}
.wdoctor-pairArrow{display:flex;align-items:center;justify-content:center;color:var(--dsw-alias-label-secondary)}
.wdoctor-pathBlock{min-width:0;display:flex;flex-direction:column;gap:3px}
.wdoctor-pathLabel{color:var(--dsw-alias-label-secondary);font-size:11px;line-height:1.4;font-weight:600;letter-spacing:0.01em}
.wdoctor-pathValue{font-family:ui-monospace,SFMono-Regular,Consolas,"Liberation Mono",monospace;font-size:12px;line-height:1.55;word-break:break-all;overflow-wrap:anywhere}
.wdoctor-pathValue-muted{color:var(--dsw-alias-label-secondary)}
.wdoctor-pathValue-strong{color:var(--dsw-alias-label-primary);font-weight:600}
.wdoctor-singlePath{min-width:0;padding:11px 13px;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-base)}
.wdoctor-note,.wdoctor-recycleMeta{display:flex;align-items:flex-start;gap:7px;color:var(--dsw-alias-label-secondary);font-size:12.5px;line-height:1.55}
.wdoctor-note svg,.wdoctor-recycleMeta svg{flex:none;margin-top:2px}
.wdoctor-bodyText{margin:0;color:var(--dsw-alias-label-secondary);font-size:12.5px;line-height:1.6}
.wdoctor-cardFoot{display:flex;align-items:center;justify-content:space-between;gap:10px 14px;flex-wrap:wrap;min-width:0}
.wdoctor-metaRow{display:flex;align-items:center;flex-wrap:wrap;gap:6px;min-width:0}
.wdoctor-chip{display:inline-flex;align-items:center;max-width:100%;padding:2px 7px;border:1px solid var(--dsw-alias-border-l1);border-radius:6px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-size:11px;line-height:1.45;overflow-wrap:anywhere}
.wdoctor-chip-high{color:var(--dsw-alias-state-success-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 25%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 8%,transparent);font-weight:600}
.wdoctor-chip-medium{color:var(--dsw-alias-state-warn-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 26%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 8%,transparent);font-weight:600}
.wdoctor-chip-low{color:var(--dsw-alias-label-secondary);border-style:dashed;font-weight:500}
.wdoctor-cardActions{display:flex;align-items:center;justify-content:flex-end;flex-wrap:wrap;gap:8px;margin-left:auto}
.wdoctor-hints{display:flex;flex-direction:column;gap:6px;padding-top:10px;border-top:1px dashed var(--dsw-alias-border-l1);min-width:0}
.wdoctor-hintsTitle{color:var(--dsw-alias-label-secondary);font-size:12px;font-weight:600}
.wdoctor-hintRow{display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px;min-width:0;font-size:12px}
.wdoctor-hintPath{min-width:0;color:var(--dsw-alias-label-primary);font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:11.5px;word-break:break-all}
.wdoctor-fineNote{margin:0;color:var(--dsw-alias-label-secondary);font-size:11.5px;line-height:1.6}
.wdoctor-healthy{margin-top:24px;padding-top:15px;border-top:1px solid var(--dsw-alias-border-l1)}
.wdoctor-healthy summary{list-style:none;display:flex;align-items:center;gap:8px;cursor:pointer;color:var(--dsw-alias-label-secondary);font-size:13px;font-weight:600;border-radius:8px;padding:3px 2px}
.wdoctor-healthy summary::-webkit-details-marker{display:none}
.wdoctor-summaryLabel{min-width:0}
.wdoctor-summaryChevron{display:inline-flex;align-items:center;margin-left:2px;transition:transform .16s ease}
.wdoctor-healthy[open] .wdoctor-summaryChevron{transform:rotate(180deg)}
.wdoctor-healthyList{margin-top:6px}
.wdoctor-healthyRow{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:10px 2px;border-bottom:1px solid var(--dsw-alias-border-l1);min-width:0}
.wdoctor-healthyRow:last-child{border-bottom:0}
.wdoctor-healthyMain{min-width:0;display:flex;flex-direction:column;gap:2px}
.wdoctor-healthyTitle{min-width:0;font-size:13px;font-weight:600;line-height:1.45;overflow-wrap:anywhere}
.wdoctor-healthyPath{min-width:0;color:var(--dsw-alias-label-secondary);font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:11.5px;line-height:1.5;word-break:break-all}
.wdoctor-bridgeNote{display:flex;align-items:flex-start;gap:5px;margin-top:3px;color:var(--dsw-alias-state-success-primary);font-size:11.5px;line-height:1.5}
.wdoctor-bridgeNote svg{flex:none;margin-top:2px}
.wdoctor-healthySide{flex:none;display:flex;align-items:center;gap:10px}
.wdoctor-okIcon{display:inline-flex;color:var(--dsw-alias-state-success-primary)}
.wdoctor-footer{display:flex;align-items:flex-start;gap:8px;margin-top:26px;padding-top:14px;border-top:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary);font-size:12px;line-height:1.65}
.wdoctor-footerIcon{flex:none;margin-top:2px}
.wdoctor-footer .wdoctor-fineNote{margin-top:3px}
.wdoctor-notice{position:sticky;top:12px;z-index:30;display:flex;align-items:flex-start;gap:9px;padding:10px 11px;margin-bottom:14px;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-1);box-shadow:0 8px 26px color-mix(in srgb,var(--dsw-alias-label-primary) 10%,transparent);font-size:13px;line-height:1.55}
.wdoctor-notice:focus{outline:none}
.wdoctor-notice:focus-visible{outline:2px solid currentColor;outline-offset:2px}
.wdoctor-noticeSuccess{color:var(--dsw-alias-state-success-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 26%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 7%,var(--dsw-alias-bg-layer-1))}
.wdoctor-noticeError{color:var(--dsw-alias-state-error-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 28%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 7%,var(--dsw-alias-bg-layer-1))}
.wdoctor-noticeIcon{flex:none;display:inline-flex;margin-top:1px}
.wdoctor-noticeText{min-width:0;flex:1;overflow-wrap:anywhere}
.wdoctor-noticeClose{width:24px;height:24px;flex:none;margin-top:-1px;color:inherit}
.wdoctor-inlineError{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:14px;padding:9px 11px;border-radius:9px;border:1px solid color-mix(in srgb,var(--dsw-alias-state-error-primary) 26%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 7%,var(--dsw-alias-bg-layer-1));color:var(--dsw-alias-state-error-primary);font-size:12.5px}
.wdoctor-inlineError .wdoctor-textBtn{margin-left:auto}
.wdoctor-loading{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;min-height:340px;color:var(--dsw-alias-label-secondary);text-align:center}
.wdoctor-spinner{width:28px;height:28px;margin-bottom:4px;border:3px solid var(--dsw-alias-border-l2);border-top-color:var(--dsw-alias-brand-primary);border-radius:50%;animation:wdoctor-spin .8s linear infinite}
.wdoctor-loadingTitle{color:var(--dsw-alias-label-primary);font-size:14px;font-weight:600}
.wdoctor-loadingHint{font-size:12px}
@keyframes wdoctor-spin{to{transform:rotate(360deg)}}
.wdoctor-spin{display:inline-flex;animation:wdoctor-spin .8s linear infinite}
.wdoctor-empty{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:6px;padding:38px 22px 40px;border:1px solid var(--dsw-alias-border-l1);border-radius:16px;background:var(--dsw-alias-bg-layer-1)}
.wdoctor-empty h2{margin:5px 0 0;font-size:17px;font-weight:650;letter-spacing:-0.01em}
.wdoctor-empty p{margin:0;max-width:500px;color:var(--dsw-alias-label-secondary);font-size:13px;line-height:1.65}
.wdoctor-emptyIcon{display:flex;align-items:center;justify-content:center;width:56px;height:56px;border-radius:50%;color:var(--dsw-alias-state-success-primary);background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 11%,transparent);border:1px solid color-mix(in srgb,var(--dsw-alias-state-success-primary) 22%,transparent)}
.wdoctor-emptyIconMuted{color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-bg-layer-2);border-color:var(--dsw-alias-border-l1)}
.wdoctor-emptyOk{border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 22%,var(--dsw-alias-border-l1));background:linear-gradient(145deg,color-mix(in srgb,var(--dsw-alias-state-success-primary) 5%,var(--dsw-alias-bg-layer-1)),var(--dsw-alias-bg-layer-1) 60%)}
.wdoctor-errorState{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:7px;min-height:340px;padding:30px;border:1px solid color-mix(in srgb,var(--dsw-alias-state-error-primary) 24%,var(--dsw-alias-border-l1));border-radius:16px;background:var(--dsw-alias-bg-layer-1)}
.wdoctor-errorStateIcon{display:flex;align-items:center;justify-content:center;width:54px;height:54px;border-radius:50%;color:var(--dsw-alias-state-error-primary);background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 10%,transparent)}
.wdoctor-errorState h2{margin:5px 0 0;font-size:17px;font-weight:650}
.wdoctor-errorDetail{margin:0 0 8px;max-width:620px;color:var(--dsw-alias-label-secondary);font-size:12.5px;line-height:1.6;overflow-wrap:anywhere}
.wdoctor-modalBackdrop{position:fixed;inset:0;z-index:1200;display:flex;align-items:center;justify-content:center;padding:24px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 22%,transparent);animation:wdoctor-fade .14s ease-out}
@keyframes wdoctor-fade{from{opacity:0}to{opacity:1}}
.wdoctor-modal{position:relative;width:min(570px,100%);max-height:min(84vh,760px);overflow:auto;padding:23px 23px 20px;border:1px solid var(--dsw-alias-border-l2);border-radius:16px;background:var(--dsw-alias-bg-overlay,var(--dsw-alias-bg-layer-1));color:var(--dsw-alias-label-primary);box-shadow:0 18px 60px color-mix(in srgb,var(--dsw-alias-label-primary) 18%,transparent)}
.wdoctor-modal:focus{outline:none}
.wdoctor-modalClose{position:absolute;top:12px;right:12px}
.wdoctor-modalIcon{width:42px;height:42px;display:flex;align-items:center;justify-content:center;border-radius:12px;margin-bottom:12px;border:1px solid transparent}
.wdoctor-modalIconWarn{color:var(--dsw-alias-state-warn-primary);background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 11%,transparent);border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 22%,transparent)}
.wdoctor-modalIconError{color:var(--dsw-alias-state-error-primary);background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 10%,transparent);border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 22%,transparent)}
.wdoctor-modalTitle{margin:0;font-size:19px;line-height:1.35;font-weight:650;letter-spacing:-0.015em}
.wdoctor-modalSubtitle{margin:5px 0 15px;color:var(--dsw-alias-label-secondary);font-size:13px;line-height:1.6;overflow-wrap:anywhere}
.wdoctor-modalPaths{display:flex;flex-direction:column;gap:8px;margin-bottom:13px}
.wdoctor-modalArrow{display:none}
.wdoctor-modalPathBlock,.wdoctor-modalPaths .wdoctor-pathBlock{padding:10px 12px;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-base)}
.wdoctor-dialogNote{padding:10px 12px;margin-bottom:13px;border-radius:10px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-size:12.5px;line-height:1.6}
.wdoctor-dialogNoteWarn{border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 28%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 7%,var(--dsw-alias-bg-layer-1));color:var(--dsw-alias-label-primary)}
.wdoctor-steps{margin:0 0 12px;padding:0 0 0 21px;display:flex;flex-direction:column;gap:7px;color:var(--dsw-alias-label-primary);font-size:13px;line-height:1.6}
.wdoctor-steps li{padding-left:3px}
.wdoctor-steps li::marker{color:var(--dsw-alias-label-secondary);font-weight:600;font-size:12px}
.wdoctor-safetyList{list-style:none;margin:0 0 16px;padding:0;display:flex;flex-direction:column;gap:9px;font-size:13px;line-height:1.55}
.wdoctor-safetyList li{display:flex;align-items:flex-start;gap:8px}
.wdoctor-safetyList svg{flex:none;margin-top:2px;color:var(--dsw-alias-state-success-primary)}
.wdoctor-modal .wdoctor-fineNote{margin-bottom:16px}
.wdoctor-modalActions{display:flex;justify-content:flex-end;align-items:center;gap:8px;flex-wrap:wrap;margin-top:17px}
.wdoctor-scheduleBtn{gap:6px}
.wdoctor-scheduleChevron{display:inline-flex;align-items:center;color:var(--dsw-alias-label-secondary)}
.wdoctor-scheduleModal{width:min(500px,100%)}
.wdoctor-modalIconBrand{color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,transparent);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 22%,transparent)}
.wdoctor-radioList{display:flex;flex-direction:column;gap:8px;margin:14px 0 10px}
.wdoctor-radioRow{display:flex;align-items:center;gap:10px;min-height:42px;padding:9px 12px;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-base);cursor:pointer;font-size:13px;color:var(--dsw-alias-label-primary);transition:border-color .15s ease,background-color .15s ease}
.wdoctor-radioRow:hover{border-color:var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2)}
.wdoctor-radioRowActive{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-brand-primary) 6%,var(--dsw-alias-bg-layer-1))}
.wdoctor-radioRow input[type=radio]{width:17px;height:17px;margin:0;accent-color:var(--dsw-alias-brand-primary);flex:none}
.wdoctor-radioMain{display:flex;align-items:center;gap:10px;flex:1;min-width:0;cursor:pointer}
.wdoctor-radioLabel{font-size:13px;line-height:1.45;font-weight:500}
.wdoctor-radioRowCustom{flex-wrap:wrap;gap:10px 12px}
.wdoctor-radioRowCustom .wdoctor-radioMain{flex:0 0 auto}
.wdoctor-customControls{display:flex;align-items:center;gap:8px;margin-left:auto}
.wdoctor-numberInput,.wdoctor-selectInput{height:34px;border:1px solid var(--dsw-alias-border-l2);border-radius:8px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;padding:0 9px;outline:none}
.wdoctor-numberInput{width:88px;font-variant-numeric:tabular-nums}
.wdoctor-selectInput{padding-right:6px;cursor:pointer}
.wdoctor-numberInput:focus,.wdoctor-selectInput:focus{border-color:var(--dsw-alias-brand-primary);box-shadow:0 0 0 2px color-mix(in srgb,var(--dsw-alias-brand-primary) 18%,transparent)}
.wdoctor-numberInput:disabled,.wdoctor-selectInput:disabled{opacity:.55;cursor:not-allowed}
.wdoctor-scheduleHint{margin:2px 0 0}
.wdoctor-formError{margin:8px 0 0;color:var(--dsw-alias-state-error-primary);font-size:12px;line-height:1.5}
@container wdoctor (max-width:820px){.wdoctor-summary{grid-template-columns:repeat(3,minmax(0,1fr))}.wdoctor-container{padding:24px 22px 34px}}
@container wdoctor (max-width:680px){.wdoctor-pathPair{grid-template-columns:minmax(0,1fr);align-items:stretch}.wdoctor-pairArrow{transform:rotate(90deg);height:18px}.wdoctor-cardFoot{align-items:flex-start}.wdoctor-cardActions{margin-left:0}.wdoctor-headerActions{padding-top:0}}
@container wdoctor (max-width:480px){.wdoctor-container{padding:20px 15px 28px}.wdoctor-summary{grid-template-columns:repeat(2,minmax(0,1fr))}.wdoctor-titles h1{font-size:21px}.wdoctor-mark{width:43px;height:43px;border-radius:12px}.wdoctor-summaryLabel{white-space:normal}.wdoctor-healthyRow{align-items:flex-start}.wdoctor-healthySide{gap:7px}.wdoctor-btn{height:34px;padding:0 11px}.wdoctor-card{padding:13px 13px 12px}.wdoctor-modalBackdrop{padding:12px}.wdoctor-modal{padding:19px 16px 16px;border-radius:14px}}
@container wdoctor (max-width:480px){.wdoctor-customControls{margin-left:0;width:100%}.wdoctor-numberInput{flex:1;min-width:0}.wdoctor-selectInput{flex:1;min-width:0}}
@media (prefers-reduced-motion:reduce){.wdoctor-spinner,.wdoctor-spin{animation-duration:2.4s}.wdoctor-btn,.wdoctor-card,.wdoctor-summaryChevron,.wdoctor-modalBackdrop{transition:none;animation:none}}
`

    function apply(ctx) {
      const store = createStore()
      ctx.effect(() => ctx.locale.register(NS, dictionaries), 'workspace-doctor: dictionaries')
      const t = ctx.locale.bind(NS)

      let picker
      ctx.inject(['uiWorkspace'], (scoped) => {
        picker = scoped.uiWorkspace
        return () => {
          if (picker === scoped.uiWorkspace) picker = undefined
        }
      })
      const pickDirectory = () => {
        if (!picker || typeof picker.pickDirectory !== 'function') {
          return Promise.reject(new Error('directory picker unavailable'))
        }
        return picker.pickDirectory()
      }

      const MainPanel = (ownerProps) => h(Panel, { ...ownerProps, store, t, locale: ctx.locale, pickDirectory })
      const SidebarIcon = (ownerProps) => h(NavIcon, { ...ownerProps, store })

      ctx.slots.inject('main', () => ctx.slots.register({
        name: 'main',
        key: PANEL_ID,
        locale: NS,
      }, MainPanel))
      ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
        name: 'sidebar.panellist',
        id: PANEL_ID,
        order: 25,
        label: () => t('nav'),
        locale: NS,
      }, SidebarIcon))

      ctx.effect(() => {
        let disposed = false
        const tick = () => {
          if (!disposed && typeof document !== 'undefined' && document.visibilityState !== 'hidden') {
            // The Host returns its cached result until the configured interval is due.
            store.refresh()
          }
        }
        store.refresh()
        const timer = setInterval(tick, 60 * 60 * 1000)
        return () => {
          disposed = true
          clearInterval(timer)
          store.dispose()
        }
      }, 'workspace-doctor: daily scan check')
    }

    return {
      name: NS,
      inject: ['slots', 'locale'],
      apply,
    }
  },
})

import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import test from 'node:test'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const source = await fs.readFile(path.join(here, '..', 'client.js'), 'utf8')

function createFixtureScan() {
  return {
    scannedAt: '2026-12-17T13:00:00.000Z',
    platform: 'win32',
    summary: { total: 3, healthy: 1, changed: 1, recycled: 0, missing: 1, issues: 2 },
    capabilities: { recycleBin: true, directoryLinks: true },
    workspaces: [
      {
        workspaceId: 'changed-id',
        title: 'Renamed project',
        path: 'E:\\work\\old-name',
        sessionCount: 2,
        createdAt: '2026-12-01T00:00:00.000Z',
        updatedAt: '2026-12-16T00:00:00.000Z',
        bridge: null,
        status: 'changed',
        pathExists: false,
        target: {
          path: 'E:\\work\\new-name',
          workspaceId: null,
          title: null,
          existingWorkspace: false,
          confidence: 'high',
          reasons: ['same-identity', 'content-similar'],
          score: 100,
        },
        hints: [],
        recycled: null,
        recycleHistoryCount: 0,
      },
      {
        workspaceId: 'missing-id',
        title: 'Deleted project',
        path: 'E:\\work\\deleted',
        sessionCount: 3,
        createdAt: '2026-12-02T00:00:00.000Z',
        updatedAt: '2026-12-10T00:00:00.000Z',
        bridge: null,
        status: 'missing',
        pathExists: false,
        target: null,
        hints: [{
          path: 'E:\\work\\deleted (2)',
          workspaceId: 'healthy-id',
          title: 'Existing target',
          existingWorkspace: true,
          confidence: 'low',
          reasons: ['name-renamed-copy'],
          score: 45,
        }],
        recycled: null,
        recycleHistoryCount: 2,
      },
      {
        workspaceId: 'healthy-id',
        title: 'Healthy project',
        path: 'E:\\work\\healthy',
        sessionCount: 1,
        createdAt: '2026-12-03T00:00:00.000Z',
        updatedAt: '2026-12-15T00:00:00.000Z',
        bridge: null,
        status: 'ok',
        pathExists: true,
        target: null,
        hints: [],
        recycled: null,
        recycleHistoryCount: 0,
      },
    ],
  }
}

function loadClient(options = {}) {
  const fixture = options.fixture ?? createFixtureScan()
  let moduleDefinition = null
  globalThis.window = {
    __ModuleLoader__: { load(definition) { moduleDefinition = definition } },
    addEventListener() {},
    removeEventListener() {},
  }
  globalThis.document = {
    visibilityState: 'visible',
    baseURI: 'http://127.0.0.1/',
    addEventListener() {},
    removeEventListener() {},
  }
  globalThis.fetch = async (url, init) => {
    const body = JSON.parse(init.body)
    assert.equal(url, '/workspace-doctor/api')
    if (body.op === 'scan') return { ok: true, status: 200, json: async () => ({ ok: true, data: fixture }) }
    if (body.op === 'preview-relink') {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          ok: true,
          data: {
            oldWorkspaceId: 'missing-id',
            oldTitle: 'Deleted project',
            oldPath: 'E:\\work\\deleted',
            sessionCount: 3,
            path: body.newPath,
            existingWorkspace: true,
            workspaceId: 'healthy-id',
            title: 'Healthy project',
          },
        }),
      }
    }
    throw new Error(`unexpected op ${body.op}`)
  }

  vm.runInThisContext(source, { filename: 'client.js' })
  assert.ok(moduleDefinition, 'client module should register with __ModuleLoader__')
  assert.equal(moduleDefinition.id, '@local/dsh-workspace-doctor')

  let mountedDialog = options.dialog ?? null
  const hookState = { index: 0, refs: [] }
  const react = {
    createElement(type, props, ...children) {
      return { type, props: { ...(props ?? {}), children: children.flat(Infinity) } }
    },
    useState(initial) {
      const index = hookState.index++
      if (index === 1 && mountedDialog !== null) return [mountedDialog, () => {}]
      return [initial, () => {}]
    },
    useEffect() {},
    useRef(initial) {
      const index = hookState.index++
      if (!(index in hookState.refs)) hookState.refs[index] = { current: initial }
      return hookState.refs[index]
    },
    useCallback(fn) { return fn },
  }
  const plugin = moduleDefinition.factory((id) => {
    if (id === 'react') return react
    throw new Error(`unexpected require ${id}`)
  })
  assert.deepEqual(plugin.inject, ['slots', 'locale'])

  const registrations = []
  let dictionaries = null
  const cleanups = []
  const ctx = {
    effect(fn) {
      const cleanup = fn()
      if (typeof cleanup === 'function') cleanups.push(cleanup)
    },
    inject(deps, fn) {
      const cleanup = fn({ uiWorkspace: { pickDirectory: async () => null } })
      if (typeof cleanup === 'function') cleanups.push(cleanup)
    },
    locale: {
      register(namespace, value) {
        assert.equal(namespace, 'workspace-doctor')
        dictionaries = value
        return () => {}
      },
      bind() {
        return (key, params) => {
          const template = dictionaries.zh[key] ?? key
          return params ? template.replace(/\{(\w+)\}/g, (match, name) => name in params ? String(params[name]) : match) : template
        }
      },
    },
    slots: {
      inject(_name, fn) { return fn() },
      register(registration, component) {
        registrations.push({ registration, component })
        return () => {}
      },
    },
  }
  plugin.apply(ctx)
  assert.equal(registrations.length, 2)
  assert.equal(registrations[0].registration.name, 'main')
  assert.equal(registrations[0].registration.key, 'workspace-doctor')
  assert.equal(registrations[1].registration.name, 'sidebar.panellist')
  assert.equal(registrations[1].registration.id, 'workspace-doctor')
  assert.equal(registrations[1].registration.label(), '工作区体检')
  assert.equal(dictionaries.zh.statIssues, '待处理合计')
  return { registrations, react, hookState, fixture, cleanups }
}

function expand(node) {
  if (node === null || node === undefined || node === false) return null
  if (Array.isArray(node)) return node.map(expand).filter(value => value !== null)
  if (typeof node !== 'object') return node
  if (typeof node.type === 'function') return expand(node.type(node.props))
  return {
    type: node.type,
    props: node.props,
    children: node.props.children.map(expand).filter(value => value !== null),
  }
}

function textOf(node) {
  if (node === null || node === undefined) return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(textOf).join(' ')
  if (node.type === 'style') return ''
  return node.children.map(textOf).join(' ')
}

test('client module registers slots, translates labels and renders issue cards', async (t) => {
  const loaded = loadClient()
  t.after(() => loaded.cleanups.forEach(cleanup => cleanup()))
  const { registrations, react, hookState } = loaded
  await new Promise(resolve => setTimeout(resolve, 15))
  const panel = registrations.find(entry => entry.registration.name === 'main').component
  hookState.index = 0
  hookState.refs = []
  const tree = expand(react.createElement(panel, {}))
  const text = textOf(tree)
  assert.match(text, /工作区体检/)
  assert.match(text, /待处理合计/)
  assert.match(text, /Renamed project/)
  assert.match(text, /更新并继续/)
  assert.match(text, /Deleted project/)
  assert.match(text, /删除记录/)
  assert.match(text, /发现的相似目录/)
  assert.doesNotMatch(text, /一键删除/)

  const nav = registrations.find(entry => entry.registration.name === 'sidebar.panellist').component
  hookState.index = 0
  hookState.refs = []
  const navTree = expand(react.createElement(nav, { size: 20 }))
  assert.equal(navTree.type, 'svg')
})

test('delete dialog defaults focus to Cancel and describes record-only cleanup', async (t) => {
  const fixture = createFixtureScan()
  const loaded = loadClient({
    fixture,
    dialog: { type: 'remove', item: fixtureMissing(fixture) },
  })
  t.after(() => loaded.cleanups.forEach(cleanup => cleanup()))
  const { registrations, react, hookState } = loaded
  await new Promise(resolve => setTimeout(resolve, 15))
  const panel = registrations.find(entry => entry.registration.name === 'main').component
  hookState.index = 0
  hookState.refs = []
  const tree = expand(react.createElement(panel, {}))
  const text = textOf(tree)
  assert.match(text, /删除这条 DSH 工作区记录/)
  assert.match(text, /不删除任何真实文件，也不清空或修改回收站/)
  const json = JSON.stringify(tree)
  const autofocusIndex = json.indexOf('"data-autofocus":"true"')
  assert.ok(autofocusIndex > 0)
  const focusedButton = json.slice(Math.max(0, autofocusIndex - 300), autofocusIndex + 120)
  assert.match(focusedButton, /wdoctor-btnSecondary/)
  assert.match(focusedButton, /取消/)
})

test('manual relink preview uses target info, labels the picked path and keeps confirm focus', async (t) => {
  const fixture = createFixtureScan()
  const loaded = loadClient({
    fixture,
    dialog: {
      type: 'relink',
      item: fixtureMissing(fixture),
      newPath: 'E:\\work\\healthy',
      fromSuggestion: false,
      targetInfo: {
        existingWorkspace: true,
        workspaceId: 'healthy-id',
        title: 'Healthy project',
        path: 'E:\\work\\healthy',
      },
    },
  })
  t.after(() => loaded.cleanups.forEach(cleanup => cleanup()))
  const { registrations, react, hookState } = loaded
  await new Promise(resolve => setTimeout(resolve, 15))
  const panel = registrations.find(entry => entry.registration.name === 'main').component
  hookState.index = 0
  hookState.refs = []
  const tree = expand(react.createElement(panel, {}))
  const text = textOf(tree)
  assert.match(text, /所选路径/)
  assert.match(text, /目标路径已有工作区「Healthy project」/)
  assert.match(text, /确认更新/)
  const json = JSON.stringify(tree)
  const autofocusIndex = json.indexOf('"data-autofocus":"true"')
  assert.ok(autofocusIndex > 0)
  const focusedButton = json.slice(Math.max(0, autofocusIndex - 300), autofocusIndex + 120)
  assert.match(focusedButton, /wdoctor-btnPrimary/)
  assert.match(focusedButton, /确认更新/)
})

test('in-place relink dialog explains that the sidebar workspace is updated without creating another workspace', async (t) => {
  const fixture = createFixtureScan()
  const changed = fixture.workspaces.find(item => item.status === 'changed')
  changed.title = 'old-name'
  const loaded = loadClient({
    fixture,
    dialog: {
      type: 'relink',
      item: changed,
      newPath: 'E:\\work\\liangha',
      fromSuggestion: true,
      targetInfo: {
        existingWorkspace: false,
        workspaceId: null,
        title: null,
        path: 'E:\\work\\liangha',
      },
    },
  })
  t.after(() => loaded.cleanups.forEach(cleanup => cleanup()))
  const { registrations, react, hookState } = loaded
  await new Promise(resolve => setTimeout(resolve, 15))
  const panel = registrations.find(entry => entry.registration.name === 'main').component
  hookState.index = 0
  hookState.refs = []
  const tree = expand(react.createElement(panel, {}))
  const text = textOf(tree)
  assert.match(text, /不会新建 DSH 工作区/)
  assert.match(text, /路径原地更新为新位置/)
  assert.match(text, /保留工作区 ID、排序和 2 个会话/)
  assert.match(text, /同步改为「liangha」/)
  assert.match(text, /确认更新/)
})

test('schedule dialog offers hour/day/week presets and a custom number with hour/day/month units', async (t) => {
  const fixture = createFixtureScan()
  fixture.scanInterval = { value: 6, unit: 'hours' }
  const loaded = loadClient({ fixture, dialog: { type: 'schedule' } })
  t.after(() => loaded.cleanups.forEach(cleanup => cleanup()))
  const { registrations, react, hookState } = loaded
  await new Promise(resolve => setTimeout(resolve, 15))
  const panel = registrations.find(entry => entry.registration.name === 'main').component
  hookState.index = 0
  hookState.refs = []
  const tree = expand(react.createElement(panel, {}))
  const text = textOf(tree)
  assert.match(text, /自动扫描：每 6 小时/)
  assert.match(text, /自动扫描频率/)
  assert.match(text, /每小时（1 小时）/)
  assert.match(text, /每 6 小时/)
  assert.match(text, /每天（24 小时）/)
  assert.match(text, /每周（7 天）/)
  assert.match(text, /自定义/)
  assert.match(text, /保存频率/)
  const json = JSON.stringify(tree)
  assert.match(json, /"type":"number"/)
  assert.match(json, /"type":"radio"/)
  assert.match(json, /"value":"hours"/)
  assert.match(json, /"value":"days"/)
  assert.match(json, /"value":"months"/)
})

function fixtureMissing(fixture) {
  return fixture.workspaces.find(item => item.workspaceId === 'missing-id')
}

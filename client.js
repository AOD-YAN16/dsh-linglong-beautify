/**
 * 玲珑美化 · Client 半边。
 *
 * 四件事：
 *
 * 1. 配色：三套色系（晨樱 / 月白 / 青瓷），每套各自的浅色与深色。所有 token 从
 *    每套的十来颗种子色推出来，保证同一套里的底色、边框、气泡、代码块、滚动条
 *    是同一个调子。覆盖层只叠在宿主当前主题之上，不注册、不切换主题。
 * 2. 装饰：frame 级 `shell.overlay` 上的柔光、纸纹和花瓣，全部点击穿透。
 * 3. 侧栏小花：把侧栏左上角的 logo 换成四瓣小花（`sidebar.brand.mark` 槽）。
 * 4. 设置页：Settings › Plugins › 玲珑美化，改完立刻生效，并 POST 给 Host 存到
 *    `$DSH_HOME/linglong-beautify.json`。
 */
window.__ModuleLoader__.load({
  id: 'dsh-linglong-beautify',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    /** Host route that persists the preference document. */
    const ROUTE = '/linglong-beautify'

    /** Must match the Host whitelist in index.js. */
    const DEFAULTS = {
      palette: 'chenying',
      bloom: true,
      grain: true,
      petals: true,
      petalCount: 6,
      petalSpeed: 'normal',
      brandMark: true,
    }
    const PALETTE_ORDER = ['chenying', 'yuebai', 'qingci']
    const PALETTE_LABEL = { chenying: '晨樱', yuebai: '月白', qingci: '青瓷' }
    const PETAL_COUNTS = [4, 6, 10]
    const SPEED_SCALE = { slow: 1.45, normal: 1, fast: 0.62 }
    const SPEED_LABEL = { slow: '慢', normal: '常速', fast: '快' }

    /**
     * 每套色系的种子色。layer-1 在浅色里恒为白，深色里是一层浮起的表面。
     * 品牌色按「白字可读」选过：晨樱 #a94c66（5.4:1）、月白 #4a6b8a（5.2:1）、
     * 青瓷 #4f7d6e（4.7:1）；深色对应 #b25a75 / #54799b / #4d7d6d（都 ≥ 4.5:1）。
     */
    const SEEDS = {
      chenying: {
        light: {
          base: '#fbf6f2', layer1: '#ffffff', layer2: '#f6eee9', overlay: '#fffdfb',
          sidebar: '#f7f0eb', accent: '#a94c66', accentHover: '#8f3f57', link: '#8f3f57',
          text1: '#382d32', text2: '#78636c', text3: '#7b6770', caption: '#9c8a92', ink: '#392c33',
        },
        dark: {
          base: '#181216', layer1: '#211a1f', layer2: '#292027', overlay: '#271f25',
          sidebar: '#1d161b', accent: '#b25a75', accentHover: '#a04e68', link: '#c4718c',
          text1: '#f4ecef', text2: '#b7a3ac', text3: '#a48f98', caption: '#8f7b84', ink: '#3a2c33',
        },
      },
      yuebai: {
        light: {
          base: '#f7f9fb', layer1: '#ffffff', layer2: '#eef2f7', overlay: '#fdfeff',
          sidebar: '#f2f5f9', accent: '#4a6b8a', accentHover: '#3b5873', link: '#3b5873',
          text1: '#27313b', text2: '#5c6a78', text3: '#5f6c7a', caption: '#93a0ac', ink: '#2c343d',
        },
        dark: {
          base: '#10151b', layer1: '#171e26', layer2: '#1d262f', overlay: '#1b232c',
          sidebar: '#131a21', accent: '#54799b', accentHover: '#456487', link: '#9dbbd9',
          text1: '#eef3f8', text2: '#aebbca', text3: '#a2b0be', caption: '#8695a4', ink: '#222b34',
        },
      },
      qingci: {
        light: {
          base: '#f6f8f4', layer1: '#ffffff', layer2: '#edf2ec', overlay: '#fdfefc',
          sidebar: '#f1f4ef', accent: '#4f7d6e', accentHover: '#3f6a5b', link: '#3f6a5b',
          text1: '#26332d', text2: '#5f6f68', text3: '#5b6b63', caption: '#8e9c95', ink: '#2b3531',
        },
        dark: {
          base: '#0f1512', layer1: '#161e1a', layer2: '#1c2622', overlay: '#1a231f',
          sidebar: '#121a16', accent: '#4d7d6d', accentHover: '#3f6a5b', link: '#8fbfae',
          text1: '#edf4f0', text2: '#a9b8b1', text3: '#9dada5', caption: '#7f8f88', ink: '#20302a',
        },
      },
    }

    // ---------------------------------------------------------------- colours

    function rgb(hex) {
      const match = /^#([0-9a-f]{6})$/i.exec(hex)
      if (match === null) return [0, 0, 0]
      const value = Number.parseInt(match[1], 16)
      return [(value >> 16) & 255, (value >> 8) & 255, value & 255]
    }

    /** Linear-ish sRGB blend: `t` of the way from `a` towards `b`. */
    function mix(a, b, t) {
      const from = rgb(a)
      const to = rgb(b)
      const channel = (index) => {
        const value = Math.round(from[index] + (to[index] - from[index]) * t)
        return value.toString(16).padStart(2, '0')
      }
      return `#${channel(0)}${channel(1)}${channel(2)}`
    }

    /** The same colour with an alpha channel. */
    function fade(hex, alpha) {
      const [red, green, blue] = rgb(hex)
      return `rgba(${red}, ${green}, ${blue}, ${alpha})`
    }

    /** Collapse one seed into the ~50 tokens this skin covers. */
    function tokensFor(seed, dark) {
      return {
        '--dsw-alias-bg-base': seed.base,
        '--dsw-alias-bg-layer-1': seed.layer1,
        '--dsw-alias-bg-layer-2': seed.layer2,
        // Lighter than layer-2 in both schemes: the host uses layer-3 for inputs,
        // hovers and badges above nested surfaces.
        '--dsw-alias-bg-layer-3': mix(seed.layer2, '#ffffff', dark ? 0.07 : 0.4),
        '--dsw-alias-bg-overlay': seed.overlay,
        '--dsw-alias-bg-module-platform': seed.layer2,
        '--dsw-alias-border-l1': mix(seed.base, seed.text1, 0.08),
        '--dsw-alias-border-l2': mix(seed.base, seed.text1, 0.17),

        '--dsw-alias-brand-primary': seed.accent,
        '--dsw-alias-brand-primary-new-colorprimary-new-color': seed.link,
        '--dsw-alias-button-info-fill': seed.accent,
        '--dsw-alias-button-info-hover': seed.accentHover,
        '--dsw-alias-link': seed.link,
        '--dsw-alias-state-business-primary': seed.link,
        '--dsw-alias-state-business-tertiary': mix(seed.base, seed.accent, dark ? 0.18 : 0.1),
        '--dsw-alias-trajectory-accent': seed.link,
        '--dsw-alias-toast-action': mix(seed.accent, '#ffffff', 0.42),
        '--dsw-alias-label-deep-diving': seed.link,
        '--dsw-alias-label-deep-diving-shimmer': mix(seed.accent, seed.base, 0.35),

        '--dsw-alias-label-primary': seed.text1,
        '--dsw-alias-label-secondary': seed.text2,
        '--dsw-alias-label-tertiary': seed.text3,
        '--dsw-alias-label-caption': seed.caption,

        '--dsw-specific-bubble': mix(seed.base, seed.accent, dark ? 0.12 : 0.07),
        '--dsw-specific-bubble-highlight': mix(seed.base, seed.accent, dark ? 0.2 : 0.15),
        '--dsw-specific-sidebar-fill': seed.sidebar,
        '--dsw-specific-sidebar-nav-item-active': mix(seed.sidebar, seed.accent, 0.07),
        '--dsw-specific-sidebar-nav-item-active-accent': mix(seed.sidebar, seed.accent, 0.13),
        '--dsw-specific-input-major': seed.layer1,
        '--dsw-specific-selector': seed.layer2,
        '--dsw-specific-tip': seed.layer2,
        '--dsw-menu-surface-fill': fade(seed.layer1, dark ? 0.64 : 0.72),
        '--dsw-alias-menu-group-header-fill': fade(seed.layer1, 0.94),
        '--dsw-alias-card-fill': mix(seed.base, seed.layer2, 0.6),
        '--dsw-alias-toast-bg': seed.ink,
        '--dsw-alias-tooltip-bg': seed.ink,
        '--dsw-alias-hovercard-bg': mix(seed.ink, seed.base, 0.08),

        '--dsw-alias-markdown-code-block': seed.layer2,
        '--dsw-alias-markdown-code-block-banner': mix(seed.base, seed.layer2, 0.35),
        '--dsw-alias-markdown-inline-code': mix(seed.base, seed.layer2, 0.55),
        '--dsw-alias-markdown-citation': mix(seed.base, seed.accent, 0.09),
        '--dsw-alias-markdown-tag': mix(seed.base, seed.accent, 0.14),
        '--dsw-alias-markdown-placeholder': seed.layer2,
        '--dsw-alias-markdown-code-segment-selected': mix(seed.base, seed.layer1, 0.45),
        '--dsw-alias-markdown-code-segment-unselected': seed.layer2,

        '--dsw-alias-scrollbar-bg-l1': mix(seed.base, seed.text1, 0.2),
        '--dsw-alias-scrollbar-bg-l2': mix(seed.base, seed.text1, 0.2),
        '--dsw-alias-scrollbar-hover-l1': mix(seed.base, seed.text1, 0.32),
        '--dsw-alias-scrollbar-hover-l2': mix(seed.base, seed.text1, 0.32),
      }
    }

    /** Compose one palette into the `{ light, dark }` pairs `overrideTokens` wants. */
    function paletteTokens(id) {
      const seeds = SEEDS[id] || SEEDS.chenying
      const light = tokensFor(seeds.light, false)
      const dark = tokensFor(seeds.dark, true)
      const tokens = {}
      for (const name of Object.keys(light)) tokens[name] = { light: light[name], dark: dark[name] }
      return tokens
    }

    // ------------------------------------------------------------------ state

    let settings = { ...DEFAULTS }
    /** The durable document's real path, as reported by the Host route. */
    let settingsPath = ''
    /** Fields the user changed, so a late load never overwrites their edit. */
    const touched = new Set()
    const listeners = new Set()

    let saveTimer = null
    let retryTimer = null
    let saveState = { kind: 'idle', message: '' }
    const saveListeners = new Set()
    const pathListeners = new Set()

    function normalize(raw) {
      const input = raw !== null && typeof raw === 'object' ? raw : {}
      const pick = (value, allowed, fallback) => (allowed.includes(value) ? value : fallback)
      const bool = (value, fallback) => (typeof value === 'boolean' ? value : fallback)
      return {
        palette: pick(input.palette, PALETTE_ORDER, DEFAULTS.palette),
        bloom: bool(input.bloom, DEFAULTS.bloom),
        grain: bool(input.grain, DEFAULTS.grain),
        petals: bool(input.petals, DEFAULTS.petals),
        petalCount: pick(input.petalCount, PETAL_COUNTS, DEFAULTS.petalCount),
        petalSpeed: pick(input.petalSpeed, Object.keys(SPEED_SCALE), DEFAULTS.petalSpeed),
        brandMark: bool(input.brandMark, DEFAULTS.brandMark),
      }
    }

    function publish() {
      for (const listener of [...listeners]) {
        try {
          listener()
        } catch (error) {
          // A listener fault must not break the others.
        }
      }
    }

    function setSaveState(next) {
      saveState = next
      for (const listener of [...saveListeners]) {
        try {
          listener()
        } catch (error) {
          // ignore
        }
      }
    }

    function scheduleSave() {
      if (saveTimer !== null) clearTimeout(saveTimer)
      setSaveState({ kind: 'saving', message: '正在保存…' })
      saveTimer = setTimeout(async () => {
        saveTimer = null
        try {
          const response = await fetch(ROUTE, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(settings),
          })
          if (!response.ok) throw new Error(`HTTP ${response.status}`)
          setSaveState({ kind: 'ok', message: '已保存' })
        } catch (error) {
          const message = error && error.message ? error.message : String(error)
          setSaveState({ kind: 'error', message: `保存失败：${message}` })
        }
      }, 300)
    }

    /** Publish the Host-reported settings path to any open settings page. */
    function setPath(next) {
      if (typeof next !== 'string' || next === '' || next === settingsPath) return
      settingsPath = next
      for (const listener of [...pathListeners]) {
        try {
          listener()
        } catch (error) {
          // ignore
        }
      }
    }

    /** Merge a patch, publish it to every live surface, and optionally persist it. */
    function setSettings(patch, persist) {
      if (persist === true) {
        for (const key of Object.keys(patch)) touched.add(key)
      }
      const next = normalize({ ...settings, ...patch })
      if (JSON.stringify(next) === JSON.stringify(settings)) return
      settings = next
      publish()
      if (persist === true) scheduleSave()
    }

    /** Read the durable document once; retry a couple of times while the route boots. */
    function loadSettings() {
      let attempts = 0
      const attempt = () => {
        fetch(ROUTE, { headers: { accept: 'application/json' } })
          .then((response) => {
            if (!response.ok) throw new Error(`HTTP ${response.status}`)
            return response.json()
          })
          .then((data) => {
            if (data === null || data.settings === undefined) return
            setPath(data.path)
            // Only adopt fields the user has not already changed on this page.
            const merged = { ...settings }
            for (const key of Object.keys(data.settings)) {
              if (!touched.has(key)) merged[key] = data.settings[key]
            }
            setSettings(merged, false)
          })
          .catch(() => {
            attempts += 1
            if (attempts <= 3) {
              retryTimer = setTimeout(attempt, 700)
            }
          })
      }
      attempt()
    }

    // ------------------------------------------------------------------- hooks

    function useSettings() {
      const [value, setValue] = React.useState(settings)
      React.useEffect(() => {
        const listener = () => setValue(settings)
        listeners.add(listener)
        return () => listeners.delete(listener)
      }, [])
      return value
    }

    function useSaveState() {
      const [value, setValue] = React.useState(saveState)
      React.useEffect(() => {
        const listener = () => setValue(saveState)
        saveListeners.add(listener)
        return () => saveListeners.delete(listener)
      }, [])
      return value
    }

    function usePath() {
      const [value, setValue] = React.useState(settingsPath)
      React.useEffect(() => {
        const listener = () => setValue(settingsPath)
        pathListeners.add(listener)
        return () => pathListeners.delete(listener)
      }, [])
      return value
    }

    // ---------------------------------------------------------------- artwork

    const PETAL_PATH = 'M18 4.8C20.4 8.2 22 12.2 22 15.4 22 17.3 20.3 18 18 18 15.7 18 14 17.3 14 15.4 14 12.2 15.6 8.2 18 4.8Z'

    /** Ten fixed tracks; the density setting picks the first 4, 6 or 10. */
    const PETALS = [
      { left: '5%', size: 9, duration: 34, delay: -4, opacity: 0.17 },
      { left: '14%', size: 7, duration: 43, delay: -19, opacity: 0.13 },
      { left: '26%', size: 11, duration: 37, delay: -9, opacity: 0.15 },
      { left: '38%', size: 8, duration: 46, delay: -27, opacity: 0.12 },
      { left: '50%', size: 10, duration: 31, delay: -15, opacity: 0.16 },
      { left: '61%', size: 6, duration: 40, delay: -2, opacity: 0.11 },
      { left: '70%', size: 9, duration: 36, delay: -22, opacity: 0.14 },
      { left: '78%', size: 7, duration: 48, delay: -12, opacity: 0.1 },
      { left: '87%', size: 10, duration: 33, delay: -30, opacity: 0.15 },
      { left: '95%', size: 6, duration: 44, delay: -7, opacity: 0.1 },
    ]

    const STYLE = `
.llb-root { position: fixed; inset: 0; z-index: 0; overflow: hidden; pointer-events: none; }
.llb-bloom {
  position: absolute; inset: 0;
  background:
    radial-gradient(125% 85% at 88% -12%,
      color-mix(in oklab, var(--dsw-alias-brand-primary) 10%, transparent),
      transparent 58%),
    radial-gradient(85% 60% at 46% 112%,
      color-mix(in oklab, var(--dsw-alias-brand-primary) 7%, transparent),
      transparent 62%);
}
.llb-grain {
  position: absolute; inset: 0;
  opacity: .04;
  mix-blend-mode: soft-light;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='g'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='180' height='180' filter='url(%23g)'/%3E%3C/svg%3E");
  background-size: 180px 180px;
}
.llb-petal {
  position: absolute; top: -24px; display: block;
  border-radius: 100% 0 100% 0;
  background: color-mix(in oklab, var(--dsw-alias-brand-primary) 60%, transparent);
  animation-name: llb-fall;
  animation-timing-function: linear;
  animation-iteration-count: infinite;
  will-change: transform;
}
@keyframes llb-fall {
  0% { transform: translate3d(0, -8vh, 0) rotate(0deg); }
  100% { transform: translate3d(2vw, 112vh, 0) rotate(420deg); }
}
::selection { background: color-mix(in srgb, var(--dsw-alias-brand-primary) 30%, transparent); }
@media (max-width: 860px) { .llb-petal { display: none; } }
@media (prefers-reduced-motion: reduce) { .llb-petal { display: none; } }
`

    /** Four-petal blossom used both in the corner and as the sidebar mark. */
    function blossom(size, className) {
      const petals = [0, 90, 180, 270].map((angle) =>
        h('path', {
          key: angle,
          transform: `rotate(${angle} 18 18)`,
          d: PETAL_PATH,
          style: { fill: 'var(--dsw-alias-brand-primary)' },
        }),
      )
      return h(
        'svg',
        { className, width: size, height: size, viewBox: '0 0 36 36', 'aria-hidden': true, style: { display: 'block' } },
        petals,
        h('circle', { cx: 18, cy: 18, r: 3.4, style: { fill: 'var(--dsw-alias-bg-base)' } }),
      )
    }

    /** Sidebar brand mark occupant; the shell hands it a square edge length. */
    function BrandMark(props) {
      const size = props !== null && typeof props === 'object' && typeof props.size === 'number' ? props.size : 22
      return blossom(size, 'llb-mark')
    }

    /** Ambient layer: every decoration the settings enable, all click-through. */
    function Ambient() {
      const current = useSettings()
      const scale = SPEED_SCALE[current.petalSpeed] || 1
      return h(
        React.Fragment,
        null,
        h('style', null, STYLE),
        h(
          'div',
          { className: 'llb-root', 'aria-hidden': true, style: { pointerEvents: 'none' } },
          current.bloom ? h('div', { className: 'llb-bloom' }) : null,
          current.grain ? h('div', { className: 'llb-grain' }) : null,
          current.petals
            ? PETALS.slice(0, current.petalCount).map((petal) =>
                h('span', {
                  key: petal.left,
                  className: 'llb-petal',
                  style: {
                    left: petal.left,
                    width: `${petal.size}px`,
                    height: `${petal.size}px`,
                    opacity: petal.opacity,
                    animationDuration: `${(petal.duration * scale).toFixed(1)}s`,
                    animationDelay: `${petal.delay}s`,
                  },
                }))
            : null,
        ),
      )
    }

    // ---------------------------------------------------------- settings page

    const PAGE = {
      page: {
        display: 'flex',
        flexDirection: 'column',
        gap: '22px',
        padding: '24px',
        maxWidth: '860px',
        color: 'var(--dsw-alias-label-primary)',
      },
      title: { margin: 0, fontSize: '16px', fontWeight: 600, lineHeight: 1.4 },
      hint: { margin: '6px 0 0', fontSize: '12px', lineHeight: 1.6, color: 'var(--dsw-alias-label-secondary)' },
      section: { display: 'flex', flexDirection: 'column', gap: '10px' },
      sectionTitle: { margin: 0, fontSize: '13px', fontWeight: 600, lineHeight: 1.4 },
      row: { display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' },
      toggle: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '14px',
        width: '100%',
        boxSizing: 'border-box',
        padding: '11px 14px',
        border: '1px solid var(--dsw-alias-border-l1)',
        borderRadius: '10px',
        background: 'var(--dsw-alias-bg-layer-1)',
        color: 'var(--dsw-alias-label-primary)',
        cursor: 'pointer',
        textAlign: 'left',
        font: 'inherit',
      },
      toggleLabel: { fontSize: '13px', lineHeight: 1.4 },
      toggleHint: { display: 'block', marginTop: '2px', fontSize: '11px', lineHeight: 1.5, color: 'var(--dsw-alias-label-secondary)' },
      button: {
        padding: '6px 14px',
        borderRadius: '7px',
        border: '1px solid var(--dsw-alias-border-l2)',
        background: 'var(--dsw-alias-bg-layer-1)',
        color: 'var(--dsw-alias-label-primary)',
        fontSize: '12px',
        lineHeight: 1.5,
        cursor: 'pointer',
      },
      status: { fontSize: '12px', lineHeight: 1.5, color: 'var(--dsw-alias-label-secondary)' },
    }

    function Section(props) {
      return h(
        'section',
        { style: PAGE.section },
        h('h3', { style: PAGE.sectionTitle }, props.title),
        props.hint ? h('p', { style: { ...PAGE.hint, margin: 0 } }, props.hint) : null,
        props.children,
      )
    }

    function PaletteCard(props) {
      const seed = SEEDS[props.id]
      const chip = (color) =>
        h('span', {
          key: color,
          style: {
            width: '20px',
            height: '20px',
            borderRadius: '6px',
            background: color,
            border: '1px solid var(--dsw-alias-border-l1)',
          },
        })
      const active = props.active
      return h(
        'button',
        {
          type: 'button',
          onClick: () => props.onPick(),
          'aria-pressed': active,
          style: {
            display: 'flex',
            flexDirection: 'column',
            gap: '9px',
            alignItems: 'flex-start',
            minWidth: '158px',
            padding: '12px 14px',
            borderRadius: '10px',
            cursor: 'pointer',
            font: 'inherit',
            textAlign: 'left',
            color: 'var(--dsw-alias-label-primary)',
            background: 'var(--dsw-alias-bg-layer-1)',
            border: `1px solid ${active ? 'var(--dsw-alias-brand-primary)' : 'var(--dsw-alias-border-l2)'}`,
            boxShadow: active ? 'inset 0 0 0 1px var(--dsw-alias-brand-primary)' : 'none',
          },
        },
        h('span', { style: { display: 'flex', gap: '6px' } },
          chip(seed.light.base), chip(seed.light.accent), chip(seed.dark.base), chip(seed.dark.accent)),
        h('span', { style: { fontSize: '13px', fontWeight: active ? 600 : 500 } },
          `${active ? '✓ ' : ''}${PALETTE_LABEL[props.id]}`),
      )
    }

    function Toggle(props) {
      return h(
        'button',
        {
          type: 'button',
          role: 'switch',
          'aria-checked': props.checked,
          onClick: () => props.onChange(!props.checked),
          style: PAGE.toggle,
        },
        h('span', { style: PAGE.toggleLabel },
          props.label,
          props.hint ? h('small', { style: PAGE.toggleHint }, props.hint) : null),
        h('span', {
          style: {
            position: 'relative',
            flex: '0 0 auto',
            width: '34px',
            height: '20px',
            borderRadius: '999px',
            background: props.checked
              ? 'var(--dsw-alias-brand-primary)'
              : 'var(--dsw-alias-state-idle-primary)',
            opacity: props.checked ? 1 : 0.6,
            transition: 'background .15s ease',
          },
        }, h('span', {
          style: {
            position: 'absolute',
            top: '2px',
            left: props.checked ? '16px' : '2px',
            width: '16px',
            height: '16px',
            borderRadius: '999px',
            background: '#ffffff',
            transition: 'left .15s ease',
          },
        })),
      )
    }

    function Segmented(props) {
      return h('div', { role: 'group', style: {
        display: 'inline-flex',
        border: '1px solid var(--dsw-alias-border-l1)',
        borderRadius: '8px',
        overflow: 'hidden',
        opacity: props.disabled ? 0.5 : 1,
      } },
        props.options.map((option) => h('button', {
          key: option.value,
          type: 'button',
          disabled: props.disabled === true,
          'aria-pressed': props.value === option.value,
          onClick: () => props.onChange(option.value),
          style: {
            padding: '5px 12px',
            border: 0,
            font: 'inherit',
            fontSize: '12px',
            cursor: props.disabled ? 'default' : 'pointer',
            background: props.value === option.value ? 'var(--dsw-alias-brand-primary)' : 'transparent',
            color: props.value === option.value ? '#ffffff' : 'var(--dsw-alias-label-secondary)',
          },
        }, option.label)))
    }

    function SettingsPage() {
      const current = useSettings()
      const save = useSaveState()
      const path = usePath()
      const statusColor = save.kind === 'error'
        ? 'var(--dsw-alias-state-error-primary)'
        : 'var(--dsw-alias-label-secondary)'
      return h(
        'div',
        { style: PAGE.page },
        h('div', null,
          h('h2', { style: PAGE.title }, '玲珑美化'),
          h('p', { style: PAGE.hint },
            `配色和装饰改完立刻生效，也会存到本机（${path || '$DSH_HOME/linglong-beautify.json'}）。装饰层没有独立的宿主开关，关掉插件就全部还原。`)),
        h(Section, { title: '配色', hint: '三套色系各自带浅色和深色，跟着「外观」里的浅色 / 深色 / 跟随系统自动切。' },
          h('div', { style: PAGE.row },
            PALETTE_ORDER.map((id) => h(PaletteCard, {
              key: id,
              id,
              active: current.palette === id,
              onPick: () => setSettings({ palette: id }, true),
            })))),
        h(Section, { title: '装饰', hint: '都是叠在页面上的轻装饰，不挡点击。' },
          h('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px' } },
            h(Toggle, { label: '柔光', hint: '两团从品牌色混出来的光，外加顶部一道细亮线', checked: current.bloom, onChange: (value) => setSettings({ bloom: value }, true) }),
            h(Toggle, { label: '纸纹', hint: '一层 4% 的噪点，soft-light 混合', checked: current.grain, onChange: (value) => setSettings({ grain: value }, true) }),
            h(Toggle, { label: '花瓣', hint: '慢慢飘落的小花瓣，系统开「减少动态效果」时自动隐藏', checked: current.petals, onChange: (value) => setSettings({ petals: value }, true) }),
            h(Toggle, { label: '侧栏小花', hint: '把侧栏左上角的 logo 换成四瓣小花', checked: current.brandMark, onChange: (value) => setSettings({ brandMark: value }, true) }))),
        h(Section, { title: '花瓣', hint: '只在花瓣打开时生效。' },
          h('div', { style: PAGE.row },
            h('span', { style: { display: 'flex', alignItems: 'center', gap: '8px' } },
              h('span', { style: { fontSize: '12px', color: 'var(--dsw-alias-label-secondary)' } }, '数量'),
              h(Segmented, {
                value: String(current.petalCount),
                options: [{ value: '4', label: '少' }, { value: '6', label: '中' }, { value: '10', label: '多' }],
                onChange: (value) => setSettings({ petalCount: Number(value) }, true),
                disabled: !current.petals,
              })),
            h('span', { style: { display: 'flex', alignItems: 'center', gap: '8px' } },
              h('span', { style: { fontSize: '12px', color: 'var(--dsw-alias-label-secondary)' } }, '速度'),
              h(Segmented, {
                value: current.petalSpeed,
                options: Object.keys(SPEED_LABEL).map((value) => ({ value, label: SPEED_LABEL[value] })),
                onChange: (value) => setSettings({ petalSpeed: value }, true),
                disabled: !current.petals,
              })))),
        h('div', { style: { ...PAGE.row, gap: '12px' } },
          h('button', {
            type: 'button',
            style: PAGE.button,
            onClick: () => setSettings({ ...DEFAULTS }, true),
          }, '恢复默认'),
          h('span', { role: 'status', 'aria-live': 'polite', style: { ...PAGE.status, color: statusColor } }, save.message)),
      )
    }

    // ----------------------------------------------------------------- wiring

    return {
      inject: ['theme', 'slots'],
      apply(ctx) {
        setSaveState({ kind: 'idle', message: '' })
        loadSettings()

        ctx.effect(() => {
          let tokenDispose = null
          let markDispose = null
          let appliedPalette = null
          const sync = () => {
            if (appliedPalette !== settings.palette) {
              if (tokenDispose !== null) tokenDispose()
              tokenDispose = ctx.theme.overrideTokens('dsh-linglong-beautify', paletteTokens(settings.palette))
              appliedPalette = settings.palette
            }
            if (settings.brandMark && markDispose === null) {
              try {
                markDispose = ctx.slots.inject('sidebar.brand.mark', () =>
                  ctx.slots.register({ name: 'sidebar.brand.mark' }, BrandMark))
              } catch (error) {
                markDispose = null
              }
            } else if (!settings.brandMark && markDispose !== null) {
              markDispose()
              markDispose = null
            }
          }
          sync()
          listeners.add(sync)
          return () => {
            listeners.delete(sync)
            if (tokenDispose !== null) tokenDispose()
            if (markDispose !== null) markDispose()
            if (saveTimer !== null) {
              clearTimeout(saveTimer)
              saveTimer = null
            }
            if (retryTimer !== null) {
              clearTimeout(retryTimer)
              retryTimer = null
            }
          }
        }, 'linglong.beautify.sync()')

        ctx.slots.inject('shell.overlay', () => ctx.slots.register({
          name: 'shell.overlay',
          id: 'linglong.beautify.ambient',
          order: -10,
        }, Ambient))

        ctx.slots.inject('settings.plugins.tab', () => ctx.slots.register({
          name: 'settings.plugins.tab',
          id: 'linglong-beautify',
          order: 20,
          label: () => '玲珑美化',
        }, SettingsPage))
      },
    }
  },
})

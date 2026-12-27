(() => {
  'use strict';
  // Register before page shortcuts. A closed shadow root retargets keystrokes
  // to a div, which the site's type-to-focus handler can mistake for the page.
  let activePanel = null, openShortcut = null;
  function shortcut(event) {
    return event.code === 'KeyP' && event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey &&
      !event.isComposing && !event.defaultPrevented && event.isTrusted;
  }
  for (const type of ['keydown','keypress','keyup','beforeinput','paste','copy','cut','compositionstart','compositionupdate','compositionend']) {
    window.addEventListener(type, event => {
      if (activePanel) activePanel(event);
      else if (type === 'keydown' && shortcut(event)) openShortcut?.(event);
    }, true);
  }
  const icons = {
    reset: 'M3 5v6h6M3 11a9 9 0 1 1 2 7',
    add: 'M5 12h14M12 5v14',
    close: 'm6 6 12 12M6 18 18 6',
    search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6',
    pin: 'm15 3 6 6-3 1-4 4v4l-8-8h4l4-4 1-3ZM10 14l-6 6',
    copy: 'M9 8h10a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2ZM4 15H3V5a2 2 0 0 1 2-2h10v2',
    edit: 'm4 16 12-12q1.5-1.5 3 0l1 1q1.5 1.5 0 3L8 20l-5 1 1-5ZM14 6l4 4'
  };
  const icon = name => `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${icons[name]}"/></svg>`;
  const template = `<style>
    :host{--muted:color-mix(in srgb,var(--dn-strong) 64%,var(--dn-bg));--soft:color-mix(in srgb,var(--dn-strong) 6%,var(--dn-bg));
      --danger:light-dark(#b3261e,#ff9992);font:13px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;color:var(--dn-strong)}
    *{box-sizing:border-box}[hidden]{display:none!important}
    button,input,textarea{font:inherit;color:inherit;margin:0;background:none;border:0;min-width:0}
    button,.line,label{display:flex;align-items:center;gap:6px}
    button{border-radius:9px;padding:0 10px;height:32px;cursor:pointer;white-space:nowrap;justify-content:center;font-weight:500}
    button:hover{background:var(--soft)}button:disabled{opacity:.5;cursor:default}
    button:focus-visible{outline:2px solid var(--muted);outline-offset:-2px}
    svg{width:17px;height:17px;stroke:currentColor;fill:none;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round;flex:none}
    #panel::backdrop{background:transparent;pointer-events:auto}
    #panel{position:fixed;pointer-events:auto;border:1px solid var(--dn-line);background:var(--dn-bg);container-type:inline-size;
      inset:auto;margin:0;padding:0;color:inherit;max-width:calc(100vw - 24px);overflow:hidden;overscroll-behavior:contain;
      display:flex;flex-direction:column;border-radius:19px;box-shadow:0 12px 42px #0002,0 2px 8px #00000008}
    header{padding:13px 12px 12px 16px;cursor:grab;user-select:none;touch-action:none;flex:none;white-space:nowrap}
    header:active{cursor:grabbing}header strong{font-size:15px}
    header:before{content:"";width:10px;height:16px;background:radial-gradient(circle,currentColor 1px,transparent 1.5px) 0 0/5px 5px;opacity:.4}
    [data-edge]{position:absolute;touch-action:none;user-select:none}
    [data-edge="n"],[data-edge="s"]{inset-inline:18px;height:6px}
    [data-edge="e"],[data-edge="w"]{inset-block:18px;width:6px}
    [data-edge^="n"]{top:0}[data-edge^="s"]{bottom:0}[data-edge$="w"]{left:0}[data-edge$="e"]{right:0}
    [data-edge="se"]:after{content:"";position:absolute;right:5px;bottom:5px;width:12px;height:12px;color:var(--muted);
      background:linear-gradient(135deg,transparent 39%,currentColor 40% 47%,transparent 48% 62%,currentColor 63% 70%,transparent 71%)}
    .grow{flex:1;min-width:0}small,.subtle,#hint,#feedback{color:var(--muted);font-size:12px}
    .primary{background:var(--dn-strong);color:var(--dn-bg);border-radius:18px;padding:0 14px}
    .primary:hover{background:var(--dn-strong);opacity:.87}.primary svg{width:15px}
    .tool{width:30px;height:30px;padding:0;color:var(--muted);flex:none}
    .tool:hover{color:var(--dn-strong);background:color-mix(in srgb,var(--dn-strong) 10%,transparent)}
    .tool[aria-pressed=true]{color:var(--dn-bookmark)}.tool[aria-pressed=true] svg{fill:currentColor}
    #browse,#editor{display:flex;flex-direction:column;min-height:0;flex:1 1 auto}
    #find,input,textarea{border:1px solid var(--dn-line);border-radius:11px;padding:8px 11px;outline:0}
    #find{margin:0 15px;background:var(--dn-hover);color:var(--muted);gap:9px}
    #search{border:0;padding:0;background:none;flex:1;color:var(--dn-strong)}
    #find:focus-within,#editor :is(input,textarea):focus{border-color:var(--muted)}
    #results{flex:1 1 auto;padding:8px;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;min-height:0}
    .item{border-radius:12px;padding:3px 6px;display:flex;gap:2px;align-items:center}
    .item.active,.item:hover,.item:focus-within{background:var(--soft)}
    .choose{flex:1;text-align:left;justify-content:flex-start;padding:6px 4px;height:auto;gap:10px}
    .choose:hover{background:none}.choose strong,.choose small{display:block;overflow:hidden;text-overflow:ellipsis}
    .choose strong{font-size:13px;font-weight:600}.choose small{font-weight:400;margin-top:2px}
    .insert{font-size:12px;color:var(--muted);visibility:hidden}
    .item:is(.active,:hover,:focus-within) .insert{visibility:visible}
    #empty{text-align:center;padding:30px 12px;color:var(--muted)}#empty strong{display:block;margin-bottom:5px;color:var(--dn-strong);font-size:14px}
    #hint,#feedback{padding:10px 24px 10px 16px;border-top:1px solid var(--dn-line);flex:none}
    #hint{display:flex;justify-content:space-between;gap:5px;flex-wrap:wrap}
    .sr{position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden}
    #editor{padding:0 21px 15px 17px;overflow:auto;scrollbar-width:thin}#editor label{font-weight:500;margin-bottom:6px}
    #editor input,textarea{display:block;width:100%;margin-bottom:12px}
    #editor input{flex:none}
    textarea{resize:none;flex:1 1 auto;min-height:90px;height:clamp(115px,24vh,206px);line-height:1.6;scrollbar-width:thin}
    #feedback{text-align:center;overflow-wrap:anywhere}
    #feedback.error,.danger{color:var(--danger)}
    @container(max-width:390px){.insert,#count{display:none}#draft{padding:0 5px}header.line{gap:3px}.item{padding-inline:0}}
    @container(max-width:330px){header:before,#new svg{display:none}#new{padding:0 9px}#hint{font-size:11px}}
  </style>
  <dialog id="panel" aria-labelledby="heading" aria-keyshortcuts="Alt+P" hidden>
    <header class="line" title="按住拖动，双击恢复默认位置和大小">
      <strong id="heading">提示词库</strong><small id="count"></small><span class="grow"></span>
      <button id="reset" class="tool" aria-label="恢复默认位置和大小" title="恢复默认位置和大小" hidden>${icon('reset')}</button>
      <button id="draft" class="subtle" title="使用当前对话输入框中的文字新建提示词">从草稿新建</button>
      <button id="new" class="primary">${icon('add')}新增</button>
      <button id="close" class="tool" aria-label="收起提示词库" title="收起 (Esc)">${icon('close')}</button>
    </header>
    <div id="browse">
      <label id="find">${icon('search')}<input id="search" type="search" placeholder="搜索标题或正文" aria-label="搜索标题或正文" aria-controls="results" autocomplete="off" spellcheck="false"></label>
      <div id="results"></div>
      <span class="sr" id="selection" aria-live="polite"></span>
      <div id="hint"><span>↑ ↓ 选择</span><span>Enter 插入</span><span>Ctrl + Enter 复制</span></div>
    </div>
    <div id="editor" hidden>
      <label for="title">标题 <small>选填</small></label>
      <input id="title" autocomplete="off" placeholder="留空时使用正文首行" maxlength="120">
      <label for="body">提示词正文 <span class="grow"></span><small id="length"></small></label>
      <textarea id="body" placeholder="可以是一句常用问法，也可以是带换行的完整模板。插入后可在对话中继续修改。" spellcheck="false" autocomplete="off"></textarea>
      <div class="line">
        <button id="delete" class="danger">删除</button>
        <span class="grow"></span><button id="cancel">取消</button>
        <button id="save" class="primary" title="保存 (Ctrl + Enter)">保存</button>
      </div>
    </div>
    <div id="feedback" role="status" hidden></div>
    ${['n','e','s','w','nw','ne','sw','se'].map(edge => `<span data-edge="${edge}" title="拖动调整大小" style="cursor:${edge}-resize;${edge.length === 2 ? 'width:18px;height:18px' : ''}"></span>`).join('')}
  </dialog>`;

  globalThis.DualNav.createPromptLibrary = ({shadow, readLocal, scheduleLayout, contextAlive, allowShortcut}) => {
    const {adapter, prompts} = globalThis.DualNav;
    const host = document.createElement('div');
    host.id = 'dual-nav-prompts';
    // Don't expose saved prompts through the navigation host's open shadow root.
    const root = host.attachShadow({mode:'closed'});
    root.innerHTML = template;
    shadow.append(host);
    const $ = id => root.getElementById(id);
    const panel = $('panel'), search = $('search'), results = $('results');
    const title = $('title'), body = $('body'), feedback = $('feedback');
    const lifecycle = new AbortController();
    const resize = new ResizeObserver(scheduleLayout);
    let main = null, route = '', anchor = null, saved = null, previous = null;
    let items = {}, visible = [], index = 0, loading = false, revision = 0, busy = false;
    let original = null, confirming = false, feedbackTimer = 0;
    const editing = () => !$('editor').hidden;

    function message(text = '', error = false) {
      clearTimeout(feedbackTimer);
      feedback.hidden = !text;
      $('hint').hidden = !!text;
      feedback.textContent = text;
      feedback.classList.toggle('error', error);
      if (text && !error) feedbackTimer = setTimeout(() => message(), 1700);
    }

    function sync(snapshot) {
      if (route !== snapshot.key) close(false);
      route = snapshot.key;
      main = snapshot.main;
      if (!panel.hidden) trackComposer(adapter.findComposer(main));
    }

    function trackComposer(composer) {
      const next = composer?.anchor || null;
      if (anchor === next) return;
      if (anchor) resize.unobserve(anchor);
      anchor = next;
      if (anchor) resize.observe(anchor);
    }

    const layoutKey = 'dualNavPromptLayout';
    const margin = 12, minWidth = 320, minHeight = 210, autoMaxHeight = 490;
    const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
    let layout = null, drag = null;

    // Only geometry is shared across reloads, never the query or editor text.
    chrome.storage.local.get(layoutKey).then(data => {
      const value = data[layoutKey];
      if (layout || drag || lifecycle.signal.aborted || !value) return;
      if (![value.x, value.y].every(Number.isFinite) ||
          ![value.width, value.height].every(n => n == null || Number.isFinite(n))) return;
      layout = value;
      position();
    }).catch(() => { /* Auto placement remains available. */ });

    async function saveLayout() {
      if (!contextAlive()) return;
      try {
        if (layout) await chrome.storage.local.set({[layoutKey]:layout});
        else await chrome.storage.local.remove(layoutKey);
      } catch {
        if (contextAlive()) message('浮窗布局仅在当前页面生效。');
      }
    }

    function position() {
      if (panel.hidden) return;
      const w = innerWidth - margin * 2, h = innerHeight - margin * 2;
      const width = clamp(layout?.width ?? 430, minWidth, w);
      // Moving the panel keeps its automatic height limit until a resize.
      const auto = layout?.height == null;
      const rect = auto && anchor?.isConnected && anchor.getBoundingClientRect();
      const visible = rect && rect.width && rect.height && rect.bottom > 0 && rect.top < innerHeight;
      const above = visible ? rect.top - margin - 10 : h;
      const below = visible ? innerHeight - rect.bottom - margin - 10 : 0;
      const height = auto ? Math.min(autoMaxHeight, h, Math.max(180, above, below)) : h;
      panel.style.width = `${width}px`;
      panel.style.maxHeight = `${height}px`;
      panel.style.height = auto ? 'auto' : `${clamp(layout.height, minHeight, h)}px`;
      $('reset').hidden = !layout;
      if (layout) {
        // Clamp the rendered rectangle, not the saved one, when zooming or
        // shrinking the browser. Restore its original dimensions on return.
        panel.style.bottom = 'auto';
        panel.style.left = `${clamp(layout.x, margin, innerWidth - width - margin)}px`;
        panel.style.top = `${clamp(layout.y, margin, innerHeight - panel.offsetHeight - margin)}px`;
        return;
      }

      const center = visible ? (rect.left + rect.right) / 2 : innerWidth / 2;
      const openBelow = below > above && above < autoMaxHeight;
      panel.style.left = `${clamp(center - width / 2, margin, innerWidth - width - margin)}px`;
      panel.style.top = openBelow ? `${Math.min(rect.bottom + 10, innerHeight - height - margin)}px` : 'auto';
      panel.style.bottom = openBelow ? 'auto' : `${clamp(innerHeight - above - margin, margin, innerHeight - height - margin)}px`;
    }

    const header = panel.querySelector('header');
    panel.addEventListener('pointerdown', event => {
      if (drag || event.button !== 0 || !event.isPrimary || event.target.closest('button')) return;
      const handle = event.target.closest('header,[data-edge]');
      if (!handle) return;
      event.preventDefault(); // Keep focus and selection in the current field.
      handle.setPointerCapture(event.pointerId);
      drag = {id:event.pointerId, edge:handle.dataset.edge, rect:panel.getBoundingClientRect(),
        x:event.clientX, y:event.clientY, original:layout};
    });
    panel.addEventListener('pointermove', event => {
      if (!drag || drag.id !== event.pointerId) return;
      const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
      const {rect, edge, original} = drag;
      if (layout === original && Math.abs(dx) + Math.abs(dy) < 3) return;
      if (!edge) {
        layout = {...original, x:rect.left + dx, y:rect.top + dy};
      } else {
        let {left, top, right, bottom} = rect;
        if (edge.includes('w')) left = clamp(left + dx, margin, right - minWidth);
        if (edge.includes('e')) right = clamp(right + dx, left + minWidth, innerWidth - margin);
        if (edge.includes('n')) top = clamp(top + dy, margin, bottom - minHeight);
        if (edge.includes('s')) bottom = clamp(bottom + dy, top + minHeight, innerHeight - margin);
        layout = {x:left, y:top, width:right - left, height:bottom - top};
      }
      position();
    });
    function finishDrag(event) {
      if (!drag || drag.id !== event.pointerId) return;
      const {original} = drag;
      drag = null;
      if (event.type === 'pointercancel') {
        layout = original;
        position();
      } else if (layout !== original) {
        const {left, top} = panel.getBoundingClientRect();
        layout = {...layout, x:left, y:top};
        saveLayout();
      }
    }
    for (const type of ['pointerup','pointercancel','lostpointercapture']) panel.addEventListener(type, finishDrag);
    function resetLayout() {
      layout = null;
      position();
      saveLayout();
    }
    header.ondblclick = event => {if (!event.target.closest('button')) resetLayout();};
    $('reset').onclick = () => {
      resetLayout();
      (editing() ? body : search).focus({preventScroll:true});
    };

    function currentEditor() {
      return route === adapter.getKey() ? adapter.findComposer(main)?.editor : null;
    }

    function select(next) {
      if (!visible.length) return;
      results.children[index]?.classList.remove('active');
      index = (next + visible.length) % visible.length;
      const row = results.children[index];
      row.classList.add('active');
      $('selection').textContent = `${index + 1} / ${visible.length}，${visible[index].label}`;
      row.scrollIntoView({block:'nearest'});
    }

    function action(name, label, fn) {
      const button = document.createElement('button');
      button.className = 'tool';
      button.title = label;
      button.setAttribute('aria-label', label);
      button.innerHTML = icon(name);
      button.onclick = fn;
      return button;
    }

    function render(keepKey) {
      visible = prompts.entries(items, search.value);
      $('count').textContent = loading ? '' : String(visible.length);
      results.replaceChildren();
      if (!visible.length) {
        $('selection').textContent = '';
        const empty = document.createElement('div');
        empty.id = 'empty';
        if (loading) empty.textContent = '正在读取本机提示词…';
        else if (search.value.trim()) empty.textContent = '没有匹配的提示词，试试其他关键词';
        else empty.innerHTML = '<strong>把常用问法存到这里</strong>点击「新增」写一条，或从当前草稿新建。<br>仅保存在本机，插入后由你发送。';
        results.append(empty);
        return;
      }
      for (const entry of visible) {
        const {label, snippet, value} = entry;
        const row = document.createElement('div');
        row.className = 'item';
        row.setAttribute('role','group');
        row.setAttribute('aria-label', label);
        const choose = document.createElement('button');
        choose.className = 'choose';
        choose.title = '插入到对话输入框';
        choose.innerHTML = '<span class="grow"><strong></strong><small></small></span><span class="insert">插入 ↵</span>';
        choose.querySelector('strong').textContent = label;
        const description = choose.querySelector('small');
        description.textContent = snippet;
        description.hidden = snippet === label;
        choose.onclick = () => insert(entry);
        const pin = action('pin', value.pinned ? '取消置顶' : '置顶', () => persist(entry, {...value, pinned:!value.pinned}));
        pin.setAttribute('aria-pressed', String(!!value.pinned));
        row.append(pin, choose, action('copy', '复制正文', () => copy(entry)), action('edit', '编辑', () => edit(entry)));
        results.append(row);
      }
      select(Math.max(0, visible.findIndex(entry => entry.key === keepKey)));
    }

    async function load(keep = visible[index]?.key) {
      const current = ++revision;
      try {
        const data = await readLocal(prompts.prefix);
        if (current !== revision || !contextAlive()) return;
        items = data;
        loading = false;
        render(keep);
      } catch {
        if (current !== revision || !contextAlive()) return;
        loading = false;
        items = {};
        results.replaceChildren();
        visible = [];
        message('无法读取本机提示词，请重新打开快捷库。', true);
      }
    }

    openShortcut = event => {
      if (!contextAlive() || route !== adapter.getKey() || !allowShortcut(event) ||
          event.target.closest?.(adapter.selectors.sidePanel)) return;
      const composer = adapter.findComposer(main);
      if (!main?.isConnected && !composer) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (event.repeat) return;
      previous = document.activeElement;
      saved = prompts.capture(composer?.editor);
      trackComposer(composer);
      resize.observe(panel);
      panel.hidden = false;
      activePanel = capturePanelEvent;
      // Browser-enforced focus containment also covers delayed autofocus
      // during chat hydration or a composer remount.
      panel.showModal();
      position();
      loading = true;
      render();
      load();
      (editing() ? body : search).focus({preventScroll:true});
    };

    function close(restoreFocus) {
      if (panel.hidden) return;
      activePanel = null;
      if (drag) {
        layout = drag.original;
        drag = null;
      }
      resize.disconnect();
      anchor = null;
      panel.close();
      panel.hidden = true;
      revision++;
      items = {};
      visible = [];
      results.replaceChildren();
      $('selection').textContent = '';
      search.value = '';
      // Minimize an unfinished edit. Only explicit Save writes it to storage.
      confirmDelete(false);
      if (restoreFocus) {
        if (saved && saved.editor === currentEditor()) prompts.restore(saved.editor, saved);
        else if (previous?.isConnected) previous.focus({preventScroll:true});
      }
      previous = saved = null;
    }

    function updateLength() {
      $('length').textContent = `${body.value.length} 字`;
      $('save').disabled = busy || !body.value.trim();
    }

    function confirmDelete(enabled) {
      confirming = enabled;
      $('delete').textContent = enabled ? '确认删除' : '删除';
      $('save').hidden = enabled;
      $('cancel').textContent = enabled ? '保留' : '取消';
      title.readOnly = body.readOnly = enabled;
      message(enabled ? '确认删除这条提示词？删除后无法恢复。' : '', enabled);
    }

    function edit(entry, draft = '') {
      if (busy) return;
      original = entry;
      $('browse').hidden = $('new').hidden = $('draft').hidden = $('count').hidden = true;
      $('heading').textContent = entry ? '编辑提示词' : '新增提示词';
      $('editor').hidden = false;
      $('delete').hidden = !entry;
      title.value = entry?.value.title || '';
      body.value = entry?.value.body || draft;
      confirmDelete(false);
      updateLength();
      position();
      (draft ? title : body).focus();
    }

    function browse() {
      original = null;
      title.value = body.value = '';
      confirmDelete(false);
      $('editor').hidden = true;
      $('heading').textContent = '提示词库';
      $('browse').hidden = $('new').hidden = $('draft').hidden = $('count').hidden = false;
      if (!panel.hidden) {
        position();
        search.focus({preventScroll:true});
      }
    }

    async function persist(entry, value) {
      if (busy || !contextAlive()) return;
      const pinning = !editing();
      busy = true;
      $('editor').inert = true;
      try {
        const key = await prompts.write(chrome.storage.local, entry, value);
        if (!contextAlive() || lifecycle.signal.aborted) return;
        if (!key) {
          if (!pinning) {
            original = null;
            confirmDelete(false);
            $('delete').hidden = true;
            $('heading').textContent = '另存为新提示词';
          }
          message(pinning ? '这条提示词已变更，请重试。' : '原条目已被修改或删除，可将当前内容另存为新提示词。', true);
        } else if (!pinning) {
          search.value = '';
          visible = [];
          results.replaceChildren();
          browse();
          if (!panel.hidden) message(value ? '已保存到本机' : '已删除');
        } else search.focus({preventScroll:true});
        if (!panel.hidden) await load(key);
      } catch {
        if (contextAlive()) message('未能写入本机，请检查扩展存储空间后重试。', true);
      } finally {
        busy = false;
        $('editor').inert = false;
        updateLength();
      }
    }

    async function copy(entry) {
      if (!contextAlive()) return;
      try {
        await navigator.clipboard.writeText(entry.value.body);
        if (!panel.hidden) message('已复制正文');
      } catch {
        if (!panel.hidden) message('无法访问剪贴板，请点「编辑」手动复制正文。', true);
      }
    }

    function insert(entry) {
      if (!contextAlive()) return;
      const editor = currentEditor();
      // Release native modality before restoring the editor selection.
      panel.close();
      try {
        if (editor && prompts.insert(editor, saved, entry.value.body)) {
          close(false);
          return;
        }
      } catch {}
      panel.showModal();
      search.focus({preventScroll:true});
      message('无法插入当前输入框，请复制正文后手动粘贴。', true);
    }

    $('close').onclick = () => close(true);
    $('new').onclick = () => edit(null);
    $('draft').onclick = () => {
      const editor = currentEditor();
      const draft = editor && prompts.draftText(editor);
      if (draft?.trim()) edit(null, draft);
      else message('对话输入框里还没有文字。');
    };
    $('save').onclick = () => persist(original, {title:title.value, body:body.value, pinned:original?.value.pinned});
    $('delete').onclick = () => confirming ? persist(original, null) : confirmDelete(true);
    $('cancel').onclick = () => confirming ? confirmDelete(false) : browse();
    body.oninput = updateLength;
    search.oninput = () => {message(); render();};
    function capturePanelEvent(event) {
      if (!panel.open || !event.composedPath().includes(host)) return;
      // Keep the browser's native text, clipboard and IME actions. Only our
      // own shortcuts below consume the default keystroke.
      event.stopImmediatePropagation();
      if (event.type !== 'keydown') return;
      if (event.isComposing || event.keyCode === 229) return;
      if (shortcut(event)) {
        event.preventDefault();
        if (!event.repeat) close(true);
      } else if (event.key === 'Escape') {
        event.preventDefault();
        if (confirming) confirmDelete(false);
        else close(true);
      } else if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && editing() && !confirming) {
        event.preventDefault();
        if (!event.repeat) $('save').click();
      } else if (root.activeElement === search && visible.length) {
        if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
          event.preventDefault();
          select(index + (event.key === 'ArrowUp' ? -1 : 1));
        } else if (event.key === 'Enter') {
          event.preventDefault();
          if (!event.repeat) {
            if (event.ctrlKey || event.metaKey) copy(visible[index]);
            else insert(visible[index]);
          }
        }
      }
    }
    for (const type of ['click','pointerdown','input']) {
      root.addEventListener(type, event => event.stopPropagation());
    }
    panel.addEventListener('cancel', event => {
      event.preventDefault();
      if (confirming) confirmDelete(false);
      else close(true);
    });
    panel.addEventListener('click', event => {
      if (event.target !== panel) return;
      const rect = panel.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right ||
          event.clientY < rect.top || event.clientY > rect.bottom) close(true);
    });

    return {
      sync, position, layoutKey,
      storageChanged() {
        if (!panel.hidden && !busy) load();
      },
      destroy() {
        openShortcut = null;
        close(true);
        lifecycle.abort();
        clearTimeout(feedbackTimer);
        host.remove();
      }
    };
  };
})();

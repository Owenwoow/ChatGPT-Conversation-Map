(() => {
  'use strict';
  // Register before page shortcuts. A closed shadow root retargets keystrokes
  // to a div, which the site's type-to-focus handler can mistake for the page.
  let activePanel = null;
  for (const type of ['keydown','keypress','keyup','beforeinput','paste','copy','cut','compositionstart','compositionupdate','compositionend']) {
    window.addEventListener(type, event => activePanel?.(event), true);
  }
  const icons = {
    library: 'M5 4h12a2 2 0 0 1 2 2v15l-7-4-7 4V4ZM9 9h6M9 12h4',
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
    .surface{position:fixed;pointer-events:auto;border:1px solid var(--dn-line);background:var(--dn-bg);box-shadow:0 2px 7px #0000000a}
    #launch{height:34px;padding:0 12px;border-radius:18px;font-size:12px;color:var(--muted)}
    #launch.compact{width:34px;padding:0}#launch.compact span{display:none}
    #launch:hover,#launch[aria-expanded=true]{background:var(--soft);color:var(--dn-strong)}
    #panel::backdrop{background:transparent;pointer-events:auto}
    #panel{inset:auto;margin:0;padding:0;color:inherit;width:min(430px,calc(100vw - 24px));max-height:min(490px,calc(100vh - 24px));overflow:auto;overscroll-behavior:contain;
      display:flex;flex-direction:column;border-radius:19px;box-shadow:0 12px 42px #0002,0 2px 8px #00000008}
    header{padding:13px 12px 12px 18px}header strong{font-size:15px}
    .grow{flex:1;min-width:0}small,.subtle,#hint,#feedback{color:var(--muted);font-size:12px}
    .primary{background:var(--dn-strong);color:var(--dn-bg);border-radius:18px;padding:0 14px}
    .primary:hover{background:var(--dn-strong);opacity:.87}.primary svg{width:15px}
    .tool{width:30px;height:30px;padding:0;color:var(--muted);flex:none}
    .tool:hover{color:var(--dn-strong);background:color-mix(in srgb,var(--dn-strong) 10%,transparent)}
    .tool[aria-pressed=true]{color:var(--dn-bookmark)}.tool[aria-pressed=true] svg{fill:currentColor}
    #browse{display:flex;flex-direction:column;min-height:0}
    #find,input,textarea{border:1px solid var(--dn-line);border-radius:11px;padding:8px 11px;outline:0}
    #find{margin:0 15px;background:var(--dn-hover);color:var(--muted);gap:9px}
    #search{border:0;padding:0;background:none;flex:1;color:var(--dn-strong)}
    #find:focus-within,#editor :is(input,textarea):focus{border-color:var(--muted)}
    #results{padding:8px;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;min-height:66px}
    .item{border-radius:12px;padding:3px 6px;display:flex;gap:2px;align-items:center}
    .item.active,.item:hover,.item:focus-within{background:var(--soft)}
    .choose{flex:1;text-align:left;justify-content:flex-start;padding:6px 4px;height:auto;gap:10px}
    .choose:hover{background:none}.choose strong,.choose small{display:block;overflow:hidden;text-overflow:ellipsis}
    .choose strong{font-size:13px;font-weight:600}.choose small{font-weight:400;margin-top:2px}
    .insert{font-size:12px;color:var(--muted);visibility:hidden}
    .item:is(.active,:hover,:focus-within) .insert{visibility:visible}
    #empty{text-align:center;padding:30px 12px;color:var(--muted)}#empty strong{display:block;margin-bottom:5px;color:var(--dn-strong);font-size:14px}
    #hint,#feedback{padding:10px 16px;border-top:1px solid var(--dn-line)}
    #hint{display:flex;justify-content:space-between;gap:5px;flex-wrap:wrap}
    .sr{position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden}
    #editor{padding:0 17px 15px}#editor label{font-weight:500;margin-bottom:6px}
    #editor input,textarea{display:block;width:100%;margin-bottom:12px}
    textarea{resize:vertical;min-height:90px;height:clamp(115px,24vh,206px);line-height:1.6;scrollbar-width:thin}
    #feedback{text-align:center;overflow-wrap:anywhere}
    #feedback.error,.danger{color:var(--danger)}
    @media(max-width:390px){.insert{display:none}#draft{padding:0 5px}header{gap:3px!important}.item{padding-inline:0}}
  </style>
  <button class="surface" id="launch" title="提示词快捷库 (Alt + P)" aria-label="提示词快捷库" aria-haspopup="dialog" aria-controls="panel" aria-expanded="false" aria-keyshortcuts="Alt+P" hidden>${icon('library')}<span>提示词</span></button>
  <dialog id="panel" class="surface" aria-labelledby="heading" hidden>
    <header class="line">
      <strong id="heading">提示词库</strong><small id="count"></small><span class="grow"></span>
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
  </dialog>`;

  globalThis.DualNav.createPromptLibrary = ({shadow, readLocal, scheduleLayout, contextAlive}) => {
    const {adapter, prompts} = globalThis.DualNav;
    const host = document.createElement('div');
    host.id = 'dual-nav-prompts';
    // Don't expose saved prompts through the navigation host's open shadow root.
    const root = host.attachShadow({mode:'closed'});
    root.innerHTML = template;
    shadow.append(host);
    const $ = id => root.getElementById(id);
    const launch = $('launch'), panel = $('panel'), search = $('search'), results = $('results');
    const inline = launch.cloneNode(true);
    inline.removeAttribute('id');
    inline.removeAttribute('aria-controls');
    inline.hidden = false;
    inline.type = 'button';
    inline.className = 'dual-nav-prompt-button';
    const title = $('title'), body = $('body'), feedback = $('feedback');
    const lifecycle = new AbortController();
    const resize = new ResizeObserver(scheduleLayout);
    let main = null, route = '', anchor = null, saved = null, previous = null;
    let items = {}, visible = [], index = 0, loading = false, revision = 0, busy = false;
    let original = null, confirming = false, feedbackTimer = 0;
    const editing = () => !$('editor').hidden;
    const canOpen = () => (main?.isConnected || anchor?.isConnected) && route === adapter.getKey();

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
      const next = adapter.findComposer(main)?.anchor || null;
      const add = adapter.composerAddButton(next);
      if (!add) inline.remove();
      else if (add.nextElementSibling !== inline) add.after(inline);
      if (anchor !== next) {
        resize.disconnect();
        anchor = next;
        if (anchor) resize.observe(anchor);
      }
    }

    function position() {
      const rect = anchor?.isConnected && anchor.getBoundingClientRect();
      const left = Math.max(0, main?.getBoundingClientRect().left || 0);
      const docked = rect && inline.isConnected && inline.getClientRects().length > 0;
      launch.hidden = docked || !rect || !rect.width || !rect.height || rect.bottom < 0 || rect.top >= innerHeight;
      let x = (innerWidth - 430) / 2, y = innerHeight - 12;
      if (docked) {
        inline.classList.toggle('compact', rect.width < 520);
        const button = inline.getBoundingClientRect();
        x = button.left;
        y = Math.min(button.top, rect.top);
      } else if (!launch.hidden) {
        const room = rect.left - left;
        const compact = room < 110;
        launch.classList.toggle('compact', compact);
        x = room >= 54 ? rect.left - launch.offsetWidth - 10 : rect.left + 4;
        y = room >= 54 ? rect.bottom - Math.min(48, (rect.height + 34) / 2) : rect.top - 42;
        x = Math.max(8, Math.min(x, innerWidth - launch.offsetWidth - 8));
        y = Math.max(8, Math.min(y, innerHeight - 42));
        launch.style.left = `${x}px`;
        launch.style.top = `${y}px`;
      }
      if (panel.hidden) return;
      panel.style.left = `${Math.max(12, Math.min(x, innerWidth - panel.offsetWidth - 12))}px`;
      // Keep the search results above the button. Allow the taller editor to
      // overlap the composer on new chats where it is centered vertically.
      const height = Math.min(490, innerHeight - 24, editing() ? Infinity : Math.max(260, y - 20));
      panel.style.maxHeight = `${height}px`;
      panel.style.bottom = `${Math.max(12, Math.min(innerHeight - y + 8, innerHeight - height - 12))}px`;
    }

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

    function open() {
      if (!contextAlive() || !canOpen()) return;
      previous = document.activeElement;
      saved = prompts.capture(currentEditor());
      launch.setAttribute('aria-expanded', 'true');
      inline.setAttribute('aria-expanded', 'true');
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
    }

    function close(restoreFocus) {
      if (panel.hidden) return;
      activePanel = null;
      panel.close();
      panel.hidden = true;
      launch.setAttribute('aria-expanded', 'false');
      inline.setAttribute('aria-expanded', 'false');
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

    // Leave the original caret intact and keep the composer from handling
    // the injected control as an attachment or a form submission.
    for (const button of [launch, inline]) {
      button.onpointerdown = event => event.stopPropagation();
      button.onmousedown = event => {event.stopPropagation(); event.preventDefault();};
      button.onclick = event => {
        event.stopPropagation();
        if (event.isTrusted) panel.hidden ? open() : close(true);
      };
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
    function shortcut(event) {
      return event.code === 'KeyP' && event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey &&
        !event.isComposing && !event.defaultPrevented && event.isTrusted;
    }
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
      sync, position,
      handleKey(event) {
        if (shortcut(event) && canOpen() && !event.target.closest?.(adapter.selectors.sidePanel)) {
          event.preventDefault();
          event.stopImmediatePropagation();
          if (!event.repeat) panel.hidden ? open() : close(true);
          return true;
        }
        return event.composedPath().includes(host);
      },
      storageChanged() {
        if (!panel.hidden && !busy) load();
      },
      destroy() {
        close(true);
        lifecycle.abort();
        resize.disconnect();
        clearTimeout(feedbackTimer);
        inline.remove();
        host.remove();
      }
    };
  };
})();

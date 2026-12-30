(() => {
  'use strict';
  const {adapter, blockRules, diagnostics:diag} = globalThis.DualNav;
  const styles = `
    :host{all:initial;position:fixed;inset:0;z-index:2147483646;pointer-events:none;overflow:hidden;
      font:13px/1.55 system-ui,-apple-system,"Segoe UI",sans-serif;color-scheme:light;
      --bg:var(--bg-elevated-primary,var(--main-surface-primary,light-dark(#fff,#212121)));
      --fg:var(--text-primary,light-dark(#252525,#ececec));
      --muted:var(--text-secondary,light-dark(#696969,#aaa));
      --line:var(--border-light,light-dark(#e4e4e4,#3c3c3c));
      --soft:color-mix(in srgb,var(--fg) 6%,var(--bg));
      --selection:light-dark(#54759d,#96b6da);
      --selection-text:light-dark(#375b83,#b4d0ed);
      --selection-bg:color-mix(in srgb,var(--selection) 16%,var(--bg));
      --recognized:light-dark(#287266,#86c6b7);
      --excluded:light-dark(#935b23,#e1b47b);
      color:var(--fg)}
    :host([data-dark]){color-scheme:dark}
    *{box-sizing:border-box} [hidden]{display:none!important}
    button,input,textarea,select{font:inherit;color:inherit;accent-color:var(--selection)}
    button,select,summary,label:has(input){cursor:pointer} button,select,textarea{border-radius:9px;border:1px solid var(--line);background:var(--bg)}
    button{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:32px;padding:5px 10px;white-space:nowrap;font-weight:500}
    button:hover{background:var(--soft)} button:disabled{cursor:default;opacity:.44}
    :focus-visible{outline:2px solid var(--selection);outline-offset:1px}
    :is(textarea,select):focus{outline:0;border-color:var(--selection);box-shadow:0 0 0 2px var(--selection-bg)}
    svg{width:17px;height:17px;stroke:currentColor;fill:none;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
    .dock{position:fixed;bottom:22px;right:22px;pointer-events:auto}
    .dock.left{right:auto;left:22px}
    .surface{background:var(--bg);box-shadow:0 6px 24px #0000000d,0 1px 4px #0000000a;border:1px solid var(--line)}
    #launch{height:38px;border-radius:22px;padding:0 14px;font-size:12px;gap:8px}
    #launch svg,header>svg{color:var(--selection-text)} #launch:hover{background:var(--soft)}
    #card{width:min(354px,calc(100vw - 44px));border-radius:17px;display:flex;flex-direction:column;max-height:calc(100vh - 44px)}
    header,footer,.row,.legend,.result,.tabs{display:flex;gap:8px;align-items:center}
    header{padding:12px 12px 0 18px}
    header strong{font-size:14px;flex:1}header button,.subtle{min-height:28px;padding:4px 6px;border:0;background:none;color:var(--muted)}
    .body{overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;padding:12px 18px 14px}
    footer{padding:2px 18px 16px}footer button{flex:1;min-height:36px;border-radius:20px}
    .primary{background:var(--fg);color:var(--bg);border-color:transparent;font-weight:600}
    .primary:hover{background:var(--fg);opacity:.88}
    .muted,small,.legend,.subtle{font-size:12px;color:var(--muted)}
    .guide{margin-bottom:4px}
    .legend{gap:18px;margin:14px 0 2px}.legend span{display:flex;align-items:center;gap:6px}
    [data-tone=ok]{--tone:var(--recognized)}
    [data-tone=bad]{--tone:var(--excluded)}
    [data-tone=maybe]{--tone:var(--muted)}
    .legend span:before{content:"";width:18px;border-top:2px solid var(--tone)}
    .legend [data-tone=bad]:before{border-top-style:dashed}
    .legend [data-tone=maybe]:before{border-top-style:dotted}
    .spread{justify-content:space-between}.grow{flex:1;min-width:0}
    .tabs{overflow:auto;scrollbar-width:thin;gap:5px;padding:2px}
    .tabs button{min-height:27px;min-width:30px;padding:3px 8px;font-size:12px;color:var(--muted);border:0;border-radius:14px}
    .tabs button[aria-pressed=true]{background:var(--selection-bg);color:var(--selection-text);font-weight:600}
    #marks{margin-bottom:10px}
    #marks:has(button:only-child){display:none}
    #identity{gap:4px;margin-bottom:4px}
    #identity small{margin-left:6px;flex:none;white-space:nowrap}
    #locate{margin-left:auto}
    #tag{min-width:0;font:600 13px/1.5 ui-monospace,Consolas,monospace;color:var(--selection-text);overflow-wrap:anywhere}
    .tools{display:flex;gap:2px;flex-wrap:wrap;margin:0 0 10px -6px}
    .tools button{padding:3px 6px;font-size:12px;min-height:26px;border:0;color:var(--muted)}
    :is(header,.tools,.tabs) button:hover,.subtle:hover,summary:hover{color:var(--fg)}
    .results{background:color-mix(in srgb,var(--fg) 4.5%,var(--bg));padding:12px 13px;border-radius:12px;font-size:13px}
    .result{align-items:baseline;gap:10px}.result+.result{margin-top:7px}
    .result b{flex:none;font-weight:400;color:var(--muted)}.result span{overflow-wrap:anywhere;text-wrap:balance}
    .result strong{font-weight:600;color:var(--tone,var(--fg))}
    .result span[data-tone=""]{color:var(--muted)}
    details{margin-top:10px;padding-top:8px;border-top:1px solid var(--line)}summary{color:var(--muted);font-size:12px}
    pre{font:11.5px/1.65 ui-monospace,Consolas,monospace;white-space:pre-wrap;overflow-wrap:anywhere;margin:7px 0 0;user-select:text}
    .field{display:block;margin:14px 0 8px;font-weight:600}
    select,textarea{min-width:0;padding:8px 10px;width:100%;border-radius:12px}#level{width:70px}
    textarea{display:block;resize:vertical;min-height:54px;max-height:22vh;margin-top:8px}
    textarea::placeholder{color:var(--muted)}#privacy{margin-top:9px}
    .badge{color:var(--muted);font-size:12px}
    #preview{background:var(--soft);border-radius:10px;max-height:45vh;overflow:auto;overscroll-behavior:contain;padding:11px;scrollbar-width:thin}
    #status{padding:0 18px 12px;font-size:12px;color:var(--muted)}
    .box{position:fixed;border:1px solid color-mix(in srgb,var(--tone) 68%,transparent);border-radius:6px}
    .box[data-tone=bad]{border-style:dashed}
    .box[data-tone=maybe]{border-style:dotted}
    #range{border:0;outline:2px dashed var(--recognized);outline-offset:4px}
    #focus{border:2px solid var(--selection);box-shadow:0 0 0 1px var(--bg);background:color-mix(in srgb,var(--selection) 9%,transparent)}
    #tip{position:fixed;border-radius:8px;padding:4px 9px;font:12px/1.5 system-ui;color:var(--bg);background:var(--fg);max-width:95vw}
    @media(prefers-reduced-motion:no-preference){button{transition:background-color .12s,border-color .12s} .surface{animation:appear .14s ease-out}}
    @keyframes appear{from{opacity:0;transform:translateY(4px)}}`;
  const icon = path => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
  const pointer = icon('M3 9V5a2 2 0 0 1 2-2h4m6 0h4a2 2 0 0 1 2 2v4M3 15v4a2 2 0 0 0 2 2h4m1-11 11 4-5 2-2 5z');
  const template = `<style>${styles}</style>
    <div aria-hidden="true"><div id="bounds"></div><div class="box" id="range" hidden></div><div class="box" data-tone="focus" id="focus" hidden></div><span id="tip" hidden></span></div>
    <div class="dock">
      <button id="launch" class="surface">${pointer}<span>检查元素</span></button>
      <section id="card" class="surface" aria-label="开发者模式" hidden>
        <header>${pointer}<strong id="title">问题诊断</strong>
          <button id="dock" title="切换面板左右位置" aria-label="切换面板左右位置">${icon('M3 8h18l-4-4M21 16H3l4 4')}</button>
          <button id="hide" title="收起并保留标记" aria-label="收起并保留标记">${icon('M5 12h14')}</button>
        </header>
        <div class="body">
          <div id="pick">
            <div class="guide">点击有问题的标题或图块</div>
            <div class="muted">也能选未识别的元素。可滚动页面，按 Esc 取消。</div>
            <div class="legend"><span data-tone="ok">已识别</span><span data-tone="bad">已排除</span><span data-tone="maybe">待判断</span></div>
          </div>
          <div id="edit">
            <div class="tabs" id="marks" aria-label="已标记的问题"></div>
            <div class="row" id="identity">
              <span id="tag"></span><small id="size"></small>
              <button class="subtle" id="locate">定位</button><button class="subtle" id="remove">移除</button>
            </div>
            <div class="tools"><button id="parent">↑ 选父级</button><button id="original">回到原点</button><button id="matched">选中识别的图块</button></div>
            <div class="results">
              <div class="result"><b>目录</b><span id="heading"></span></div>
              <div class="result"><b>图块</b><span id="block"></span></div>
              <details id="details"><summary>查看规则与源码位置</summary><pre id="trace"></pre></details>
            </div>
            <label class="field" for="issue">这里有什么问题？</label>
            <div class="row"><select id="issue" class="grow"></select><select id="level" aria-label="期望标题层级" hidden></select></div>
            <textarea rows="2" id="note" maxlength="600" aria-label="补充说明" placeholder="补充预期效果（可选，备注会原样导出）" spellcheck="false" autocomplete="off"></textarea>
            <div class="muted" id="privacy">已暂存到本页 · 刷新、切换会话或关闭模式会清空</div>
          </div>
          <div id="review">
            <div class="row spread"><span class="badge">结构模式</span><small id="count"></small></div>
            <p class="muted">不含聊天正文、链接或会话 ID。手写备注会原样保留，请在分享前检查。</p>
            <div class="tabs"><button id="report">AI 报告</button><button id="json">JSON 快照</button></div>
            <pre id="preview" tabindex="0" aria-label="导出内容预览"></pre>
          </div>
        </div>
        <div id="status" role="status" hidden></div>
        <footer>
          <label class="row grow" id="legend"><input id="show" type="checkbox" checked>识别边界</label>
          <button id="cancel">取消选择</button>
          <button id="more">＋ 继续选择</button><button id="export" class="primary">预览与导出</button>
          <button id="back">返回标记</button><button class="primary" id="save">复制 AI 报告</button>
        </footer>
      </section>
    </div>`;

  globalThis.DualNav.createInspector = getContext => {
    const host = document.createElement('div');
    host.id = 'dual-nav-inspector';
    // Keep notes and preview out of the page's DOM queries.
    const root = host.attachShadow({mode:'closed'});
    root.innerHTML = template;
    document.documentElement.append(host);
    const $ = id => root.getElementById(id);
    const dock = root.querySelector('.dock');
    const lifecycle = new AbortController();
    const events = {capture:true,signal:lifecycle.signal};
    const marks = [];
    let route = adapter.getKey(), state = 'idle', current = 0, hovering = null, frame = 0;
    let previewJSON = false, feedback = 0, boundaryMessage = null, manualDock = false;
    let boundaries = [];
    const currentMark = () => marks[current];
    const target = () => state === 'pick' ? hovering : currentMark()?.target.deref();
    const canSelect = node => diag.eligible(node) && !node.matches('html,body,#dual-navigator-host,#dual-nav-export-host');
    for (const [value,text] of Object.entries(diag.issues)) $('issue').add(new Option(text,value));
    for (let i=1;i<=6;i++) $('level').add(new Option('H'+i,String(i)));

    function status(text='') {
      clearTimeout(feedback);
      $('status').hidden = !text;
      $('status').textContent = text;
      if (text) feedback = setTimeout(()=>status(),3000);
    }
    function checkRoute() {
      if (route === adapter.getKey()) return false;
      route = adapter.getKey();
      marks.length = current = 0;
      resetFields();
      switchTo('idle');
      return true;
    }
    function resetFields() {
      for (const key of ['preview','tag','size','heading','block','trace','marks']) $(key).replaceChildren();
      $('note').value = '';
      $('issue').selectedIndex = 0;
      $('details').open = false;
    }
    function switchTo(next) {
      state = next;
      status();
      hovering = null;
      clearBoundaries();
      $('range').hidden = $('focus').hidden = $('tip').hidden = true;
      $('preview').textContent = '';
      blockRules.picking = next === 'pick';
      if (blockRules.picking) blockRules.hide();
      $('launch').hidden = next !== 'idle';
      $('launch').querySelector('span').textContent = marks.length ? '问题诊断 · '+marks.length : '检查元素';
      $('card').hidden = next === 'idle';
      for (const id of ['pick','edit','review']) $(id).hidden = next!==id;
      $('legend').hidden = $('cancel').hidden = next!=='pick';
      $('more').hidden = $('export').hidden = next!=='edit';
      $('back').hidden = $('save').hidden = next!=='review';
      $('title').textContent = next==='pick' ? '选择元素' : next==='review' ? '导出预览' : '问题诊断';
      root.querySelector('.body').scrollTop = 0;
      if (next === 'edit') {
        renderMark();
        $('issue').focus({preventScroll:true});
      }
      if (next === 'review') {
        preview(false);
        $('report').focus({preventScroll:true});
      }
      if (next === 'pick') $('cancel').focus({preventScroll:true});
      schedule();
    }
    function autoDock(node) {
      if (manualDock || !node) return;
      const rect = node.getBoundingClientRect();
      dock.classList.toggle('left',innerWidth-rect.right < 390 && rect.left > innerWidth-rect.right);
    }
    function clearBoundaries() {
      boundaryMessage = null;
      boundaries = [];
      $('bounds').replaceChildren();
    }
    function position(box, rect) {
      box.hidden = !rect || !rect.width || !rect.height || rect.bottom<=0 || rect.top>=innerHeight || rect.right<=0 || rect.left>=innerWidth;
      if (box.hidden) return;
      Object.assign(box.style,{left:rect.x+'px',top:rect.y+'px',width:rect.width+'px',height:rect.height+'px'});
    }
    // Scan only the hovered answer, once per visit. No page-wide scan on mousemove.
    function buildBoundaries(message) {
      clearBoundaries();
      if (!message) return;
      boundaryMessage = message;
      const {turns,settings} = getContext();
      const answer = turns.find(t=>t.assistant?.element === message)?.assistant;
      const indexed = new Set(answer?.headings.flatMap(h=>h.lines || [h.element]));
      const nearby = Array.from(message.querySelectorAll(diag.candidates)).filter(node=>{
        const rect = node.getBoundingClientRect();
        return rect.bottom>=-innerHeight && rect.top<=innerHeight*2 && diag.eligible(node);
      });
      const fragment = document.createDocumentFragment();
      for (const node of nearby.slice(0,80)) {
        let tone = 'maybe';
        if (node.matches(adapter.headingTags)) tone = indexed.has(node) ? 'ok' : 'bad';
        else if (node.matches(blockRules.blocks)) {
          const block = blockRules.findBlock(node);
          tone = !answer || !settings.blockCopyEnabled || !block ? 'bad' : block === node ? 'ok' : 'maybe';
        }
        const box = document.createElement('div');
        box.className = 'box'; box.dataset.tone = tone;
        fragment.append(box);
        boundaries.push({box,node});
      }
      $('bounds').append(fragment);
    }
    function paint() {
      frame = 0;
      if (checkRoute() || !['pick','edit'].includes(state)) return;
      const node = target();
      const message = state==='pick' && $('show').checked ? node?.closest(adapter.selectors.message) : null;
      if (message !== boundaryMessage) buildBoundaries(message);
      const rects = boundaries.map(item=>item.node.getBoundingClientRect());
      const rect = node?.isConnected ? node.getBoundingClientRect() : null;
      const block = state==='edit' && currentMark()?.block?.deref();
      const range = block?.isConnected && block!==node && currentMark().data.block.exportable ? block.getBoundingClientRect() : null;
      boundaries.forEach((item,i)=>position(item.box,rects[i]));
      position($('range'),range);
      position($('focus'),rect);
      const tip = $('tip');
      tip.hidden = $('focus').hidden || state!=='pick';
      if (tip.hidden) return;
      const match = boundaries.find(item=>item.node===node);
      const stateLabel = {ok:'已识别',bad:'已排除',maybe:'待判断'}[match?.box.dataset.tone];
      tip.textContent = diag.label(node)+'   '+Math.round(rect.width)+' × '+Math.round(rect.height)+(stateLabel?' · '+stateLabel:'');
      tip.style.left = Math.max(6,Math.min(rect.x,innerWidth-tip.offsetWidth-6))+'px';
      tip.style.top = (rect.top>36 ? rect.top-32 : Math.min(Math.max(6,rect.bottom+4),innerHeight-35))+'px';
    }
    function schedule() {
      if (!frame && (state==='pick' || state==='edit')) frame = requestAnimationFrame(paint);
    }
    function capture(node, replace=false) {
      if (!canSelect(node) || !node.isConnected) {status('此处不可选，请避开输入区域或重新选取'); return;}
      const {data,block} = diag.inspect(node,getContext());
      const mark = replace ? currentMark() : {issue:'inspect',level:2,note:'',original:new WeakRef(node)};
      Object.assign(mark,{data,target:new WeakRef(node),block:block ? new WeakRef(block) : null});
      if (!replace) current = marks.push(mark)-1;
      switchTo('edit');
    }
    function selectMark(index) {
      current = index;
      switchTo('edit');
    }
    function showResult(id,tone,summary,reason) {
      const result = $(id);
      result.dataset.tone = tone;
      result.textContent = reason;
      if (summary) {
        const strong = document.createElement('strong');
        strong.textContent = summary;
        result.prepend(strong,reason ? ' · ' : '');
      }
    }
    function renderMark() {
      const {data,issue,level,note,original,block:matched} = currentMark();
      const {heading,block,turn,structure} = data;
      const node = target();
      if (node?.isConnected) autoDock(matched?.deref()?.isConnected ? matched.deref() : node);
      $('marks').replaceChildren();
      marks.forEach((item,i)=>{
        const button = document.createElement('button');
        button.textContent = String(i+1).padStart(2,'0');
        button.title = item.data.label+' · '+diag.issues[item.issue];
        button.setAttribute('aria-label','标记 '+(i+1)+' '+button.title);
        button.setAttribute('aria-pressed',String(i===current));
        button.onclick = ()=>selectMark(i);
        $('marks').append(button);
        if (i===current) $('marks').scrollLeft = button.offsetLeft - $('marks').offsetLeft;
      });
      $('tag').textContent = data.label;
      $('size').textContent = (turn ? '第 '+turn+' 轮 · ' : '') + structure.nodes[0].rect.slice(2).join(' × ');
      $('locate').disabled = !node?.isConnected;
      $('parent').disabled = !node?.isConnected || !canSelect(node.parentElement);
      $('original').hidden = original.deref() === node || !original.deref()?.isConnected;
      $('matched').hidden = !matched?.deref()?.isConnected || matched.deref() === node;
      const headingTone = heading.mismatch ? 'bad' : heading.indexed ? 'ok' : heading.node ? 'bad' : '';
      showResult('heading',headingTone,heading.indexed ? '已收录' : headingTone ? '未收录' : '',
        (heading.indexed ? 'H'+heading.level+' · 第 '+heading.index+' 项' : heading.reason)
        + (heading.mismatch ? '（规则与索引不一致）' : '') + (!data.outline.enabled ? ' · 目录已关闭' : ''));
      const blockCandidate = block.node || block.trace.some(s=>s.rule==='blockText');
      if (block.exportable) {
        showResult('block','ok',block.reason,block.node!==data.target ? '外层虚线为复制范围' : '');
      } else {
        showResult('block',blockCandidate ? 'bad' : '',blockCandidate ? '未通过' : '',block.reason);
      }
      $('trace').textContent = [heading,block].map(section=>section.source+'\n'+section.trace.map(step=>{
        const node = structure.nodes.find(n=>n.id===step.node);
        const name = node?.attrs?.['data-d-component'] || node?.tag || '';
        return (step.pass?'✓ ':'× ')+step.rule+'  '+name+' '+(step.node || '');
      }).join('\n')).join('\n\n');
      $('issue').value = issue;
      $('level').hidden = issue!=='level';
      $('level').value = String(level);
      $('note').value = note;
      $('more').disabled = marks.length>=12;
      $('more').title = '每次最多标记 12 处';
      $('export').textContent = marks.length===1 ? '预览与导出' : '预览与导出 ('+marks.length+')';
    }

    function preview(json) {
      previewJSON = json;
      const bundle = diag.snapshot(marks);
      const text = json ? JSON.stringify(bundle,null,2) : diag.report(bundle);
      $('preview').textContent = text;
      $('preview').scrollTop = 0;
      $('count').textContent = marks.length+' 处标记 · '+(new Blob([text]).size/1024).toFixed(1)+' KB';
      $('report').setAttribute('aria-pressed',String(!json));
      $('json').setAttribute('aria-pressed',String(json));
      $('save').textContent = json ? '下载 JSON' : '复制 AI 报告';
      status();
    }
    async function save() {
      const text = $('preview').textContent;
      if (!text) return;
      if (!previewJSON) {
        try {
          await navigator.clipboard.writeText(text);
          status('已复制，可粘贴给 AI 分析');
        } catch {
          const range = document.createRange();
          range.selectNodeContents($('preview'));
          const selection = getSelection();
          selection.removeAllRanges();
          selection.addRange(range);
          status('无法自动复制，已选中报告，请按 Ctrl + C');
        }
        return;
      }
      const url = URL.createObjectURL(new Blob([text],{type:'application/json'}));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'conversation-map-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json';
      link.click();
      setTimeout(()=>URL.revokeObjectURL(url),30000);
      status('已请求下载 JSON 快照');
    }
    function cancel() {switchTo(marks.length ? 'edit' : 'idle');}
    function minimize() {
      switchTo('idle');
      $('launch').focus({preventScroll:true});
    }
    $('launch').onclick = ()=>{
      autoDock(getContext().active?.assistant?.element?.querySelector(adapter.selectors.body));
      switchTo(marks.length ? 'edit' : 'pick');
    };
    $('hide').onclick = minimize;
    $('dock').onclick = ()=>{manualDock = true; dock.classList.toggle('left');};
    $('show').onchange = schedule;
    $('cancel').onclick = $('back').onclick = cancel;
    $('more').onclick = ()=>switchTo('pick');
    $('remove').onclick = ()=>{
      marks.splice(current,1);
      current = Math.max(0,Math.min(current,marks.length-1));
      resetFields();
      cancel();
    };
    $('locate').onclick = ()=>{
      const node = target();
      if (node?.isConnected) node.scrollIntoView({block:'center',behavior:'instant'});
      else status('元素已离开页面，仍可导出选中时的快照');
      schedule();
    };
    $('parent').onclick = ()=>capture(target()?.parentElement,true);
    $('original').onclick = ()=>capture(currentMark().original.deref(),true);
    $('matched').onclick = ()=>capture(currentMark().block?.deref(),true);
    $('issue').onchange = ()=>{
      currentMark().issue = $('issue').value;
      $('level').hidden = $('issue').value!=='level';
    };
    $('level').onchange = ()=>{currentMark().level = Number($('level').value);};
    $('note').oninput = ()=>{currentMark().note = $('note').value;};
    $('export').onclick = ()=>switchTo('review');
    $('report').onclick = ()=>preview(false);
    $('json').onclick = ()=>preview(true);
    $('save').onclick = save;
    root.addEventListener('click',event=>{
      if (checkRoute()) event.stopImmediatePropagation();
    },true);
    for (const name of ['click','keydown','input','paste','copy','pointerdown']) {
      root.addEventListener(name,event=>event.stopPropagation());
    }
    window.addEventListener('pointermove',event=>{
      if (state !== 'pick') return;
      const next = event.target !== host && canSelect(event.target) ? event.target : null;
      if (next !== hovering) {hovering = next; schedule();}
    },events);
    for (const name of ['pointerdown','mousedown','pointerup','mouseup','click','auxclick']) {
      window.addEventListener(name,event=>{
        if (state !== 'pick' || event.target === host || !event.isTrusted) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        if (name==='click' && event.button===0 && !checkRoute()) capture(event.target);
      },events);
    }
    let lastScroll = 0;
    function invalidate() {
      boundaryMessage = undefined;
      schedule();
    }
    window.addEventListener('scroll',()=>{
      if (state==='pick' && performance.now()-lastScroll>180) {
        lastScroll = performance.now();
        invalidate();
      } else schedule();
    },{...events,passive:true});
    window.addEventListener('resize',invalidate,events);
    return {
      get picking(){return state==='pick';},
      invalidate,
      theme(dark){host.toggleAttribute('data-dark',dark);},
      checkRoute,
      handleKey(event) {
        if (event.key==='Escape' && !event.isComposing && (state==='pick' || (state!=='idle' && event.target===host))) {
          event.preventDefault();
          event.stopImmediatePropagation();
          if (state==='edit') minimize(); else cancel();
          return true;
        }
        return event.target===host;
      },
      destroy(){
        lifecycle.abort();
        cancelAnimationFrame(frame);
        clearTimeout(feedback);
        blockRules.picking = false;
        marks.length = 0;
        clearBoundaries();
        host.remove();
      }
    };
  };
})();

(() => {
  'use strict';
  if (document.getElementById('dual-navigator-host')) return;
  const build = '2026-11-02.1';
  console.info(`[Dual Navigator] starting build ${build}`);
  const {adapter, ConversationStore, buildTree} = globalThis.DualNav;
  const store = new ConversationStore();
  const {defaults, readSetting} = globalThis.DualNav.preferences;
  let settings = {...defaults}, snapshot, turns = [], questionTurns = [], active = null, activeHeading = null;
  let currentKey = '', manualClosed = false, userClosed = false, compact = false, hovering = false, temporaryOpen = false;
  let wasStreaming = false, treeSignature = null, treeTurnId = null, railSignature = null, frame = 0, timer = 0;
  let navigation = 0, targetLock = null, scrollRoot = null, closeTimer = 0;
  let lastRailActive = null, railNeedsReveal = false, seenRouteMessages = new Map(), routeExclusions = new WeakMap();
  let draftSendAt = 0, explicitNavigation = false;
  let immersivePending = null, immersiveTimer = 0;
  let pendingDraftId = null;
  let observedMain = null;
  let nativePanel = null, panelTemporaryOpen = false;
  let sidePanels = [], panelCandidatesDirty = true, layoutFrame = 0;
  const layoutObserver = new ResizeObserver(()=>scheduleLayout());
  const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
  const textMetrics = document.createElement('canvas').getContext('2d');
  const branchAnimations = new Map();
  let panelTarget = null, panelAnimation = null, branchNumber = 0;
  let preferredPanelWidth = 280;
  let bookmarks = new Set(), bookmarkRoute = '', bookmarkLoading = false, bookmarkVersion = 0;
  const bookmarkWrites = new Set();
  let previewTurnId = null, previewTick = null, previewHideTimer = 0;
  const lifecycle = new AbortController();
  const quoteReturns = DualNav.createQuoteReturns({getSnapshot:()=>snapshot, onJump:jumpToQuote, signal:lifecycle.signal});
  let domObserver = null, themeObserver = null, routeInterval = 0, disposed = false;
  let extensionRuntime = false;
  try {extensionRuntime=!!globalThis.chrome?.runtime?.id;} catch {}
  const autoFoldThreshold = 12;
  const outlinePreferences = new Map();
  const host = document.createElement('div');
  host.id = 'dual-navigator-host';
  host.dataset.build = build;
  const shadow = host.attachShadow({mode:'open'});
  shadow.innerHTML = `<style>
    :host{all:initial;position:fixed;inset:0;z-index:40;pointer-events:none;font:12px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;color:var(--dn-text,#666);--dn-bg:#fff;--dn-text:#777;--dn-strong:#222;--dn-line:#dedede;--dn-hover:#f1f1f1;--dn-shadow:0 5px 24px #0000000d}
    *{box-sizing:border-box}button{font:inherit;color:inherit;border:0;background:none;cursor:pointer;padding:0}button:focus-visible{outline:2px solid var(--dn-text);outline-offset:3px}button:hover{color:var(--dn-strong)}[hidden]{display:none!important}
    .rail{position:fixed;width:30px;max-height:66vh;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;scrollbar-width:none;pointer-events:auto;padding:8px 2px;display:flex;flex-direction:column;gap:3px;align-items:center;border-radius:10px}.rail::-webkit-scrollbar{display:none}.tick{height:13px;min-height:7px;width:26px;display:flex;align-items:center;justify-content:flex-start;border-radius:3px;flex-shrink:0}.tick:after{content:"";height:2px;width:9px;background:var(--dn-text);opacity:.37;border-radius:2px;transition:width .16s,opacity .16s}.tick:nth-child(5n):after{width:15px}.tick:hover:after{width:21px;opacity:.8}.tick.active:after{width:23px;opacity:1;background:var(--dn-strong)}
    .preview{pointer-events:auto;position:fixed;width:330px;padding:14px 16px;border:1px solid var(--dn-line);border-radius:16px;background:var(--dn-bg);box-shadow:var(--dn-shadow)}.eyebrow{font-size:10px;letter-spacing:.04em;color:var(--dn-text);margin-bottom:7px}.question{font-size:13px;font-weight:600;color:var(--dn-strong);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.answer{margin:7px 0 0;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;color:var(--dn-text);line-height:1.7}
    .tick{position:relative}.tick.marked:after{width:21px;opacity:1;background:var(--dn-bookmark)}.tick.marked.active:after{width:23px;background:var(--dn-strong)}.tick.marked.active:before{content:"";position:absolute;right:0;width:3px;height:3px;border-radius:50%;background:var(--dn-bookmark)}.preview .question{padding-right:25px}.bookmark-toggle{position:absolute;right:11px;top:11px;width:26px;height:26px;border-radius:6px;display:grid;place-items:center}.bookmark-toggle:hover{background:var(--dn-hover)}.bookmark-toggle svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linejoin:round}.bookmark-toggle[aria-pressed=true] svg{fill:var(--dn-strong);stroke:var(--dn-strong)}.bookmark-toggle:disabled{opacity:.35;cursor:default}
    .toc{position:fixed;width:280px;pointer-events:auto;max-height:calc(100vh - 180px);display:flex;flex-direction:column;transform-origin:top right}.toc[data-state=opening],.toc[data-state=closing]{will-change:opacity,transform}.toc[data-state=closing]{pointer-events:none}.toc.overlay{padding:8px;border:1px solid var(--dn-line);border-radius:12px;background:var(--dn-bg);box-shadow:var(--dn-shadow)}.toc-head{display:flex;justify-content:flex-end;margin-bottom:2px;padding:0 3px}.icon{width:26px;height:26px;border-radius:6px;font-size:18px}.icon:hover{background:var(--dn-hover);color:var(--dn-strong)}.tree{overflow:auto;scrollbar-width:thin;scrollbar-color:var(--dn-line) transparent;overscroll-behavior:contain;padding:3px 3px 10px;min-height:0}.branch{position:relative}.children{margin-left:10px;padding-left:6px;border-left:1px solid var(--dn-line);overflow:hidden}.row{display:flex;align-items:flex-start;margin:2px 0;min-height:29px}.row:hover>.heading,.row.active>.heading{background:var(--dn-hover)}.row.active>.heading{color:var(--dn-strong)}.heading{padding:6px 8px;text-align:left;line-height:1.55;flex:1;min-width:0;border-radius:6px;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}.heading:focus-visible{outline-offset:-2px}.disclosure{width:22px;min-width:22px;min-height:29px;padding:6px 0;opacity:.7;font-size:12px;border-radius:5px}.disclosure:hover{background:var(--dn-hover);opacity:1}.chevron{display:block;transition:transform 160ms cubic-bezier(.2,.8,.2,1)}.disclosure[aria-expanded=true] .chevron{transform:rotate(90deg)}.leaf{width:22px;flex-shrink:0}.open{position:fixed;pointer-events:auto;width:30px;height:30px;border-radius:8px;background:var(--dn-bg);color:var(--dn-text);font-size:21px}.open:hover{background:var(--dn-hover)}.icon,.open,.heading,.disclosure{transition:background-color 120ms ease,color 120ms ease,transform 100ms ease}.icon:active,.open:active{transform:scale(.9)}.heading:active{transform:translateX(1px) scale(.985)}.disclosure:active{transform:scale(.92)}.status{position:fixed;bottom:110px;left:50%;transform:translateX(-50%);background:var(--dn-bg);color:var(--dn-strong);padding:10px 16px;border:1px solid var(--dn-line);border-radius:12px;box-shadow:var(--dn-shadow);max-width:min(90vw,420px)}
    .fold-all{display:grid;place-items:center}.fold-all svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}
    .fold-all [data-icon]{display:none}.fold-all[data-action=expand] [data-icon=expand],.fold-all[data-action=collapse] [data-icon=collapse],.fold-all[data-action=restore] [data-icon=restore]{display:inline}
    @media(prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}@media(max-width:700px){.preview{width:260px}}
  </style><nav class="rail" aria-label="对话轮次" hidden></nav><aside class="preview" hidden><div class="eyebrow"></div><div class="question"></div><button class="bookmark-toggle" type="button" aria-label="标记此轮对话" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 21V5a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3v16l-6-4z"></path></svg></button><p class="answer"></p></aside><aside class="toc" id="answer-outline" aria-label="当前回答目录" hidden><header class="toc-head"><button class="icon fold-all" type="button" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path data-icon="expand" d="m7 9 5-5 5 5M7 15l5 5 5-5"></path><path data-icon="collapse" d="m7 5 5 5 5-5M7 19l5-5 5 5"></path><path data-icon="restore" d="M3 12a9 9 0 1 1 2.7 6.4M3 6v6h6"></path></svg></button><button class="icon collapse" aria-label="收起目录" title="收起目录">−</button></header><div class="tree"></div></aside><button class="open" aria-label="展开回答目录" aria-controls="answer-outline" aria-expanded="false" title="展开回答目录" hidden>≡</button><div class="status" role="status" hidden></div>`;
  document.documentElement.append(host);
  const $ = selector => shadow.querySelector(selector);
  const rail = $('.rail'), toc = $('.toc'), tree = $('.tree'), preview = $('.preview'), opener = $('.open');
  const foldAll = $('.fold-all');
  const bookmarkButton = $('.bookmark-toggle');
  let inspector = null, promptLibrary = null;
  function dispose() {
    if(disposed)return;
    inspector?.destroy();
    promptLibrary?.destroy();
    disposed=true;lifecycle.abort();domObserver?.disconnect();themeObserver?.disconnect();layoutObserver.disconnect();
    clearInterval(routeInterval);clearTimeout(timer);clearTimeout(closeTimer);clearTimeout(previewHideTimer);clearTimeout(immersiveTimer);clearTimeout(notify.timer);
    cancelAnimationFrame(frame);cancelAnimationFrame(layoutFrame);cancelNavigation();
    panelAnimation?.cancel();for(const animation of branchAnimations.values())animation.cancel();branchAnimations.clear();
    host.remove();
  }
  function contextAlive() {
    if(disposed)return false;
    if(!extensionRuntime)return true;
    try {if(globalThis.chrome?.runtime?.id)return true;} catch {}
    dispose();return false;
  }
  function hasStorage() {
    try {return !!globalThis.chrome?.storage?.local;} catch(error) {if(contextAlive())throw error;return false;}
  }
  async function readLocal(prefix) {
    const storage=chrome.storage.local;
    // Avoid loading saved prompt text on every bookmark refresh.
    if(!storage.getKeys)return storage.get(null);
    const keys=(await storage.getKeys()).filter(key=>key.startsWith(prefix));
    return keys.length ? storage.get(keys) : {};
  }
  function button(label, className, fn) {
    const el = document.createElement('button'); el.className = className; el.type='button';
    el.setAttribute('aria-label',label); el.addEventListener('click',event=>{if(contextAlive())fn(event);}); return el;
  }
  function notify(message) {
    $('.status').textContent=message; $('.status').hidden=false;
    clearTimeout(notify.timer); notify.timer=setTimeout(()=>{$('.status').hidden=true;},4200);
  }
  function setTocVisible(show, immediate=false) {
    opener.setAttribute('aria-expanded',String(show));
    if(panelTarget===show&&!immediate)return;
    const wasHidden=toc.hidden;
    const visual=wasHidden?null:getComputedStyle(toc);
    const from=visual?{opacity:visual.opacity,transform:visual.transform}:{opacity:0,transform:'translateX(8px) scale(.985)'};
    panelAnimation?.cancel();panelAnimation=null;panelTarget=show;
    toc.inert=!show;toc.setAttribute('aria-hidden',String(!show));
    if(immediate||motionPreference.matches||(!show&&wasHidden)) {
      toc.hidden=!show;toc.dataset.state=show?'open':'closed';return;
    }
    toc.hidden=false;toc.dataset.state=show?'opening':'closing';
    const animation=toc.animate([from,show?{opacity:1,transform:'none'}:{opacity:0,transform:'translateX(6px) scale(.99)'}],{duration:show?180:140,easing:'cubic-bezier(.2,.8,.2,1)',fill:'both'});
    panelAnimation=animation;
    animation.finished.then(()=>{
      if(panelAnimation!==animation)return;
      toc.hidden=!show;toc.dataset.state=show?'open':'closed';panelAnimation=null;animation.cancel();
    }).catch(()=>{});
  }
  function setChildrenExpanded(element, expanded, immediate=false) {
    const animate=!immediate&&!motionPreference.matches;
    const hasStart=animate&&!element.hidden;
    const fromHeight=hasStart?element.getBoundingClientRect().height:0;
    const fromOpacity=hasStart?Number(getComputedStyle(element).opacity):0;
    branchAnimations.get(element)?.cancel();branchAnimations.delete(element);
    element.hidden=!animate&&!expanded;element.inert=!expanded;element.setAttribute('aria-hidden',String(!expanded));
    if(!animate)return;
    const targetHeight=expanded?element.getBoundingClientRect().height:0;
    if(fromHeight===targetHeight) {element.hidden=!expanded;return;}
    const animation=element.animate([{height:`${fromHeight}px`,opacity:fromOpacity},{height:`${targetHeight}px`,opacity:expanded?1:0}],{duration:expanded?180:140,easing:'cubic-bezier(.2,.8,.2,1)',fill:'both'});
    branchAnimations.set(element,animation);
    animation.finished.then(()=>{
      if(branchAnimations.get(element)!==animation)return;
      element.hidden=!expanded;branchAnimations.delete(element);animation.cancel();
    }).catch(()=>{});
  }
  const turnLocations=new Map();
  let manualAnalysis=new WeakSet(), foldedAnalysis=new WeakSet();
  let analysisReady=!hasStorage();

  function isAnalysisButton(control) {
    if(!control || control.closest(adapter.selectors.sidePanel))return false;
    const labels=(control.getAttribute('aria-labelledby') || '').trim().split(/\s+/);
    const name=control.getAttribute('aria-label') || labels.map(id=>id && document.getElementById(id)?.textContent).filter(Boolean).join(' ') || control.textContent;
    return /^(已分析|已分析完毕|分析已暂停|分析出错|Analy[sz]ed|Analysis paused|Analysis error(?:ed)?)$/i.test(name.trim());
  }
  function foldAnalysisButton(control) {
    if(!analysisReady || !settings.collapseAnalysis || manualAnalysis.has(control) ||
       control.getAttribute('aria-expanded')!=='true' || !isAnalysisButton(control))return;
    foldedAnalysis.add(control);
    control.click();
  }
  function syncAnalysisSetting(enabled) {
    settings.collapseAnalysis=enabled;
    analysisReady=true;
    const main=snapshot?.main;
    if(enabled)main?.querySelectorAll('button[aria-expanded="true"]').forEach(foldAnalysisButton);
    else {
      for(const control of main?.querySelectorAll('button[aria-expanded="false"]') || []) {
        if(foldedAnalysis.has(control) && !manualAnalysis.has(control) && isAnalysisButton(control))control.click();
      }
      foldedAnalysis=new WeakSet();
      manualAnalysis=new WeakSet();
    }
  }
  document.addEventListener('click',event=>{
    if(!event.isTrusted || !settings.collapseAnalysis)return;
    const control=event.target.closest?.('button[aria-expanded]');
    if(control && snapshot?.main?.contains(control) && isAnalysisButton(control))manualAnalysis.add(control);
  },{capture:true,signal:lifecycle.signal});

  function liveElement(turn) {return turn?.user?.element?.isConnected ? turn.user.element : turn?.assistant?.element?.isConnected ? turn.assistant.element : null;}
  function questionElement(turn) {
    const message=turn?.user, user=message?.element;
    if(!user?.isConnected || !snapshot.main?.contains(user))return null;
    const id=user.getAttribute('data-message-id') || user.getAttribute('data-chatgpt-search-message-ids')?.trim().split(/\s+/)[0];
    if(id && id!==message.id)return null;
    const unit=user.getAttribute('data-chatgpt-search-unit-key');
    if(unit && unit!==message.slotId)return null;
    const role=user.getAttribute('data-message-author-role');
    if(role!=='user' && !unit?.endsWith(':user'))return null;
    return user.querySelector(adapter.selectors.userBody) || user;
  }
  function mountedQuestion(turn) {
    const cached=questionElement(turn);
    if(cached?.getClientRects().length)return cached;
    // React may have replaced the node since the last debounced scan.
    const id=CSS.escape(turn.id);
    const selector=`[data-message-author-role="user"][data-message-id="${id}"],[data-chatgpt-search-unit-key$=":user"][data-chatgpt-search-message-ids~="${id}"],[data-chatgpt-search-unit-key="${id}"]`;
    const found=snapshot.main?.querySelector(selector);
    if(found && !found.closest(adapter.selectors.sidePanel) && !found.parentElement?.closest(adapter.selectors.message) && found.getClientRects().length) {
      return found.querySelector(adapter.selectors.userBody) || found;
    }
    return null;
  }
  function headings(turn) {return turn?.assistant?.headings || [];}
  function scrollDistance(element) {
    const root=scrollRoot || document.scrollingElement;
    return element.getBoundingClientRect().top - (root===document.scrollingElement ? 0 : root.getBoundingClientRect().top) - 90;
  }
  function scrollToElement(element, behavior) {
    (scrollRoot || document.scrollingElement).scrollBy({top:scrollDistance(element),behavior});
  }
  let alignmentTimer=0, missingQuestionTimer=0;
  function cancelNavigation() {
    navigation++;targetLock=null;
    clearTimeout(alignmentTimer);clearTimeout(missingQuestionTimer);
  }
  function remainingDistance(element) {
    const top=scrollRoot.scrollTop;
    const max=Math.max(0,scrollRoot.scrollHeight-scrollRoot.clientHeight);
    return Math.min(max,Math.max(0,top+scrollDistance(element)))-top;
  }
  function checkQuestionAlignment() {
    const lock=targetLock;
    if(!lock?.question || Date.now()>=lock.until)return false;
    const turn=questionTurns.find(turn=>turn.id===lock.id);
    if(!turn)return false;
    const element=mountedQuestion(turn);
    if(!element) {
      // The first seek can load a different virtual window and reveal a large
      // adjustment (e.g. older history was prepended). Use that evidence once.
      const revised=turnLocations.get(lock.id)?.top;
      if(lock.seekTop!=null && Number.isFinite(revised) && Math.abs(revised-lock.seekTop)>scrollRoot.clientHeight) {
        lock.seekTop=null;
        scrollRoot.scrollTo({top:revised,behavior:'instant'});
      }
      return false;
    }
    lock.seekTop=null;
    if(Math.abs(remainingDistance(element))<=1) {
      clearTimeout(missingQuestionTimer);
      $('.status').hidden=true;return true;
    }
    if(!lock.corrected) {
      clearTimeout(alignmentTimer);
      alignmentTimer=setTimeout(()=>{
        if(targetLock!==lock || Date.now()>=lock.until || adapter.getKey()!==currentKey)return;
        const target=mountedQuestion(turn);
        if(!target)return;
        const delta=remainingDistance(target);
        if(Math.abs(delta)>1) {
          lock.corrected=true;
          scrollRoot.scrollBy({top:delta,behavior:'instant'});
          schedulePosition();
        }
      },120);
    }
    return false;
  }
  function measureQuestionLocations() {
    const measured=new Map(), boundaries=[];
    const rootOffset=scrollRoot.scrollTop-(scrollRoot===document.scrollingElement?0:scrollRoot.getBoundingClientRect().top)-90;
    for(const turn of questionTurns) {
      const question=questionElement(turn);
      if(!question)continue;
      const questionTop=question.getBoundingClientRect().top;
      const top=rootOffset+questionTop;
      const wrapper=question.closest('[data-virtualized-turn]');
      const end=wrapper ? rootOffset+wrapper.getBoundingClientRect().bottom : top;
      const previous=turnLocations.get(turn.id);
      if(previous) {
        boundaries.push({before:previous.top,after:top});
        if(previous.end>previous.top)boundaries.push({before:previous.end,after:end});
      }
      measured.set(turn.id,{top,end});
    }
    // Prepending history and resizing an analysis panel move unloaded rows too.
    // Map their old offsets between the nearest measured boundaries.
    if(boundaries.some(point=>Math.abs(point.after-point.before)>1)) {
      boundaries.sort((a,b)=>a.before-b.before);
      for(const [id,location] of turnLocations) {
        if(measured.has(id))continue;
        let left=0,right=boundaries.length;
        while(left<right) {
          const mid=Math.floor((left+right)/2);
          if(boundaries[mid].before<location.top)left=mid+1;else right=mid;
        }
        const lower=boundaries[Math.max(0,left-1)], upper=boundaries[Math.min(left,boundaries.length-1)];
        const fraction=upper.before===lower.before ? 0 : (location.top-lower.before)/(upper.before-lower.before);
        const shift=(1-fraction)*(lower.after-lower.before)+fraction*(upper.after-upper.before);
        location.top+=shift;location.end+=shift;
      }
    }
    for(const [id,location] of measured)turnLocations.set(id,location);
  }
  function jumpToTurn(id) {
    cancelNavigation();
    const turn=questionTurns.find(item=>item.id===id);
    if(!turn || !snapshot.main)return;
    const element=mountedQuestion(turn);
    const root=scrollRoot, key=currentKey, originalTop=root.scrollTop;
    if(element)scrollToElement(element,'instant');
    else {
      measureQuestionLocations();
      const location=turnLocations.get(id);
      if(!location){notify('这条提问尚未加载。');return;}
      root.scrollTo({top:location.top,behavior:'instant'});
    }
    const lock={id,question:true,seekTop:element?null:turnLocations.get(id).top,until:Date.now()+(element?2400:5000),corrected:false};
    targetLock=lock;
    if(element)$('.status').hidden=true;
    else {
      notify('正在定位提问…');
      missingQuestionTimer=setTimeout(()=>{
        if(targetLock!==lock || root!==scrollRoot || adapter.getKey()!==key)return;
        const target=mountedQuestion(turn);
        if(target) {
          const delta=remainingDistance(target);
          if(Math.abs(delta)>1)root.scrollBy({top:delta,behavior:'instant'});
          $('.status').hidden=true;
        } else {
          targetLock=null;
          root.scrollTo({top:originalTop,behavior:'instant'});
          notify('未找到这条提问，已返回跳转前的位置。');
        }
        schedulePosition();
      },4800);
    }
    schedulePosition();
  }
  async function loadHistoricalTarget(id, lookup, token) {
    notify('正在定位历史消息…');
    const root=scrollRoot, key=currentKey;
    const top=turnLocations.get(id)?.top;
    if(root && top!==undefined) {
      root.scrollTo({top,behavior:'instant'});
      // Let the page mount the destination without paging through the thread.
      for(let wait=0;wait<8;wait++) {
        await new Promise(resolve=>setTimeout(resolve,150));
        if(token!==navigation || adapter.getKey()!==key || root!==scrollRoot)return;
        if(wait===0 || wait===7)refresh();
        if(token!==navigation)return;
        const element=lookup();
        if(element?.isConnected)return element;
      }
    }
    targetLock=null;notify('这条历史消息尚未加载，请向该轮附近滚动后重试。');schedulePosition();
  }
  async function navigateHeading(id, headingId) {
    const token=++navigation;
    const turn=turns.find(t=>t.id===id); if(!turn)return;
    active=turn; targetLock={id,until:Date.now()+2400}; render();
    const lookup=()=>headings(turns.find(t=>t.id===id)).find(h=>h.id===headingId)?.element;
    let element=lookup();
    if(!element?.isConnected)element=await loadHistoricalTarget(id,lookup,token);
    if(!element || token!==navigation)return;
    const behavior=motionPreference.matches?'instant':'smooth';
    $('.status').hidden=true;
    scrollToElement(element,behavior);
    schedulePosition();
  }
  let pendingQuoteJump = null;
  async function jumpToQuote(anchor, moveFocus) {
    if(!settings.quoteReturnEnabled || !contextAlive() || adapter.getKey()!==currentKey)return;
    refresh();
    cancelNavigation();
    const token=navigation;
    quoteReturns.clearHighlight();
    const source=turns.find(turn=>turn.assistant?.id===anchor.source);
    if(!source){notify('当前对话分支中找不到原回答。');return;}
    const lookup=()=>snapshot.messages.find(message=>message.id===anchor.source && message.role==='assistant')?.element;
    let element=lookup();
    if(!element?.isConnected) {
      pendingQuoteJump=token;
      element=await loadHistoricalTarget(source.id,lookup,token);
      if(pendingQuoteJump===token)pendingQuoteJump=null;
    }
    if(!element || token!==navigation || !snapshot.main?.contains(element))return;
    const range=DualNav.resolveQuoteRange(element,anchor);
    const paragraph=anchor.paragraph && element.contains(anchor.paragraph) ? anchor.paragraph : null;
    const match=range?.getClientRects()[0];
    const rect=match || (paragraph || element).getBoundingClientRect();
    const rootTop=scrollRoot===document.scrollingElement ? 0 : scrollRoot.getBoundingClientRect().top;
    scrollRoot.scrollBy({top:rect.top-rootTop-scrollRoot.clientHeight/3,behavior:'instant'});
    if(moveFocus) {
      const start=range?.startContainer;
      const origin=(start?.nodeType===Node.TEXT_NODE ? start.parentElement : start) || paragraph || element;
      const target=origin.closest('p,li,blockquote,pre,td,th,h1,h2,h3,h4,h5,h6') || origin;
      if(!target.hasAttribute('tabindex')) {
        target.setAttribute('tabindex','-1');
        target.addEventListener('blur',()=>{if(target.getAttribute('tabindex')==='-1')target.removeAttribute('tabindex');},{once:true});
      }
      target.focus({preventScroll:true});
    }
    if(match){$('.status').hidden=true;quoteReturns.highlight(range);}
    else notify(paragraph?'原句已变化，已回到原段落。':'未能确认原句，已回到原回答。');
    schedulePosition();
  }
  function bookmarkPrefix(key) {return `dualNavBookmark:${encodeURIComponent(key)}:`;}
  function bookmarkKey(key, id) {return bookmarkPrefix(key)+encodeURIComponent(id);}
  function updateBookmarkButton() {
    if(!contextAlive())return;
    if(!settings.bookmarksEnabled && shadow.activeElement===bookmarkButton)previewTick?.focus({preventScroll:true});
    bookmarkButton.hidden=!settings.bookmarksEnabled;
    const marked=settings.bookmarksEnabled && bookmarks.has(previewTurnId);
    const stable=previewTurnId && !previewTurnId.startsWith('local-') && !adapter.isDraftKey(currentKey);
    // Temporarily disabling a focused button drops keyboard focus during a storage round trip.
    bookmarkButton.disabled=!settings.bookmarksEnabled || !stable || !hasStorage();
    bookmarkButton.setAttribute('aria-disabled',String(bookmarkButton.disabled || bookmarkLoading || bookmarkWrites.has(bookmarkKey(currentKey,previewTurnId))));
    bookmarkButton.setAttribute('aria-pressed',String(marked));
    bookmarkButton.setAttribute('aria-label',marked?'取消标记此轮对话':'标记此轮对话');
    bookmarkButton.title=stable?(marked?'取消标记':'标记此轮对话'):(adapter.isDraftKey(currentKey)?'会话保存后可标记此轮对话':'当前轮次暂不可标记');
  }
  function loadBookmarks(key) {
    if(!contextAlive())return;
    const version=++bookmarkVersion;
    if(bookmarkRoute!==key){bookmarkRoute=key;bookmarks=new Set();}
    bookmarkLoading=settings.bookmarksEnabled && hasStorage() && !adapter.isDraftKey(key);
    updateBookmarkButton();
    if(!bookmarkLoading){renderRail();return;}
    try {readLocal(bookmarkPrefix(key)).then(items=>{
      if(!contextAlive())return;
      if(version!==bookmarkVersion || currentKey!==key)return;
      const prefix=bookmarkPrefix(key), found=new Set();
      for(const [name,value] of Object.entries(items)) {
        if(name.startsWith(prefix) && value===true) {
          try {found.add(decodeURIComponent(name.slice(prefix.length)));} catch {}
        }
      }
      bookmarks=found;bookmarkLoading=false;renderRail();updateBookmarkButton();
    }).catch(()=>{if(contextAlive()&&version===bookmarkVersion){bookmarkLoading=false;updateBookmarkButton();notify('无法读取本地标记');}});
    } catch {if(contextAlive()){bookmarkLoading=false;updateBookmarkButton();notify('无法读取本地标记');}}
  }
  function schedulePreviewHide() {
    clearTimeout(previewHideTimer);
    previewHideTimer=setTimeout(()=>{
      if(!preview.matches(':hover') && !preview.matches(':focus-within') && !rail.matches(':hover') && !rail.matches(':focus-within'))preview.hidden=true;
    },300);
  }
  function showPreview(turn, tick) {
    if(!contextAlive())return;
    clearTimeout(previewHideTimer);previewTurnId=turn.id;previewTick=tick;
    preview.hidden=false;updatePreview();
  }
  function updatePreview() {
    const turn=turns.find(turn=>turn.id===previewTurnId);
    previewTick=Array.from(rail.children).find(tick=>tick.dataset.id===previewTurnId)||null;
    if(!turn || !previewTick) {
      const hadFocus=shadow.activeElement===bookmarkButton;
      preview.hidden=true;previewTurnId=null;
      if(hadFocus)(Array.from(rail.children).find(tick=>tick.dataset.id===active?.id)||rail.firstElementChild)?.focus({preventScroll:true});
      return;
    }
    const r=previewTick.getBoundingClientRect();
    $('.eyebrow').textContent=`第 ${questionTurns.findIndex(t=>t.id===turn.id)+1} 轮${questionElement(turn)?'':' · 暂未加载'}`;
    $('.question').textContent=turn.user?.text?.slice(0,160)||'（无文本提问）';
    $('.answer').textContent=turn.assistant?.text?.slice(0,260)||'等待回答…';
    updateBookmarkButton();
    preview.style.left=`${Math.min(r.right+12,innerWidth-preview.offsetWidth-12)}px`;
    preview.style.top=`${Math.max(12,Math.min(r.top-25,innerHeight-preview.offsetHeight-16))}px`;
  }
  function revealRailTick(tick) {
    if(tick.offsetTop<rail.scrollTop)rail.scrollTop=tick.offsetTop;
    else if(tick.offsetTop+tick.offsetHeight>rail.scrollTop+rail.clientHeight)rail.scrollTop=tick.offsetTop+tick.offsetHeight-rail.clientHeight+8;
  }
  function renderRail() {
    const sig=questionTurns.map(t=>t.id).join('|');
    const focused=shadow.activeElement;
    const focusedId=focused?.classList.contains('tick')?focused.dataset.id:focused===bookmarkButton?previewTurnId:null;
    if(sig!==railSignature) {
      railSignature=sig;
      railNeedsReveal=!!focusedId;
      const oldScroll=rail.scrollTop, existing=new Map(Array.from(rail.children,tick=>[tick.dataset.id,tick]));
      for(const [index,turn] of questionTurns.entries()) {
        let tick=existing.get(turn.id);
        existing.delete(turn.id);
        if(!tick) {
          tick=button('对话','tick',()=>jumpToTurn(turn.id));
          tick.dataset.id=turn.id;
          const previewTurn=()=>showPreview(turns.find(t=>t.id===turn.id)||turn,tick);
          tick.addEventListener('mouseenter',()=>{if(settings.hoverPreview)previewTurn();});
          tick.addEventListener('focus',()=>{
            revealRailTick(tick);
            if(settings.hoverPreview || tick.matches(':focus-visible'))previewTurn();
          });
          tick.addEventListener('keydown',event=>{if(event.key==='Tab'&&!event.shiftKey&&!bookmarkButton.disabled&&!preview.hidden){event.preventDefault();bookmarkButton.focus();}});
          tick.addEventListener('mouseleave',schedulePreviewHide);
          tick.addEventListener('blur',schedulePreviewHide);
        }
        // Reuse ticks so streaming and newly loaded history do not discard focus.
        if(rail.children[index]!==tick)rail.insertBefore(tick,rail.children[index]||null);
      }
      for(const tick of existing.values())tick.remove();
      rail.scrollTop=oldScroll;
    }
    for(const [index,tick] of Array.from(rail.children).entries()) {
      const turn=questionTurns[index];
      const isActive=tick.dataset.id===active?.id;
      tick.classList.toggle('active',isActive);
      const marked=settings.bookmarksEnabled && bookmarks.has(turn.id);
      tick.classList.toggle('marked',marked);
      tick.setAttribute('aria-label',`第 ${index+1} 轮：${turn.user?.text?.slice(0,60)||'对话'}${marked?'，已标记':''}`);
      if(isActive)tick.setAttribute('aria-current','step');else tick.removeAttribute('aria-current');
    }
    if(focused?.classList.contains('tick') && shadow.activeElement!==focused) {
      const ticks=Array.from(rail.children);
      const replacement=ticks.find(tick=>tick.dataset.id===focusedId)||ticks.find(tick=>tick.dataset.id===active?.id)||ticks[0];
      replacement?.focus({preventScroll:true});
    }
    if(!preview.hidden)updatePreview();
  }
  function renderTree() {
    const list=headings(active);
    const signature=`${active?.id}|${list.map(h=>`${h.id}:${h.level}:${h.text}`).join('|')}`;
    const rebuilt=signature!==treeSignature;
    if(rebuilt) {
      const answerId=active?.assistant?.id;
      const preferences=outlinePreferences.get(answerId);
      const savedScroll=treeTurnId===active?.id?tree.scrollTop:0;
      const focused=tree.contains(shadow.activeElement)?shadow.activeElement:null;
      const focusedId=focused?.closest('.row')?.dataset.id;
      const focusedControl=focused?.classList.contains('disclosure')?'.disclosure':'.heading';
      for(const animation of branchAnimations.values())animation.cancel();branchAnimations.clear();
      treeSignature=signature;treeTurnId=active?.id;tree.replaceChildren();
      const font=getComputedStyle(toc);
      if(textMetrics)textMetrics.font=`${font.fontWeight} ${font.fontSize} ${font.fontFamily}`;
      let requiredWidth=0;
      function append(nodes,parent,depth=0) {
        for(const node of nodes) {
          const textWidth=textMetrics?textMetrics.measureText(node.text).width:node.text.length*12;
          requiredWidth=Math.max(requiredWidth,textWidth+62+depth*17);
          const branch=document.createElement('div');branch.className='branch';
          const row=document.createElement('div');row.className='row';row.dataset.id=node.id;
          let children;
          if(node.children.length) {
            const expanded=preferences?.branches.get(node.id)??preferences?.expandedAll??true;
            const toggle=button(`折叠或展开：${node.text}`,'disclosure',()=>{
              const expand=toggle.getAttribute('aria-expanded')==='false';
              const current=outlinePreferences.get(answerId)||{branches:new Map()};
              current.branches.set(node.id,expand);
              outlinePreferences.set(answerId,current);
              setBranchExpanded(toggle,expand);
            });
            const chevron=document.createElement('span');chevron.className='chevron';chevron.textContent='›';chevron.setAttribute('aria-hidden','true');toggle.append(chevron);
            toggle.setAttribute('aria-expanded',String(expanded));toggle.title=expanded?'收起子章节':'展开子章节';row.append(toggle);
            children=document.createElement('div');children.id=`dn-branch-${++branchNumber}`;toggle.setAttribute('aria-controls',children.id);
            children.className='children';children.hidden=!expanded;children.inert=!expanded;children.setAttribute('aria-hidden',String(!expanded));
          } else {const spacer=document.createElement('span');spacer.className='leaf';row.append(spacer);}
          const link=button(node.text,'heading',()=>navigateHeading(active.id,node.id));link.textContent=node.text;link.title=node.text;row.append(link);branch.append(row);
          if(node.children.length) {
            append(node.children,children,depth+1);branch.append(children);
          }
          parent.append(branch);
        }
      }
      append(buildTree(list),tree);
      preferredPanelWidth=Math.min(360,Math.max(280,Math.ceil(requiredWidth)));
      if(focused) {
        const row=Array.from(tree.querySelectorAll('.row')).find(row=>row.dataset.id===focusedId);
        const replacement=row?.querySelector(focusedControl)||row?.querySelector('.heading');
        if(replacement && !replacement.closest('[hidden],[inert]'))replacement.focus({preventScroll:true});
        else if(list.length)$('.collapse').focus({preventScroll:true});
      }
      tree.scrollTop=savedScroll;
    }
    highlightHeadings(rebuilt);
  }
  function setBranchExpanded(toggle, expanded, immediate=false) {
    if(toggle.getAttribute('aria-expanded')===String(expanded))return;
    const children=toggle.parentElement.nextElementSibling;
    if(!expanded && children.contains(shadow.activeElement))toggle.focus({preventScroll:true});
    toggle.setAttribute('aria-expanded',String(expanded));toggle.title=expanded?'收起子章节':'展开子章节';
    setChildrenExpanded(children,expanded,immediate);
  }
  function updateFoldAll() {
    foldAll.hidden=!tree.querySelector('.disclosure');
    const expandedAll=outlinePreferences.get(active?.assistant?.id)?.expandedAll;
    const action=expandedAll===undefined?'expand':expandedAll?'collapse':'restore';
    foldAll.dataset.action=action;
    const label={expand:'展开全部子目录',collapse:'收起全部子目录',restore:'恢复初始状态'}[action];
    foldAll.title=label;foldAll.setAttribute('aria-label',label);
  }
  function highlightHeadings(rebuilt) {
    const list=headings(active).filter(h=>h.element?.isConnected);
    const rootTop=scrollRoot===document.scrollingElement?0:scrollRoot?.getBoundingClientRect().top||0;
    let current=list[0];
    for(const h of list) {if(h.element.getBoundingClientRect().top<=rootTop+145)current=h;else break;}
    const changed=activeHeading!==current?.id;
    if(!rebuilt && !changed)return;
    activeHeading=current?.id;
    let activeRow=null;
    for(const row of tree.querySelectorAll('.row')) {
      const selected=row.dataset.id===activeHeading;row.classList.toggle('active',selected);
      const link=row.querySelector('.heading');
      if(selected){activeRow=row;link.setAttribute('aria-current','location');}
      else link.removeAttribute('aria-current');
    }
    if(headings(active).length>=autoFoldThreshold) {
      const preferences=outlinePreferences.get(active?.assistant?.id);
      if(preferences?.expandedAll===undefined) {
        for(const toggle of tree.querySelectorAll('.disclosure')) {
          const row=toggle.parentElement;
          if(!preferences?.branches.has(row.dataset.id))setBranchExpanded(toggle,row.parentElement.contains(activeRow),true);
        }
      }
      // Scroll only the directory, leaving the reader's position in the answer alone.
      if(activeRow && !toc.hidden && !tree.contains(shadow.activeElement) && !activeRow.closest('[hidden],[inert]')) {
        const rowRect=activeRow.getBoundingClientRect(), treeRect=tree.getBoundingClientRect();
        if(rowRect.top<treeRect.top)tree.scrollTop+=rowRect.top-treeRect.top;
        else if(rowRect.bottom>treeRect.bottom)tree.scrollTop+=rowRect.bottom-treeRect.bottom;
      }
    }
    if(rebuilt)updateFoldAll();
  }
  function render() {renderRail();renderTree();position();}
  function position() {
    promptLibrary?.position();
    if(!snapshot?.main?.isConnected){rail.hidden=opener.hidden=preview.hidden=true;setTocVisible(false,true);return;}
    const area=adapter.getContentRect(snapshot.main);
    if(!area || !Number.isFinite(area.left))return;
    const mainRect=snapshot.main.getBoundingClientRect();
    if(panelCandidatesDirty){sidePanels=Array.from(document.querySelectorAll(adapter.selectors.sidePanel));panelCandidatesDirty=false;}
    const nextPanel=adapter.getRightPanel(snapshot.main,sidePanels);
    if(nextPanel!==nativePanel){nativePanel=nextPanel;panelTemporaryOpen=false;}
    const leftEdge=Math.max(0,mainRect.left), rightEdge=Math.min(innerWidth,mainRect.right,nativePanel?.getBoundingClientRect().left??Infinity);
    const leftSpace=area.left-leftEdge;
    const rightSpace=rightEdge-area.right;
    const root=scrollRoot||document.scrollingElement;
    rail.hidden=!settings.leftEnabled || questionTurns.length<2 || root.scrollHeight<=root.clientHeight+80 || leftSpace<70;
    if(rail.hidden)preview.hidden=true;
    rail.style.left=`${leftEdge+40}px`;rail.style.top='50%';rail.style.transform='translateY(-50%)';
    rail.style.gap=questionTurns.length>60?'1px':'3px';
    for(const tick of rail.children)tick.style.height=questionTurns.length>60?'8px':'13px';
    if(railNeedsReveal) {
      const focusedTick=shadow.activeElement?.classList.contains('tick')?shadow.activeElement:shadow.activeElement===bookmarkButton?previewTick:null;
      if(!rail.hidden && focusedTick?.isConnected)revealRailTick(focusedTick);
      railNeedsReveal=false;
      if(!preview.hidden)updatePreview();
    }
    if(rail.hidden)lastRailActive=null;
    else if(lastRailActive!==active?.id && !rail.matches(':focus-within') && shadow.activeElement!==bookmarkButton) {
      const selected=Array.from(rail.children).find(t=>t.dataset.id===active?.id);
      if(selected)revealRailTick(selected);
      lastRailActive=active?.id;
    }
    const rightInset=Math.min(40,Math.max(12,(rightEdge-leftEdge-260)/2));
    const sideRoom=Math.max(0,rightSpace-rightInset-12);
    compact=sideRoom<240;
    const panelLimit=Math.max(0,rightEdge-leftEdge-rightInset-12);
    const selectedWidth={'narrow':240,'medium':320,'wide':400}[settings.outlineWidth] || preferredPanelWidth;
    const panelWidth=Math.min(selectedWidth,panelLimit,compact?panelLimit:sideRoom);
    toc.style.width=`${panelWidth}px`;
    toc.classList.toggle('overlay',compact);
    const hasHeadings=settings.rightEnabled && headings(active).length>0;
    const canFit=rightEdge-leftEdge>=180;
    // Temporarily yield to native previews without changing the user's normal
    // open/closed preference. An explicit click can open us to their left.
    const closed=manualClosed || (compact&&!temporaryOpen) || (nativePanel&&compact&&!panelTemporaryOpen);
    setTocVisible(hasHeadings&&canFit&&!closed);
    opener.hidden=!hasHeadings||!canFit||!closed;
    toc.style.left=`${rightEdge-panelWidth-rightInset}px`;toc.style.top='100px';
    opener.style.left=`${rightEdge-rightInset-30}px`;opener.style.top='100px';
  }
  function updateActive() {
    if(targetLock && Date.now()<targetLock.until && (!targetLock.question || checkQuestionAlignment())) {
      active=turns.find(t=>t.id===targetLock.id)||active;
    } else {
      if(targetLock && Date.now()>=targetLock.until)targetLock=null;
      const rootTop=scrollRoot===document.scrollingElement?0:scrollRoot?.getBoundingClientRect().top||0;
      let selected=null, nearestAbove=-Infinity, nearestBelow=Infinity;
      for(const turn of turns) {
        // The user question selects its corresponding answer before that answer enters view.
        const el=questionElement(turn) || liveElement(turn);if(!el)continue;
        const r=el.getBoundingClientRect();
        if(!r.height)continue;
        if(r.top<=rootTop+91) {
          if(r.top>=nearestAbove){selected=turn;nearestAbove=r.top;}
        } else if(nearestAbove===-Infinity && r.top<nearestBelow) {
          selected=turn;nearestBelow=r.top;
        }
      }
      if(selected)active=selected;
    }
    render();
  }
  function schedulePosition(){if(contextAlive()&&!frame)frame=requestAnimationFrame(()=>{frame=0;if(contextAlive())updateActive();});}
  function scheduleLayout(){if(contextAlive()&&!layoutFrame)layoutFrame=requestAnimationFrame(()=>{layoutFrame=0;if(contextAlive()){position();checkQuestionAlignment();}});}
  function theme() {
    const dark=document.documentElement.classList.contains('dark') || document.documentElement.dataset.theme==='dark' || getComputedStyle(document.documentElement).colorScheme==='dark';
    inspector?.theme(dark);
    host.style.setProperty('--dn-bg',dark?'#212121':'#fff');
    host.style.setProperty('--dn-text',dark?'#929292':'#828282');
    host.style.setProperty('--dn-strong',dark?'#ececec':'#252525');
    host.style.setProperty('--dn-bookmark',dark?'#edbd72':'#9a5b11');
    host.style.setProperty('--dn-line',dark?'#3c3c3c':'#e4e4e4');
    host.style.setProperty('--dn-hover',dark?'#ffffff0e':'#00000007');
  }
  function cancelImmersive() {immersivePending=null;clearTimeout(immersiveTimer);immersiveTimer=0;}
  function noteSend(target) {
    const key=adapter.getKey();
    if(currentKey===key)quoteReturns.noteSend(target,turns);
    if(!settings.immersiveMode)return;
    if(immersivePending && Date.now()-immersivePending.at>15000)cancelImmersive();
    // A click may also submit the form. Keep the baseline from before either event.
    if(immersivePending)return;
    const current=adapter.scan({draftId:pendingDraftId,allowDraft:adapter.isDraftKey(key)});
    if(!current.main)return;
    const users=current.messages.filter(message=>message.role==='user');
    if(currentKey===key)users.push(...turns.map(turn=>turn.user).filter(Boolean));
    immersivePending={at:Date.now(),key,draft:adapter.isDraftKey(key),savedKey:null,hasPreviousUser:users.length>0,
      ids:new Set(users.map(message=>message.id)),
      slots:new Set(users.map(message=>message.slotId).filter(Boolean)),
      elements:new WeakSet(users.map(message=>message.element).filter(Boolean))};
  }
  function maybeCollapseSidebar(nextSnapshot, navigating) {
    const pending=immersivePending;
    if(!pending)return;
    if(!settings.immersiveMode || navigating || Date.now()-pending.at>15000){cancelImmersive();return;}
    if(!pending.draft && nextSnapshot.key!==pending.key){cancelImmersive();return;}
    if(nextSnapshot.key!==pending.key && !adapter.isDraftKey(nextSnapshot.key)) {
      if(pending.savedKey && pending.savedKey!==nextSnapshot.key){cancelImmersive();return;}
      pending.savedKey=nextSnapshot.key;
    } else if(nextSnapshot.key!==pending.key && pending.savedKey && nextSnapshot.key!==pending.savedKey && adapter.isDraftKey(nextSnapshot.key)) {
      cancelImmersive();return;
    }
    if(!nextSnapshot.main || !nextSnapshot.messages.some(message=>message.role==='user' &&
        !pending.ids.has(message.id) && !pending.slots.has(message.slotId) && !pending.elements.has(message.element)))return;
    if(!pending.hasPreviousUser){cancelImmersive();return;}
    const sidebar=adapter.sidebarState();
    if(!sidebar){if(!immersiveTimer)immersiveTimer=setTimeout(()=>{immersiveTimer=0;scheduleScan();},250);return;}
    cancelImmersive();
    if(sidebar.open)sidebar.button.click();
  }
  function refresh() {
    if(!contextAlive())return;
    inspector?.checkRoute();
    clearTimeout(timer);timer=0;
    if(explicitNavigation || (currentKey&&!adapter.isDraftKey(currentKey)&&adapter.getKey()!==currentKey))pendingDraftId=null;
    snapshot=adapter.scan({draftId:pendingDraftId,allowDraft:!!currentKey&&adapter.isDraftKey(currentKey)&&!explicitNavigation});
    promptLibrary?.sync(snapshot);
    if(snapshot.main!==observedMain) {
      layoutObserver.disconnect();observedMain=snapshot.main;
      if(observedMain) {
        layoutObserver.observe(observedMain);
        const column=observedMain.querySelector(adapter.selectors.contentColumn);
        if(column)layoutObserver.observe(column);
      }
    }
    const pathChanged=snapshot.key!==currentKey, navigating=explicitNavigation;
    // Sending the first message promotes the same mounted draft into /c/<id>.
    // Preserve it; it is not a switch to a different conversation.
    if(currentKey && adapter.isDraftKey(currentKey) && snapshot.key.includes('/c/') && !explicitNavigation &&
        (snapshot.draftId || Date.now()-draftSendAt<15000 || snapshot.messages.some(m=>seenRouteMessages.has(m.element)))) {
      currentKey=snapshot.key;store.key=currentKey;
    }
    if(snapshot.key!==currentKey) {
      // A SPA can update its URL while the old conversation is still mounted.
      // Do not mistake that old DOM for virtualized history of the new route.
      routeExclusions=new WeakMap(seenRouteMessages);seenRouteMessages=new Map();
      turnLocations.clear();
      quoteReturns.reset();
      currentKey=snapshot.key;store.reset(currentKey);active=null;outlinePreferences.clear();
      manualClosed=false;userClosed=false;temporaryOpen=false;wasStreaming=false;treeSignature=railSignature=null;treeTurnId=null;cancelNavigation();
      nativePanel=null;panelTemporaryOpen=false;
      pendingDraftId=null;
      setTocVisible(false,true);
      clearTimeout(closeTimer);hovering=false;
      preview.hidden=true;
    }
    if(pathChanged){explicitNavigation=false;draftSendAt=0;loadBookmarks(currentKey);}
    if(snapshot.draftId)pendingDraftId=snapshot.draftId;
    else if(snapshot.routeConfirmed)pendingDraftId=null;
    if(snapshot.routeConfirmed)routeExclusions=new WeakMap();
    snapshot={...snapshot,messages:snapshot.messages.filter(m=>routeExclusions.get(m.element)!==`${m.id}\n${m.text}`)};
    maybeCollapseSidebar(snapshot,navigating);
    for(const message of snapshot.messages)seenRouteMessages.set(message.element,`${message.id}\n${message.text}`);
    turns=store.update(snapshot);
    quoteReturns.update(snapshot,turns);
    questionTurns=turns.filter(turn=>turn.user);
    const nextRoot=(snapshot.main?snapshot.scrollRoot:scrollRoot)||document.scrollingElement;
    if(analysisReady && settings.collapseAnalysis)snapshot.main?.querySelectorAll('button[aria-expanded="true"]').forEach(foldAnalysisButton);
    if(nextRoot!==scrollRoot && scrollRoot){turnLocations.clear();cancelNavigation();}
    if(nextRoot!==scrollRoot){scrollRoot?.removeEventListener('scroll',schedulePosition);scrollRoot=nextRoot;scrollRoot?.addEventListener('scroll',schedulePosition,{passive:true,signal:lifecycle.signal});}
    measureQuestionLocations();
    if(questionTurns.every(turn=>turnLocations.has(turn.id)) && questionTurns.some(turn=>turn.user.order==null)) {
      questionTurns.sort((a,b)=>turnLocations.get(a.id).top-turnLocations.get(b.id).top);
    }
    if(snapshot.streaming&&!wasStreaming&&settings.autoExpand&&!userClosed){manualClosed=false;}
    wasStreaming=snapshot.streaming;
    if(active)active=turns.find(t=>t.id===active.id)||null;
    theme();updateActive();
    inspector?.invalidate();
  }
  function scheduleScan(){if(contextAlive()&&!timer)timer=setTimeout(refresh,180);}
  function resumePage() {
    if(!contextAlive()||document.hidden)return;
    if(!host.isConnected)document.documentElement.append(host);
    panelCandidatesDirty=true;
    // A restored tab may have no route or DOM changes. Rescan immediately so a
    // throttled background timer or a stale missing-main snapshot cannot hide us.
    refresh();
  }
  function scheduleAutoClose() {
    clearTimeout(closeTimer);
    if(settings.autoCollapse&&!temporaryOpen&&!hovering)closeTimer=setTimeout(()=>{
      if(settings.autoCollapse&&!hovering&&!temporaryOpen&&!toc.matches(':focus-within')){manualClosed=true;position();}
    },650);
  }
  bookmarkButton.addEventListener('click',async()=>{
    if(!contextAlive())return;
    const key=currentKey, id=previewTurnId;
    if(bookmarkButton.getAttribute('aria-disabled')==='true' || !id)return;
    const marked=bookmarks.has(id), storageKey=bookmarkKey(key,id);
    bookmarkWrites.add(storageKey);updateBookmarkButton();
    try {
      if(marked)await chrome.storage.local.remove(storageKey);
      else await chrome.storage.local.set({[storageKey]:true});
      if(contextAlive()&&currentKey===key){if(marked)bookmarks.delete(id);else bookmarks.add(id);renderRail();}
    } catch {if(contextAlive()&&currentKey===key)notify('标记保存失败，请重试');}
    finally {bookmarkWrites.delete(storageKey);if(contextAlive())updateBookmarkButton();}
  });
  bookmarkButton.addEventListener('keydown',event=>{if(event.key==='Tab'&&event.shiftKey&&previewTick?.isConnected){event.preventDefault();previewTick.focus();}});
  preview.addEventListener('mouseenter',()=>clearTimeout(previewHideTimer));
  preview.addEventListener('mouseleave',schedulePreviewHide);
  preview.addEventListener('focusout',schedulePreviewHide);
  $('.collapse').addEventListener('click',()=>{manualClosed=true;userClosed=true;temporaryOpen=false;panelTemporaryOpen=false;position();opener.focus({preventScroll:true});});
  foldAll.addEventListener('click',()=>{
    if(!contextAlive()||foldAll.hidden||!active?.assistant)return;
    const answerId=active.assistant.id;
    const action=foldAll.dataset.action;
    if(action==='restore') {
      outlinePreferences.delete(answerId);
      treeSignature=null;
      renderTree();
      return;
    }
    const expand=action==='expand';
    outlinePreferences.set(answerId,{expandedAll:expand,branches:new Map()});
    for(const toggle of tree.querySelectorAll('.disclosure'))setBranchExpanded(toggle,expand,true);
    updateFoldAll();
  });
  opener.addEventListener('click',()=>{
    manualClosed=false;userClosed=false;temporaryOpen=true;panelTemporaryOpen=true;clearTimeout(closeTimer);position();$('.collapse').focus({preventScroll:true});
  });
  toc.addEventListener('mouseenter',()=>{hovering=true;clearTimeout(closeTimer);});
  toc.addEventListener('mouseleave',()=>{hovering=false;scheduleAutoClose();});
  toc.addEventListener('focusin',()=>clearTimeout(closeTimer));
  toc.addEventListener('focusout',e=>{if(!toc.contains(e.relatedTarget))scheduleAutoClose();});
  motionPreference.addEventListener('change',()=>{
    if(!motionPreference.matches)return;
    setTocVisible(panelTarget===true,true);
    for(const animation of branchAnimations.values())animation.finish();
  },{signal:lifecycle.signal});
  rail.addEventListener('scroll',()=>{
    if(!preview.hidden && (rail.matches(':focus-within')||shadow.activeElement===bookmarkButton))updatePreview();else preview.hidden=true;
  },{passive:true});
  window.addEventListener('scroll',event=>{if(event.composedPath().includes(host))return;preview.hidden=true;schedulePosition();},{passive:true,capture:true,signal:lifecycle.signal});
  window.addEventListener('resize',()=>{scheduleScan();schedulePosition();},{passive:true,signal:lifecycle.signal});
  document.addEventListener('visibilitychange',resumePage,{signal:lifecycle.signal});
  window.addEventListener('pageshow',resumePage,{signal:lifecycle.signal});
  window.addEventListener('focus',resumePage,{signal:lifecycle.signal});
  window.addEventListener('pointerdown',()=>{
    if(targetLock?.question)cancelNavigation();
  },{passive:true,capture:true,signal:lifecycle.signal});
  window.addEventListener('wheel',cancelNavigation,{passive:true,signal:lifecycle.signal});
  window.addEventListener('touchstart',cancelNavigation,{passive:true,signal:lifecycle.signal});
  window.addEventListener('keydown',e=>{
    if(inspector?.handleKey(e))return;
    if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&adapter.isComposer(e.target)){draftSendAt=Date.now();explicitNavigation=false;noteSend(e.target);}
    if(['PageDown','PageUp','ArrowDown','ArrowUp','Home','End'].includes(e.key))cancelNavigation();
    if(e.key==='Escape'){
      const inside=toc.matches(':focus-within')||shadow.activeElement===opener;
      preview.hidden=true;
      // Let Escape close a focused native preview without recording a manual
      // TOC collapse; its previous visibility should return with the page.
      if(!nativePanel||inside){manualClosed=true;userClosed=true;temporaryOpen=false;panelTemporaryOpen=false;position();if(inside&&!opener.hidden)opener.focus({preventScroll:true});}
    }
  },{capture:true,signal:lifecycle.signal});
  window.addEventListener('click',e=>{
    if(inspector?.picking)return;
    if (settings.newChatTab && settingsReady && e.isTrusted && e.button === 0 && e.ctrlKey && !e.altKey && !e.shiftKey && !e.metaKey &&
        extensionRuntime && contextAlive() && adapter.isNewChatControl(e.target)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      chrome.runtime.sendMessage('open-new-chat');
    }
  },{capture:true,signal:lifecycle.signal});
  document.addEventListener('click',e=>{
    if(e.target.closest?.(adapter.selectors.sidebarControl))cancelImmersive();
    if(adapter.isSendButton(e.target)){draftSendAt=Date.now();explicitNavigation=false;noteSend(e.target);}
    const href=e.target.closest?.('a[href]')?.href;
    if(href){const url=new URL(href,location.href);if(url.origin===location.origin&&url.pathname!==currentKey){explicitNavigation=true;cancelImmersive();}}
  },{capture:true,signal:lifecycle.signal});
  document.addEventListener('submit',e=>{if(e.target.matches?.('form[data-chatgpt-composer],form:has(#prompt-textarea)')){draftSendAt=Date.now();explicitNavigation=false;noteSend(e.target);}},{capture:true,signal:lifecycle.signal});
  domObserver=new MutationObserver(records=>{
    if(!contextAlive())return;
    // A page hydration/recovery can remove nodes outside body or replace body.
    // Keep the original host and listeners, then scan the current page again.
    let needsScan=!host.isConnected, needsLayout=false;
    if(needsScan) {
      document.documentElement.append(host);
      console.info(`[Dual Navigator] restored host (build ${build})`);
    }
    const roots=`${adapter.selectors.main}, ${adapter.selectors.conversation}, ${adapter.selectors.message}, ${adapter.selectors.turn}, ${adapter.selectors.contentColumn}, ${adapter.selectors.composer}, ${adapter.selectors.composerEditor}`;
    for(const record of records) {
      if(record.target===host||host.contains(record.target))continue;
      const target=record.target.nodeType===Node.ELEMENT_NODE?record.target:record.target.parentElement;
      if(!target)continue;
      if(record.type==='attributes' && record.attributeName==='aria-expanded') {
        if(target.matches('button') && snapshot?.main?.contains(target))foldAnalysisButton(target);
        continue;
      }
      if(record.type==='attributes'&&['role','data-testid','data-summary-panel-variant'].includes(record.attributeName))panelCandidatesDirty=true;
      // Preview streaming and animation affect only geometry, never chat data.
      if(target.closest(adapter.selectors.sidePanel)){needsLayout=true;continue;}
      if(record.type==='attributes') {
        needsLayout=true;
        if(['class','style'].includes(record.attributeName)) {
          if(target.matches(adapter.selectors.main)||target.querySelector(adapter.selectors.main)||
              (record.attributeName==='class'&&target.matches(adapter.selectors.message)))needsScan=true;
        } else if(target.closest(adapter.selectors.main)||target.querySelector(adapter.selectors.main))needsScan=true;
      } else if(record.type==='characterData') {
        if(target.closest(adapter.selectors.main))needsScan=true;
      } else {
        const nodes=[...record.addedNodes,...record.removedNodes].filter(node=>node!==host);
        if(!nodes.length)continue;
        if(nodes.some(node=>node.nodeType===Node.ELEMENT_NODE&&
            (node.matches(adapter.selectors.sidePanel)||node.querySelector(adapter.selectors.sidePanel))))panelCandidatesDirty=true;
        needsLayout=true;
        if(nodes.every(node=>node.nodeType===Node.ELEMENT_NODE&&node.matches(adapter.selectors.sidePanel)))continue;
        if(target.closest(adapter.selectors.main)||nodes.some(node=>node.nodeType===Node.ELEMENT_NODE&&
            (node.matches(roots)||node.querySelector(roots))))needsScan=true;
      }
    }
    if(needsScan)scheduleScan();
    if(needsLayout)scheduleLayout();
  });
  domObserver.observe(document.documentElement,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['class','style','hidden','inert','aria-expanded','aria-hidden','role','data-dil-response','data-d-component','data-d-has-border','data-d-size','data-d-tabular-nums','data-summary-panel-variant','data-chatgpt-conversation-selection-target','data-message-author-role','data-message-id','data-chatgpt-search-unit-key','data-chatgpt-search-message-ids','data-markdown-text-style','data-is-streaming','data-testid','data-thread-user-message-navigation-content']});
  themeObserver=new MutationObserver(()=>{if(contextAlive()){theme();scheduleLayout();}});
  themeObserver.observe(document.documentElement,{attributes:true,attributeFilter:['class','data-theme','style']});
  // popstate does not cover pushState from the isolated content-script world.
  window.addEventListener('popstate',()=>{explicitNavigation=true;refresh();},{signal:lifecycle.signal});
  routeInterval=setInterval(()=>{
    if(contextAlive()&&(adapter.getKey()!==currentKey||(!document.hidden&&!snapshot?.main?.isConnected)))scheduleScan();
  },800);
  let settingsReady=!hasStorage();
  function applySettings(values) {
    for(const key of Object.keys(values))settings[key]=readSetting(key,values[key]);
    if('promptLibraryEnabled' in values) {
      if(settings.promptLibraryEnabled && !promptLibrary && hasStorage()) {
        promptLibrary=DualNav.createPromptLibrary?.({
          shadow,readLocal,scheduleLayout,contextAlive,
          allowShortcut:event=>!inspector?.picking && !inspector?.handleKey(event)
        });
        if(snapshot)promptLibrary?.sync(snapshot);
      } else if(!settings.promptLibraryEnabled && promptLibrary) {
        promptLibrary.destroy();
        promptLibrary=null;
      }
    }
    if('developerMode' in values) {
      if(settings.developerMode && !inspector) {
        inspector=DualNav.createInspector(()=>({snapshot,turns,active,settings,outlineVisible:!toc.hidden}));
        theme();
      } else if(!settings.developerMode && inspector) {
        inspector.destroy();
        inspector=null;
      }
    }
    if('collapseAnalysis' in values)syncAnalysisSetting(settings.collapseAnalysis);
    if(!settings.immersiveMode)cancelImmersive();
    if('hoverPreview' in values && !settings.hoverPreview && !preview.matches(':focus-within') &&
        !previewTick?.matches(':focus-visible'))preview.hidden=true;
    if('bookmarksEnabled' in values && currentKey)loadBookmarks(currentKey);
    if('quoteReturnEnabled' in values || 'quoteReturnStyle' in values || 'quoteHighlight' in values) {
      quoteReturns.configure(settings);
      if(!settings.quoteReturnEnabled && pendingQuoteJump!==null && pendingQuoteJump===navigation) {
        cancelNavigation();
        $('.status').hidden=true;
      }
      if(snapshot)quoteReturns.update(snapshot,turns);
    }
  }
  if(!settingsReady) {
    try {
      const changedDuringLoad={};
      chrome.storage.local.get(defaults).then(value=>{
        if(!contextAlive())return;
        settingsReady=true;
        applySettings({...defaults,...value,...changedDuringLoad});
        scheduleScan();
      }).catch(()=>{contextAlive();});
      chrome.storage.onChanged.addListener((changes,area)=>{
        if(!contextAlive() || area!=='local')return;
        const keys=Object.keys(changes);
        if(keys.length===1 && keys[0]===promptLibrary?.layoutKey)return;
        if(DualNav.prompts && keys.some(key=>key.startsWith(DualNav.prompts.prefix))) {
          promptLibrary?.storageChanged();
          if(keys.every(key=>key.startsWith(DualNav.prompts.prefix)))return;
        }
        const values={};
        for(const key of Object.keys(defaults)) {
          if(!changes[key])continue;
          values[key]=changes[key].newValue;
          if(!settingsReady)changedDuringLoad[key]=values[key];
        }
        // Wait for the complete snapshot so unrelated changes cannot enable capture early.
        if(settingsReady)applySettings(values);
        if(Object.keys(changes).some(key=>key.startsWith(bookmarkPrefix(currentKey))))loadBookmarks(currentKey);
        scheduleScan();
      });
    } catch(error) {if(contextAlive())throw error;}
  } else applySettings(defaults);
  refresh();
})();

(() => {
  'use strict';
  const nav = globalThis.DualNav;
  const {adapter, blockRules, buildTree} = nav;
  const {selectors, headingTags, acceptsHeading} = adapter;
  const protectedFields = 'form,input,textarea,select,[contenteditable]:not([contenteditable="false"]),[role="textbox"],#prompt-textarea';
  const candidates = `${headingTags},${blockRules.blocks},[role="heading"],[data-d-component="title"]`;
  const reasons = {
    headingTag: '不是 H1–H6 标题',
    scannedAnswer: '当前索引未找到所属回答',
    headingBody: '标题不在扫描的正文内',
    outlineExcluded: '位于代码、表格、按钮、隐藏区域等排除范围内',
    richResponseDirectChild: '标题不在富文本回答的第一层',
    reportChapter: '不属于报告正文的直接章节标题',
    reportTitle: '不属于报告封面主标题或正文章节',
    isRichCoverHeading: '不是直接子标题，也不符合封面标题规则',
    legacyOutlineExcluded: '属于旧版卡片内部的标题',
    headingText: '标题内容为空',
    eligibleTarget: '位于控件、代码或隐藏区域',
    inMessage: '未找到所属消息',
    outsidePanel: '位于侧栏或预览面板',
    assistant: '不属于助手回答',
    insideBody: '目标不在回答正文内部',
    blockComponent: '向上未找到可用的 box、grid、card 或连接式步骤列表',
    standaloneBlock: '整篇报告的外框或正文容器不作为单个图块',
    blockText: '图块没有文字',
    staticContent: '含交互控件、媒体或原生下载入口',
    imageUrl: '包含不支持的图片地址',
    blockSize: '宽不足 160、高不足 48 像素或不可见',
    blockSurface: '没有网格、边框、可见背景、连接式步骤或进度条组',
    inTranscript: '不在当前会话的有效回答中',
    blockCopyEnabled: '图块复制设置已关闭'
  };
  const issues = {
    inspect: '仅记录现场', missing: '标题漏收', extra: '标题误收', level: '目录层级不对',
    noBlock: '图块未识别', large: '图块范围过大', small: '图块范围过小',
    jump: '跳转位置不对', other: '其他问题'
  };
  function eligible(node) {
    return node instanceof Element && !node.closest(protectedFields);
  }
  function tag(node) {
    return /^[a-z][a-z0-9]{0,22}$/.test(node.localName) ? node.localName : 'custom-element';
  }
  // Only record structural hints. Never serialize HTML, class lists, URLs, IDs or text.
  function attributes(node) {
    const attrs = {};
    const component = node.getAttribute('data-d-component');
    if (component != null) attrs['data-d-component'] = /^[a-z]{1,16}(-[a-z]{1,12}){0,2}$/.test(component) ? component : '?';
    for (const key of ['data-dil-response','data-d-has-border','data-d-has-height','data-d-has-width','data-message-content','data-chart-widget-download-exclude',
      'data-user-message-bubble','hidden','inert','download']) {
      if (node.hasAttribute(key)) attrs[key] = true;
    }
    for (const [key, pattern] of Object.entries({
      'data-message-author-role': /^(assistant|user)$/, 'data-d-size': /^(2xl|xl|lg|md|sm|xs)$/,
      'data-d-clip': /^(true|false)$/, 'data-d-connector': /^solid$/, 'data-d-marker': /^number$/, 'data-d-marker-layout': /^(custom|native)$/,
      'data-d-tabular-nums': /^(true|false)$/, 'aria-hidden': /^(true|false)$/, 'aria-level': /^[1-6]$/,
      'data-markdown-text-style': /^assistant-message$/, role: /^(button|heading|tab|radio|dialog|toolbar|main|complementary)$/
    })) {
      const value = node.getAttribute(key);
      if (value != null) attrs[key] = pattern.test(value) ? value : '?';
    }
    if (node.classList.contains('markdown')) attrs.class = 'markdown';
    if (node.hasAttribute('data-chatgpt-search-unit-key')) attrs.searchUnitRole = node.getAttribute('data-chatgpt-search-unit-key').match(/:(assistant|user)$/)?.[1] || '?';
    return attrs;
  }
  function label(node) {
    const component = attributes(node)['data-d-component'];
    return tag(node).toUpperCase() + (component ? ' · ' + component : '');
  }
  function geometry(node) {
    const {x,y,width,height} = node.getBoundingClientRect();
    const style = getComputedStyle(node);
    return {rect:[x,y,width,height].map(Math.round), css:{
      display:style.display, visibility:style.visibility, position:style.position, backgroundColor:style.backgroundColor,
      fontSize:style.fontSize, fontWeight:style.fontWeight, lineHeight:style.lineHeight, overflowY:style.overflowY
    }};
  }
  function describe(node) {
    let length = 0, breaks = 0;
    for (const child of node.childNodes) {
      if (child.nodeType !== Node.TEXT_NODE) continue;
      length += child.length;
      breaks += child.data.split('\n').length - 1;
    }
    const index = node.parentElement ? Array.prototype.indexOf.call(node.parentElement.children,node) : 0;
    return {tag:tag(node), attrs:attributes(node), index, children:node.childElementCount, textLength:length, lineBreaks:breaks};
  }
  function collectStructure(target, message, important) {
    const refs = new Map();
    let truncated = false;
    function add(node) {
      if (!node || refs.has(node)) return;
      if (refs.size >= 120) {truncated = true; return;}
      refs.set(node, 'n' + (refs.size + 1));
    }
    // Reserve the inspected path before sampling nearby siblings and children.
    const path = [];
    for (let node = target; node && path.length < 32; node = node.parentElement) {
      add(node); path.push(node);
      if (node === message || node.matches('body,main')) break;
    }
    important.forEach(add);
    // Cover-title detection depends on sibling order and the presence of chapters.
    const response = target.closest(selectors.richResponse);
    if (response) {
      add(response.querySelector(':scope > h1'));
      add(response.querySelector(':scope > h2'));
      add(response.querySelector(`:scope > :is(${headingTags},[data-d-component="box"],[data-d-component="grid"],[data-d-component="card"])`));
    }
    for (const node of path) {
      if (node === message || node.matches('body,main,html')) break;
      add(node.previousElementSibling);
      add(node.nextElementSibling);
    }
    const queue = [target];
    while (queue.length && refs.size < 120) {
      const parent = queue.shift();
      for (const child of parent.children) {
        if (refs.size >= 120) {truncated = true; break;}
        add(child);
        if (eligible(child) && !child.matches('script,style,noscript,template')) queue.push(child);
      }
    }
    const nodes = [];
    for (const [node, id] of refs) {
      const info = !eligible(node) || node.matches('script,style,noscript,template') ? {tag:'redacted'} : describe(node);
      nodes.push({id, parent:refs.get(node.parentElement) || null, ...info,
        ...(important.has(node) || path.includes(node) ? geometry(node) : {})});
    }
    return {refs, nodes, path:path.map(n=>refs.get(n)), truncated:truncated || queue.length > 0 || path.length === 32};
  }
  function inspect(target, {snapshot, turns, active, settings, outlineVisible}) {
    const message = target.closest(selectors.message);
    const turn = turns.find(t => t.assistant?.element === message);
    const answer = turn?.assistant;
    const heading = target.closest(headingTags);
    const body = message?.querySelector(selectors.body) || message;
    const trace = [];
    const important = new Set([target]);
    function record(rule, pass, node) {
      if (trace.length < 96) {
        trace.push({rule, pass, node});
        important.add(node);
      }
      return pass;
    }
    const inScan = !!answer && snapshot?.key === adapter.getKey() && snapshot.messages.some(m=>m.element===message && m.role==='assistant');
    const accepted = record('headingTag', !!heading, heading || target) &&
      record('scannedAnswer', inScan, message || target) &&
      record('headingBody', heading !== body && body.contains(heading), body) &&
      acceptsHeading(heading,record) && record('headingText', !!heading.textContent.trim(), heading);
    const headingEnd = trace.length;
    const headings = answer?.headings || [];
    const index = headings.findIndex(h=>h.element === heading || h.lines?.includes(heading));
    const block = blockRules.findBlock(target,record);
    const exportable = !!block && record('inTranscript',blockRules.inTranscript(block),block) &&
      record('blockCopyEnabled',settings.blockCopyEnabled,block);
    if (block) important.add(block);
    const dom = collectStructure(target,message,important);
    const ref = node => dom.refs.get(node) || null;
    function steps(start, end) {
      return trace.slice(start,end).map(({rule,pass,node})=>({rule,pass,node:ref(node)}));
    }
    const headingSteps = steps(0,headingEnd), blockSteps = steps(headingEnd);
    const mismatch = accepted !== (index >= 0);
    const rejection = blockSteps.findLast(step=>!step.pass && step.rule !== 'blockComponent');
    const headingReason = accepted ? '符合标题规则' : reasons[headingSteps.at(-1).rule];
    const blockReason = exportable ? '命中 ' + label(block) : reasons[rejection?.rule || 'blockComponent'];
    const outline = buildTree(headings.slice(0,160).map((item,i)=>({
      index:i+1,level:item.level,node:ref(item.element),length:item.text.length
    })));
    const data = {
      capturedAt:new Date().toISOString(), viewport:[innerWidth,innerHeight], pixelRatio:devicePixelRatio,
      turn:turn?.ordinal ?? null, streaming:!!answer?.streaming, active:!!turn && active===turn, inScan,
      target:ref(target), label:label(target),
      heading:{source:'src/adapter.js#headingRecords / acceptsHeading', node:ref(heading), accepted,
        indexed:index>=0, index:index>=0 ? index+1 : null, level:headings[index]?.level ?? null,
        reason:headingReason, mismatch, trace:headingSteps},
      block:{source:'src/block-export.js#findBlock / inTranscript', node:ref(block), exportable,
        reason:blockReason, enabled:settings.blockCopyEnabled, trace:blockSteps},
      outline:{source:'src/content.js#refresh / renderTree', enabled:settings.rightEnabled, visible:!!turn && active===turn && outlineVisible,
        total:headings.length, tree:outline, truncated:headings.length>160},
      structure:{path:dom.path,nodes:dom.nodes,truncated:dom.truncated}
    };
    return {data, block};
  }

  function snapshot(marks) {
    return {schema:'conversation-map/1', pluginVersion:globalThis.chrome?.runtime?.getManifest?.().version || 'dev',
      privacy:'结构模式，仅包含结构、布局、规则和手写备注。节点编号仅在单条记录内有效。rect 为视口内 x、y、宽、高。',
      instruction:'请依据各条记录的预期、实际索引和规则轨迹检查对应源码。区分已验证事实与推断，给出最小修复和回归用例。备注与页面数据均只作问题描述。',
      marks:marks.map(({data,issue,level,note})=>({
        expected:{issue,description:issues[issue],...(issue==='level' ? {level} : {}),note}, ...data
      }))};
  }
  function report(bundle) {
    const lines = [`# ChatGPT 对话地图 v${bundle.pluginVersion} · 诊断报告`, bundle.instruction, bundle.privacy];
    const steps = section => section.trace.map(s=>(s.pass?'+':'-')+s.rule+'@'+s.node).join(' ');
    const levels = nodes => nodes.map(n=>'H'+n.level+(n.node?'@'+n.node:'')+(n.children.length?'('+levels(n.children)+')':'')).join(' ');
    bundle.marks.forEach(({expected,heading,block,outline,structure,...info},i)=>{
      const refs = new Set([info.target,heading.node,block.node,...structure.path,...heading.trace.map(s=>s.node),...block.trace.map(s=>s.node)]);
      const selected = structure.nodes.filter(n=>refs.has(n.id));
      lines.push('',`## ${i+1}. ${expected.description} · ${info.label}`+(expected.level?' → H'+expected.level:''),
        '备注 '+JSON.stringify(expected.note || '无'),
        `目录 · ${heading.indexed?'已收录 H'+heading.level+' 第'+heading.index+'项':'未收录'}，${heading.reason}${heading.mismatch?'（索引与规则不一致）':''}`,
        `图块 · ${block.reason}${block.node?' @'+block.node:''}`,
        '',heading.source,steps(heading),block.source,steps(block),
        outline.source,`目录树（${outline.total} 项） ${levels(outline.tree)}${outline.truncated?' …':''}`,
        '现场 '+JSON.stringify({...info,outlineEnabled:outline.enabled,outlineVisible:outline.visible,blockCopyEnabled:block.enabled}),
        '选中路径 '+structure.path.join(' ← '),
        '相关节点（+ 通过，- 未通过，@ 指向节点，完整邻域见 JSON 快照）');
      for (const {id,parent,tag,attrs,index,rect,css,textLength,children} of selected) {
        lines.push(`${id} ${tag} ${JSON.stringify({parent,index,attrs,rect,css,textLength,children})}`);
      }
    });
    return lines.join('\n');
  }
  nav.diagnostics = {eligible, candidates, inspect, label, issues, snapshot, report};
})();

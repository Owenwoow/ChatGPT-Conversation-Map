(() => {
  'use strict';
  if (document.getElementById('dual-nav-export-host')) return;
  const {adapter, preferences: {defaults, readSetting}} = globalThis.DualNav;
  const lifecycle = new AbortController();
  const options = {signal:lifecycle.signal};
  const visuallyHidden = '[hidden],[inert]';
  const hidden = `${visuallyHidden},[aria-hidden="true"]`;
  const imageComponent = '[data-d-component="image"]';
  const imageTrigger = `${imageComponent} button[data-d-component="pressable"]`;
  const imageControls = `${imageTrigger},${imageComponent} [data-saved] button`;
  // File references are inline text chips. The serializer retains their label
  // and appearance without exporting the popover behavior.
  const inlineReference = 'span[data-d-component="popover-trigger"][data-d-inline][data-d-inline-text][aria-haspopup="dialog"]';
  const excluded = `pre,code,textarea,input,select,button:not(${imageTrigger}),[contenteditable="true"]`;
  const nativeExport = '[data-chart-widget-download-exclude],a[download],button:is([data-testid*="download" i],[aria-label^="Download" i],[aria-label^="下载"],[title^="Download" i],[title^="下载"])';
  const unsupported = `input,textarea,select,button:not(${imageControls}),[role="button"]:not(${inlineReference}),[role="radio"],[role="tab"],[contenteditable="true"],iframe,canvas,video,audio,object,embed,${nativeExport}`;
  const numberedList = 'ol[data-d-component="list"][data-d-marker-layout="custom"][data-d-marker="number"]';
  const connectedList = `${numberedList}[data-d-connector="solid"]`;
  const blocks = `[data-d-component="box"],[data-d-component="grid"],[data-d-component="card"],${connectedList}`;
  const numberedSteps = `${numberedList} > li[data-d-component="list-item"]`;
  const htmlTags = new Set('div p span strong b em i small br hr ul ol li h1 h2 h3 h4 h5 h6 table thead tbody tfoot tr th td blockquote code pre a img figure figcaption'.split(' '));
  const svgTags = new Set('svg g path rect circle ellipse line polyline polygon text tspan title'.split(' '));
  const dropTags = new Set('script style template noscript iframe object embed form input textarea select button canvas video audio'.split(' '));
  const svgAttributes = ['viewBox','width','height','d','points','x','y','x1','y1','x2','y2','cx','cy','r','rx','ry','dx','dy','transform','fill-rule','clip-rule','stroke-linecap','stroke-linejoin','stroke-width'];
  const exportLabels = {
    html: ['复制图块 HTML','已复制','复制失败'],
    png: ['复制图块 PNG','已复制 PNG','复制 PNG 失败'],
    svg: ['复制图块 SVG','已复制 SVG','复制 SVG 失败']
  };
  const cssProperties = ['display','box-sizing','width','height','min-width','min-height','max-width','max-height','flex-direction','flex-wrap','flex-grow','flex-shrink','flex-basis','align-items','align-self','justify-content','gap','grid-template-columns','grid-column','grid-row','padding','margin','border','border-radius','background-color','background-clip','color','font-family','font-size','font-weight','font-style','line-height','text-align','text-decoration-line','white-space','overflow','overflow-wrap','aspect-ratio','object-fit','object-position','vertical-align','list-style-type','border-collapse','border-spacing','fill','stroke','stroke-width'];
  const host = document.createElement('div');
  host.id = 'dual-nav-export-host';
  host.hidden = true;
  const shadow = host.attachShadow({mode:'open'});
  shadow.innerHTML = `<style>
    :host{all:initial;position:fixed;inset:0;overflow:hidden;pointer-events:none;z-index:45;font:12px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;color:var(--be-text,#222)}:host([hidden]),[hidden]{display:none!important}
    *{box-sizing:border-box}.copy{position:fixed;display:grid;place-items:center;width:30px;height:30px;padding:0;border:0;border-radius:6px;background:transparent;color:var(--be-text,#888);opacity:.65;cursor:pointer;pointer-events:auto;transition:background-color 140ms ease,color 140ms ease,opacity 140ms ease}.copy:hover,.copy:focus-visible{background:var(--be-hover,#0000000c);color:var(--be-hover-text,#333);opacity:1}.copy:focus-visible{outline:2px solid #6b9ce6;outline-offset:2px}.copy[data-state=success],.copy[data-state=error]{opacity:1}.copy[aria-busy=true]{cursor:progress;opacity:.45}
    .copy svg{display:block;width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}.copy .check-icon{display:none}.copy[data-state=success] .copy-icon{display:none}.copy[data-state=success] .check-icon{display:block;color:#4ade80}.copy[data-state=error]{color:#ef4444}.status{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
    @media(prefers-reduced-motion:reduce){.copy{transition:none}}
  </style><button class="copy" type="button" data-state="idle" aria-label="复制图块 HTML"><svg class="copy-icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"></rect><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"></path></svg><svg class="check-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6"></path></svg><span class="status" aria-live="polite"></span></button>`;
  document.documentElement.append(host);
  const copy = shadow.querySelector('.copy'), status = shadow.querySelector('.status');
  let current = null, route = adapter.getKey(), frame = 0, hideTimer = 0, feedbackTimer = 0, disposed = false, keyboardFocus = false, copying = false;
  let extensionRuntime = false;
  try {extensionRuntime = !!globalThis.chrome?.runtime?.id;} catch {}
  let enabled = defaults.blockCopyEnabled, format = defaults.blockCopyFormat;
  let pendingSettings = new Set();
  let storageChanges = null;
  const resizeObserver = new ResizeObserver(schedulePosition);

  function alive() {
    if (disposed) return false;
    if (!extensionRuntime) return true;
    try {if (globalThis.chrome?.runtime?.id) return true;} catch {}
    disposed = true; lifecycle.abort(); resizeObserver.disconnect(); clearInterval(routeTimer);
    try {storageChanges?.removeListener(onSettingsChanged);} catch {}
    clearTimeout(hideTimer); clearTimeout(feedbackTimer); cancelAnimationFrame(frame); host.remove();
    return false;
  }
  function resetFeedback() {
    clearTimeout(feedbackTimer);
    const [label] = exportLabels[format];
    copy.dataset.state = 'idle'; copy.setAttribute('aria-label',label); copy.title = label; status.textContent = '';
  }
  function hide() {
    clearTimeout(hideTimer); clearTimeout(feedbackTimer); resizeObserver.disconnect();
    current = null; host.hidden = true; resetFeedback();
  }
  function applySetting(key, value) {
    if (key === 'blockCopyEnabled') {
      enabled = readSetting(key,value);
      if (!enabled) hide();
    } else {
      format = readSetting(key,value);
      resetFeedback();
    }
  }
  const settingKeys = ['blockCopyEnabled','blockCopyFormat'];
  function onSettingsChanged(changes, area) {
    if (area !== 'local' || !alive()) return;
    for (const key of settingKeys) {
      if (!changes[key]) continue;
      pendingSettings?.add(key);
      applySetting(key,changes[key].newValue);
    }
  }
  function scheduleHide() {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => {if (!(keyboardFocus && shadow.activeElement)) hide();},180);
  }
  function opaqueBackground(element) {
    const colors = [];
    for (let node = element; node; node = node.parentElement) {
      colors.push(getComputedStyle(node).backgroundColor);
    }
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 1;
    const context = canvas.getContext('2d');
    context.fillStyle = '#fff'; context.fillRect(0,0,1,1);
    for (const color of colors.reverse()) {context.fillStyle = color; context.fillRect(0,0,1,1);}
    const [r,g,b] = context.getImageData(0,0,1,1).data;
    return `rgb(${r},${g},${b})`;
  }
  function imageUrl(image) {
    const src = image.currentSrc || image.getAttribute('src');
    if (!src) return null;
    try {
      const url = new URL(src, location.href);
      return url.protocol === 'https:' && !url.username && !url.password ? url.href : null;
    } catch {return null;}
  }
  function canExport(block, trace) {
    const control = block.querySelector(unsupported);
    trace?.('staticContent', !control, control || block);
    if (control) return false;
    const invalid = Array.from(block.querySelectorAll('img')).find(image => !imageUrl(image));
    trace?.('imageUrl', !invalid, invalid || block);
    return !invalid;
  }
  function isProgressGroup(node) {
    // Transparent stacks have no border. Each row pairs a label with a clipped
    // track and a sized fill. A normal column of paragraphs must not match.
    if (!node.matches('[data-d-component="box"]') || node.childElementCount < 2) return false;
    const track = ':scope > [data-d-component="box"][data-d-clip="true"][data-d-has-height] > [data-d-component="box"][data-d-has-width][data-d-has-height]';
    return Array.from(node.children).every(row => row.matches('[data-d-component="box"]') &&
      row.querySelector(':scope > [data-d-component="row"]') && row.querySelector(track));
  }
  function findBlock(target, trace) {
    if (!(target instanceof Element)) return null;
    const skip = target.closest(`${excluded},${hidden}`);
    trace?.('eligibleTarget', !skip, skip || target);
    if (skip) return null;
    const message = target.closest(adapter.selectors.message);
    trace?.('inMessage', !!message, message || target);
    if (!message) return null;
    const panel = message.closest(adapter.selectors.sidePanel);
    trace?.('outsidePanel', !panel, panel || message);
    if (panel) return null;
    const role = message.getAttribute('data-message-author-role') || message.getAttribute('data-chatgpt-search-unit-key')?.match(/:(user|assistant)$/)?.[1];
    trace?.('assistant', role === 'assistant', message);
    if (role !== 'assistant') return null;
    const body = message.querySelector(adapter.selectors.body) || message;
    trace?.('insideBody', target !== body && body.contains(target), body);
    const report = adapter.richReport?.(target.closest(adapter.selectors.richResponse));
    let candidate = null;
    for (let node = target; node && node !== body && body.contains(node); node = node.parentElement) {
      const matches = node.matches(blocks);
      trace?.('blockComponent', matches, node);
      if (!matches) continue;
      if (report && (node === report.frame || node === report.body)) {
        trace?.('standaloneBlock', false, node);
        break;
      }
      const hasText = !!node.textContent.trim();
      trace?.('blockText', hasText, node);
      if (!hasText || !canExport(node, trace)) continue;
      const rect = node.getBoundingClientRect(), style = getComputedStyle(node);
      const visible = rect.width >= 160 && rect.height >= 48 && style.visibility === 'visible';
      trace?.('blockSize', visible, node);
      if (!visible) continue;
      const surface = node.matches(`[data-d-component="grid"],[data-d-has-border],${connectedList}`) ||
        !['transparent','rgba(0, 0, 0, 0)'].includes(style.backgroundColor) || isProgressGroup(node);
      trace?.('blockSurface', surface, node);
      if (surface) candidate = node;
    }
    return candidate;
  }
  function inTranscript(block) {
    // A newly saved conversation can keep its local DOM marker. Copying uses
    // the hovered transcript, so pass that marker without allowing other drafts.
    const draftId = block.closest(adapter.selectors.conversation)?.getAttribute('data-chatgpt-conversation-selection-target');
    const snapshot = adapter.scan({draftId});
    return snapshot.messages.some(message => message.role === 'assistant' && message.element.contains(block));
  }
  globalThis.DualNav.blockRules = {blocks, findBlock, inTranscript, hide};
  function show(block) {
    if (!enabled) return;
    if (block === current) {clearTimeout(hideTimer); return;}
    if (!inTranscript(block)) return;
    hide(); current = block; route = adapter.getKey();
    if (!host.isConnected) document.documentElement.append(host);
    const dark = getComputedStyle(block).color.match(/[\d.]+/g)?.slice(0,3).map(Number);
    const isDark = dark && dark.reduce((a,b) => a+b,0) > 450;
    host.style.setProperty('--be-text',isDark ? '#aaa' : '#777');
    host.style.setProperty('--be-hover-text',isDark ? '#ddd' : '#333');
    host.style.setProperty('--be-hover',isDark ? '#ffffff0d' : '#0000000c');
    host.hidden = false; resizeObserver.observe(block); position();
  }
  function position() {
    if (!alive() || !current) return;
    if (!current.isConnected || adapter.getKey() !== route || current.closest(hidden)) {hide(); return;}
    const rect = current.getBoundingClientRect();
    if (!rect.width || !rect.height || rect.bottom <= 0 || rect.top >= innerHeight || rect.right <= 0 || rect.left >= innerWidth) {hide(); return;}
    const width = copy.offsetWidth, height = copy.offsetHeight;
    copy.style.left = `${Math.max(8,Math.min(rect.right-width-8,innerWidth-width-8))}px`;
    copy.style.top = `${Math.max(8,Math.min(rect.top+8,innerHeight-height-8))}px`;
  }
  function schedulePosition() {
    if (!frame) frame = requestAnimationFrame(() => {frame = 0; position();});
  }
  function escape(value) {
    return String(value).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/\r/g,'&#13;').replace(/\n/g,'&#10;');
  }
  function portableStyle(value) {
    return value && !/url\s*\(|expression\s*\(|@import|var\s*\(/i.test(value);
  }
  function inlineStyle(style, properties) {
    return properties.map(property => [property,style.getPropertyValue(property)])
      .filter(([,value]) => portableStyle(value)).map(([property,value]) => `${property}:${value}`).join(';');
  }
  function iconAttributes(node, names = svgAttributes) {
    return names.map(name => {
      const value = node.getAttribute(name);
      return value && !/url\s*\(|javascript:|data:/i.test(value) ? ` ${name}="${escape(value)}"` : '';
    }).join('');
  }
  function exportBlock(block) {
    let count = 0;
    const stepNumbers = new Map();
    function serialize(node) {
      if (++count > 2500) throw new Error('图块过大');
      if (node.nodeType === Node.TEXT_NODE) return escape(node.textContent);
      if (node.nodeType !== Node.ELEMENT_NODE) return '';
      const tag = node.localName;
      if (dropTags.has(tag) || node.matches(hidden)) return '';
      const style = getComputedStyle(node);
      if (style.display === 'none' || style.visibility === 'hidden' || style.visibility === 'collapse' || style.opacity === '0') return '';
      // The image widget also contains gallery controls and overlay layout.
      if (node.matches(imageComponent)) {
        const image = node.querySelector('img');
        return image ? serialize(image) : '';
      }
      const src = tag === 'img' ? imageUrl(node) : null;
      if (tag === 'img' && !src) return '';
      // The site's down-arrow icon becomes editable text, without an SVG dependency.
      if (tag === 'svg' && node.getAttribute('data-d-component') === 'icon' && node.querySelector('path')?.getAttribute('d')?.startsWith('M12.707 18.707')) {
        return `<span style="display:block;height:16px;font-size:16px;line-height:16px;color:${escape(style.color)};">↓</span>`;
      }
      let marker = '', connector = '';
      if (node.matches(numberedSteps)) {
        // ChatGPT draws the number and connector with pseudo-elements. Export
        // them as HTML so the list doesn't depend on the site's stylesheet.
        const list = node.parentElement;
        const number = (stepNumbers.get(list) || 0) + 1;
        stepNumbers.set(list,number);
        const source = node.firstElementChild;
        if (source?.matches('span[data-d-marker="number"][aria-hidden="true"]:not([hidden],[inert])')) {
          const markerStyle = getComputedStyle(source);
          const counter = getComputedStyle(source,'::before');
          if (markerStyle.display !== 'none' && counter.content.startsWith('counter(')) {
            const layout = inlineStyle(markerStyle,['display','align-items','justify-content','flex-shrink','width','height','line-height']);
            marker = `<span style="${escape(layout + ';' + inlineStyle(counter,['color']))}">${number}</span>`;
          }
        }
        if (node.getAttribute('data-d-connector') === 'solid') {
          const line = getComputedStyle(node,'::after');
          if (line.content === '""' && line.position === 'absolute') {
            // Keep the bottom inset rather than freezing the computed height:
            // the line should grow when a description wraps in the note.
            const layout = inlineStyle(line,['position','inset-inline-start','inset-block-start','inset-block-end','width','background-color']);
            connector = `<span aria-hidden="true" style="${escape(layout)}"></span>`;
          }
        }
      }
      const content = marker + Array.from(node.childNodes,serialize).join('') + connector;
      if (!htmlTags.has(tag) && !svgTags.has(tag)) return content;
      let dividerThickness = null;
      if (node.matches('hr,[data-d-component="divider"]')) {
        dividerThickness = tag === 'hr' || parseFloat(style.height) <= parseFloat(style.width) ? 'height' : 'width';
      }
      const declarations = [];
      for (const property of cssProperties) {
        let value = style.getPropertyValue(property);
        if (property === 'width' || property === 'height') {
          // Preserve authored sizes and divider thickness without freezing stretch sizes.
          const declared = node.style.getPropertyValue(property);
          if (portableStyle(declared)) value = declared;
          else if (property !== dividerThickness && !node.hasAttribute(`data-d-has-${property}`)) continue;
        } else if (property === 'grid-template-columns' && value !== 'none') {
          // Keep equal columns responsive instead of freezing their computed pixel widths.
          const declared = node.style.gridTemplateColumns;
          if (portableStyle(declared)) value = declared;
        }
        if (portableStyle(value)) declarations.push(`${property}:${value}`);
      }
      if (connector) declarations.push('position:relative');
      if (node === block) declarations.push(`width:100%;margin:0;background-color:${opaqueBackground(block)};box-sizing:border-box`);
      if (src) declarations.push('display:block','width:100%','height:auto');
      let attributes = ` style="${escape(declarations.join(';'))}"`;
      if (src) return `<img${attributes} src="${escape(src)}" alt="${escape(node.getAttribute('alt') || '')}">`;
      if (tag === 'a') {
        try {
          const href = node.getAttribute('href');
          const url = href ? new URL(href,location.href) : null;
          if (url && ['http:','https:'].includes(url.protocol)) attributes += ` href="${escape(url.href)}"`;
        } catch {}
      }
      if (svgTags.has(tag)) {
        attributes += iconAttributes(node);
        if (tag === 'svg') attributes += ' xmlns="http://www.w3.org/2000/svg"';
      }
      if (['td','th'].includes(tag)) {
        for (const name of ['colspan','rowspan']) if (/^\d{1,3}$/.test(node.getAttribute(name) || '')) attributes += ` ${name}="${node.getAttribute(name)}"`;
      }
      return `<${tag}${attributes}>${['br','hr'].includes(tag) ? '' : `${content}</${tag}>`}`;
    }
    const result = serialize(block);
    if (result.length > 1000000) throw new Error('图块过大');
    return `${result}\n`;
  }

  const imagePixelLimit = 16_000_000;
  const textStyles = ['color','font-family','font-size','font-weight','font-style','letter-spacing','text-decoration-line'];
  const iconStyles = ['color','fill','fill-opacity','stroke','stroke-opacity','stroke-width','opacity','font-family','font-size','font-weight'];

  function loadImage(blob) {
    const url = URL.createObjectURL(blob);
    const image = new Image();
    image.src = url;
    return image.decode().then(() => image).finally(() => URL.revokeObjectURL(url));
  }

  async function embedImage(image, width, height, fit, position, scale) {
    const src = imageUrl(image);
    if (!src) throw new Error('无法读取图块图片');
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    function encode(source) {
      const naturalWidth = source.naturalWidth, naturalHeight = source.naturalHeight;
      let w = width, h = height;
      if (fit !== 'fill') {
        let ratio = Math.min(width/naturalWidth,height/naturalHeight);
        if (fit === 'cover') ratio = Math.max(width/naturalWidth,height/naturalHeight);
        if (fit === 'scale-down') ratio = Math.min(scale,ratio);
        if (fit === 'none') ratio = scale;
        w = naturalWidth*ratio; h = naturalHeight*ratio;
      }
      const [horizontal,vertical] = position.split(' ');
      const offset = (value,space) => {
        if (value?.endsWith('%')) return space*parseFloat(value)/100;
        if (value?.endsWith('px')) return parseFloat(value)*scale;
        return space/2;
      };
      canvas.getContext('2d').drawImage(source,offset(horizontal,width-w),offset(vertical,height-h),w,h);
      return canvas.toDataURL('image/png');
    }
    try {
      await image.decode();
      if (imageUrl(image) === src) return encode(image);
    } catch {}
    // A cross-origin image can taint the canvas even if it is already visible.
    const response = await fetch(src,{referrerPolicy:'no-referrer',signal:AbortSignal.timeout(8000)});
    if (!response.ok) throw new Error('无法读取图块图片');
    const source = await loadImage(await response.blob());
    canvas.width = width;
    return encode(source);
  }

  function exportImage(block) {
    const origin = block.getBoundingClientRect();
    const width = Math.ceil(origin.width), height = Math.ceil(origin.height);
    if (!width || !height || width > 8192 || height > 8192 || width*height > imagePixelLimit) throw new Error('图块过大');
    const scale = Math.min(2, Math.sqrt(imagePixelLimit/(width*height)),8192/width,8192/height);
    const range = document.createRange();
    const metrics = document.createElement('canvas').getContext('2d');
    const segments = new Intl.Segmenter();
    const parts = [];
    const stepNumbers = new Map();
    let count = 0, textLength = 0, imagePixels = 0;

    function bounds(rect) {
      return `x="${rect.left-origin.left}" y="${rect.top-origin.top}" width="${rect.width}" height="${rect.height}"`;
    }
    function textAt(value, style, x, top, options = '') {
      metrics.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      const ascent = metrics.measureText(value).fontBoundingBoxAscent;
      const css = `fill:currentColor;${inlineStyle(style,textStyles)}`;
      return `<text x="${x-origin.left}" y="${top+ascent-origin.top}" xml:space="preserve" style="${escape(css)}" ${options}>${escape(value)}</text>`;
    }
    function drawText(node, style) {
      const value = node.nodeValue;
      if (!value.trim()) return;
      textLength += value.length;
      if (textLength > 30_000) throw new Error('图块过大');
      const collapse = !['pre','pre-wrap','break-spaces'].includes(style.whiteSpace);
      const rtl = style.direction === 'rtl';
      const draw = (text, rect) => {
        if (!rect.width) return;
        parts.push(textAt(collapse ? text.replace(/[\t\n\r\f ]+/g,' ') : text,style,
          rtl ? rect.right : rect.left,rect.top,rtl ? 'direction="rtl"' : ''));
      };
      range.selectNodeContents(node);
      const rects = range.getClientRects();
      if (rects.length <= 1) {
        if (rects.length) draw(value,rects[0]);
        return;
      }
      // A text node can wrap across several visual lines. Use the browser's
      // measured positions without splitting surrogate pairs or combining marks.
      let line, start = 0, end = 0;
      for (const {index,segment} of segments.segment(value)) {
        range.setStart(node,index); range.setEnd(node,index+segment.length);
        const rect = range.getBoundingClientRect();
        if (!rect.width) continue;
        if (line && Math.abs(line.top-rect.top) > .5) {draw(value.slice(start,end),line); line = null;}
        if (!line) {
          line = {top:rect.top,left:rect.left,right:rect.right,width:rect.width};
          start = index;
        } else {
          line.left = Math.min(line.left,rect.left); line.right = Math.max(line.right,rect.right);
        }
        end = index+segment.length;
      }
      if (line) draw(value.slice(start,end),line);
    }
    function icon(node, rect) {
      if (++count > 2500) throw new Error('图块过大');
      if (node.nodeType === Node.TEXT_NODE) return escape(node.nodeValue);
      const tag = node.localName;
      if (!svgTags.has(tag) || node.matches(visuallyHidden)) return '';
      const style = getComputedStyle(node);
      if (style.display === 'none' || style.visibility !== 'visible') return '';
      const attributes = rect ? ` ${bounds(rect)}${iconAttributes(node,['viewBox','preserveAspectRatio'])}` : iconAttributes(node);
      return `<${tag}${attributes} style="${escape(inlineStyle(style,iconStyles))}">${Array.from(node.childNodes,child => icon(child)).join('')}</${tag}>`;
    }
    function drawStep(node, rect, style) {
      const list = node.parentElement;
      const number = (stepNumbers.get(list) || 0) + 1;
      stepNumbers.set(list,number);
      const marker = node.firstElementChild;
      if (marker?.matches('span[data-d-marker="number"][aria-hidden="true"]:not([hidden],[inert])')) {
        const markerRect = marker.getBoundingClientRect();
        const markerStyle = getComputedStyle(marker,'::before');
        if (markerRect.width && markerStyle.content.startsWith('counter(')) {
          const css = `fill:currentColor;${inlineStyle(markerStyle,textStyles)}`;
          const x = markerRect.left+markerRect.width/2-origin.left;
          const y = markerRect.top+markerRect.height/2-origin.top;
          parts.push(`<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" style="${escape(css)}">${number}</text>`);
        }
      }
      if (node.getAttribute('data-d-connector') !== 'solid') return;
      const line = getComputedStyle(node,'::after');
      const start = parseFloat(line.insetInlineStart), top = parseFloat(line.insetBlockStart);
      const width = parseFloat(line.width), height = rect.height-top-parseFloat(line.insetBlockEnd);
      if (line.content !== '""' || line.position !== 'absolute' || !width || !(height > 0) || !Number.isFinite(start)) return;
      const left = style.direction === 'rtl' ? rect.right-start-width : rect.left+start;
      parts.push(`<rect ${bounds({left,top:rect.top+top,width,height})} fill="${escape(line.backgroundColor)}"/>`);
    }
    function drawElement(node, style) {
      const rect = node.getBoundingClientRect();
      if (node.localName === 'svg') {parts.push(icon(node,rect)); return;}
      const opacity = style.opacity;
      if (opacity !== '1') parts.push(`<g opacity="${escape(opacity)}">`);
      const radius = style.borderTopLeftRadius.split(' ');
      const toPixels = (value,size) => parseFloat(value)*(value.endsWith('%') ? size/100 : 1);
      const rx = toPixels(radius[0],rect.width), ry = toPixels(radius[1] || radius[0],rect.height);
      const rounded = rx || ry ? ` rx="${rx}" ry="${ry}"` : '';
      const color = node === block ? opaqueBackground(node) : style.backgroundColor;
      if (rect.width && rect.height && color !== 'rgba(0, 0, 0, 0)') {
        if (node !== block && style.backgroundClip === 'content-box') {
          const inset = side => parseFloat(style[`padding${side}`]) + parseFloat(style[`border${side}Width`]);
          const left = inset('Left'), top = inset('Top');
          const content = {left:rect.left+left,top:rect.top+top,width:rect.width-left-inset('Right'),height:rect.height-top-inset('Bottom')};
          if (content.width > 0 && content.height > 0) parts.push(`<rect ${bounds(content)} fill="${escape(color)}"/>`);
        } else {
          parts.push(`<rect ${bounds(rect)}${rounded} fill="${escape(color)}"/>`);
        }
      }
      const border = parseFloat(style.borderTopWidth);
      if (border && ['Right','Bottom','Left'].every(side => style[`border${side}Width`] === style.borderTopWidth && style[`border${side}Color`] === style.borderTopColor)) {
        const inset = border/2;
        const inner = {left:rect.left+inset,top:rect.top+inset,width:Math.max(0,rect.width-border),height:Math.max(0,rect.height-border)};
        parts.push(`<rect ${bounds(inner)} rx="${Math.max(0,rx-inset)}" ry="${Math.max(0,ry-inset)}" fill="none" stroke="${escape(style.borderTopColor)}" stroke-width="${border}"/>`);
      } else {
        for (const [side,x1,y1,x2,y2] of [
          ['Top',0,0,rect.width,0],['Right',rect.width,0,rect.width,rect.height],
          ['Bottom',0,rect.height,rect.width,rect.height],['Left',0,0,0,rect.height]
        ]) {
          const size = parseFloat(style[`border${side}Width`]);
          if (!size) continue;
          const x = rect.left-origin.left, y = rect.top-origin.top;
          parts.push(`<line x1="${x+x1}" y1="${y+y1}" x2="${x+x2}" y2="${y+y2}" stroke="${escape(style[`border${side}Color`])}" stroke-width="${size}"/>`);
        }
      }
      const isImage = node.localName === 'img';
      const clipped = rect.width && rect.height && (isImage ? rounded : /^(hidden|clip)$/.test(style.overflow));
      if (clipped) {
        const clip = `clip-${count}`;
        parts.push(`<clipPath id="${clip}"><rect ${bounds(rect)}${rounded}/></clipPath><g clip-path="url(#${clip})">`);
      }
      if (isImage && rect.width && rect.height) {
        const w = Math.ceil(rect.width*scale), h = Math.ceil(rect.height*scale);
        imagePixels += w*h;
        if (imagePixels > imagePixelLimit) throw new Error('图块图片过大');
        const {objectFit,objectPosition} = style;
        parts.push(async () => `<image ${bounds(rect)} href="${await embedImage(node,w,h,objectFit,objectPosition,scale)}" preserveAspectRatio="none"/>`);
      } else {
        if (node.matches(numberedSteps)) drawStep(node,rect,style);
        const children = node.matches(imageComponent) ? [node.querySelector('img')].filter(Boolean) : node.childNodes;
        for (const child of children) draw(child,style);
      }
      if (clipped) parts.push('</g>');
      if (opacity !== '1') parts.push('</g>');
    }
    function draw(node, parentStyle) {
      if (++count > 2500) throw new Error('图块过大');
      if (node.nodeType === Node.TEXT_NODE) {drawText(node,parentStyle); return;}
      if (node.nodeType !== Node.ELEMENT_NODE || dropTags.has(node.localName) || node.matches(node.localName === 'svg' ? visuallyHidden : hidden)) return;
      const style = getComputedStyle(node);
      if (style.display === 'none' || style.visibility !== 'visible' || style.opacity === '0') return;
      drawElement(node,style);
    }

    draw(block);
    return Promise.all(parts.map(part => typeof part === 'function' ? part() : part)).then(content => {
      const body = content.join('').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g,'');
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${body}</svg>`;
      return {blob:new Blob([svg],{type:'image/svg+xml'}),width:Math.floor(width*scale),height:Math.floor(height*scale)};
    });
  }

  async function renderPng({blob,width,height}) {
    const image = await loadImage(blob);
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    canvas.getContext('2d').drawImage(image,0,0,width,height);
    return new Promise((resolve,reject) => canvas.toBlob(png => {
      if (png) resolve(png); else reject(new Error('无法生成 PNG'));
    },'image/png'));
  }
  async function copyImage(block, selected) {
    if (!navigator.clipboard?.write || typeof ClipboardItem !== 'function') throw new Error('无法写入图片剪贴板');
    const svg = selected === 'svg' && ClipboardItem.supports?.('image/svg+xml');
    // Share one render and one clipboard item. Apps without SVG paste support can use PNG.
    const image = Promise.resolve().then(() => exportImage(block));
    const types = {};
    if (svg) types['image/svg+xml'] = image.then(({blob}) => blob);
    types['image/png'] = image.then(renderPng);
    // Request the write during the click, before image decoding finishes.
    await Promise.all([...Object.values(types),navigator.clipboard.write([new ClipboardItem(types)])]);
    return svg ? 'svg' : 'png';
  }

  function feedback(success, output = format) {
    clearTimeout(feedbackTimer);
    copy.dataset.state = success ? 'success' : 'error';
    const message = exportLabels[output][success ? 1 : 2];
    copy.setAttribute('aria-label',message); status.textContent = message;
    copy.title = message;
    feedbackTimer = setTimeout(resetFeedback,1400);
  }
  function validTarget() {
    // The answer may have changed layout since pointerover.
    if (!alive() || !enabled || !current?.isConnected || route !== adapter.getKey() || findBlock(current) !== current || !inTranscript(current)) {hide(); return null;}
    return current;
  }
  async function writeClipboard(text) {
    try {
      if (navigator.clipboard?.writeText) {await navigator.clipboard.writeText(text); return;}
    } catch {}
    // Some page contexts deny the async API even after a user click. The
    // selection-based fallback needs no additional extension permissions.
    const selection = document.getSelection();
    const ranges = selection ? Array.from({length:selection.rangeCount},(_,i) => selection.getRangeAt(i).cloneRange()) : [];
    const focused = shadow.activeElement || document.activeElement;
    const input = document.createElement('textarea');
    input.value = text; input.readOnly = true; input.tabIndex = -1;
    input.style.cssText = 'position:fixed;left:-10000px;top:0;width:1px;height:1px;';
    document.body.append(input);
    let copied = false;
    try {input.select(); copied = document.execCommand('copy');}
    finally {
      input.remove();
      if (focused?.isConnected) focused.focus({preventScroll:true});
      if (selection) {
        selection.removeAllRanges();
        for (const range of ranges) if (range.commonAncestorContainer.isConnected) selection.addRange(range);
      }
    }
    if (!copied) throw new Error('复制失败');
  }
  copy.addEventListener('click',async () => {
    const block = validTarget(); if (!block || copying) return;
    const selected = format;
    copying = true; copy.setAttribute('aria-busy','true');
    try {
      let output = selected;
      if (selected === 'png' || selected === 'svg') {
        output = await copyImage(block,selected);
      } else {
        // Plain text preserves the complete HTML block in Markdown source.
        await writeClipboard(exportBlock(block));
      }
      if (current === block && selected === format && alive()) feedback(true,output);
    } catch {if (current === block && selected === format && alive()) feedback(false);}
    finally {copying = false; copy.removeAttribute('aria-busy');}
  },options);
  document.addEventListener('pointerover',event => {
    if (!alive() || !enabled || globalThis.DualNav.blockRules.picking) return;
    if (event.composedPath().includes(host)) {clearTimeout(hideTimer); return;}
    if (keyboardFocus && shadow.activeElement) return;
    const block = findBlock(event.target);
    if (block) show(block); else scheduleHide();
  },options);
  document.addEventListener('pointerdown',event => {
    keyboardFocus = false;
    if (!event.composedPath().includes(host) && !current?.contains(event.target)) hide();
  },options);
  document.addEventListener('keydown',event => {
    if (event.key === 'Tab') keyboardFocus = true;
    if (event.key !== 'Escape' || host.hidden) return;
    hide();
  },options);
  document.addEventListener('pointerleave',scheduleHide,options);
  host.addEventListener('pointerleave',scheduleHide,options);
  host.addEventListener('focusout',() => setTimeout(() => {if (!shadow.activeElement) scheduleHide();},0),options);
  document.addEventListener('scroll',schedulePosition,{...options,capture:true,passive:true});
  window.addEventListener('resize',schedulePosition,options);
  const routeTimer = setInterval(() => {if (alive() && current && (!current.isConnected || adapter.getKey() !== route)) hide();},500);
  try {
    const storage = globalThis.chrome?.storage;
    if (storage?.local) {
      enabled = false;
      storageChanges = storage.onChanged;
      storageChanges.addListener(onSettingsChanged);
      storage.local.get({blockCopyEnabled:defaults.blockCopyEnabled,blockCopyFormat:defaults.blockCopyFormat}).then(settings => {
        if (!alive()) return;
        for (const key of settingKeys) if (!pendingSettings.has(key)) applySetting(key,settings[key]);
      }).catch(() => {alive();}).finally(() => {pendingSettings = null;});
    }
  } catch {if (alive()) applySetting('blockCopyEnabled',false);}
})();

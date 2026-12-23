(function (root) {
  'use strict';
  const {adapter} = root.DualNav;
  const paragraphSelector = 'p,li,blockquote,pre,td,th,h1,h2,h3,h4,h5,h6';
  const editorSelector = '#prompt-textarea,textarea,[contenteditable="true"]';
  const highlightName = 'dual-nav-quote';
  const compact = text => text.replace(/\s+/g, ' ').trim();

  function readSelection(snapshot) {
    const selection = document.getSelection();
    if (!snapshot?.main || selection?.rangeCount !== 1 || selection.isCollapsed) return null;
    const range = selection.getRangeAt(0);
    const start = range.startContainer.nodeType === 1 ? range.startContainer : range.startContainer.parentElement;
    const element = start?.closest(adapter.selectors.message);
    const message = snapshot.messages.find(item => item.role === 'assistant' && item.element === element);
    if (!message || !snapshot.main.contains(element)) return null;
    if (start.closest('button,[role="button"],[role="toolbar"]') || !element.contains(range.commonAncestorContainer)) return null;
    const text = range.toString();
    if (!text.trim()) return null;
    const before = range.cloneRange();
    before.selectNodeContents(element);
    before.setEnd(range.startContainer, range.startOffset);
    const offset = before.toString().length;
    const content = element.textContent;
    const paragraph = start.closest(paragraphSelector);
    const anchor = {
      source: message.id, text, preview: compact(selection.toString()), range: range.cloneRange(),
      before: content.slice(Math.max(0, offset - 64), offset),
      after: content.slice(offset + text.length, offset + text.length + 64),
      paragraph: paragraph && element.contains(paragraph) ? paragraph : null,
      withinParagraph: !!paragraph?.contains(range.commonAncestorContainer)
    };
    // Remember how closely the other occurrences already matched. Removing
    // the selected sentence must not turn an old runner-up into a destination.
    anchor.otherScore = bestAlternativeScore(content, offset, anchor);
    anchor.paragraphOtherScore = -1;
    if (anchor.withinParagraph && anchor.otherScore >= 0) {
      before.selectNodeContents(paragraph);
      before.setEnd(range.startContainer, range.startOffset);
      anchor.paragraphOtherScore = bestAlternativeScore(paragraph.textContent, before.toString().length, anchor);
    }
    return anchor;
  }

  function bestAlternativeScore(content, offset, anchor) {
    let best = -1;
    for (let at = content.indexOf(anchor.text); at !== -1; at = content.indexOf(anchor.text, at + 1)) {
      if (at !== offset) best = Math.max(best, contextScore(content, at, anchor));
    }
    return best;
  }

  function contextScore(content, at, anchor) {
    let left = 0, right = 0;
    while (left < anchor.before.length && content[at - left - 1] === anchor.before.at(-left - 1)) left++;
    while (right < anchor.after.length && content[at + anchor.text.length + right] === anchor.after[right]) right++;
    return left + right;
  }

  function findOffset(content, anchor, threshold) {
    let best = -1, bestScore = threshold;
    for (let at = content.indexOf(anchor.text); at !== -1; at = content.indexOf(anchor.text, at + 1)) {
      const score = contextScore(content, at, anchor);
      if (score > bestScore) { best = at; bestScore = score; }
      else if (score === bestScore) best = -1;
    }
    return best;
  }

  function resolveRange(body, anchor) {
    if (body.contains(anchor.range.commonAncestorContainer) && anchor.range.toString() === anchor.text) return anchor.range;
    // If the original paragraph survived an edit, an identical sentence in
    // another paragraph cannot be the one the reader selected.
    const sameParagraph = anchor.withinParagraph && body.contains(anchor.paragraph);
    if (sameParagraph) body = anchor.paragraph;
    const offset = findOffset(body.textContent, anchor, sameParagraph ? anchor.paragraphOtherScore : anchor.otherScore);
    if (offset < 0) return null;
    const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    let position = 0, started = false;
    while (walker.nextNode()) {
      const node = walker.currentNode, end = position + node.length;
      if (!started && offset < end) { range.setStart(node, offset - position); started = true; }
      if (started && offset + anchor.text.length <= end) {
        range.setEnd(node, offset + anchor.text.length - position);
        return range;
      }
      position = end;
    }
    return null;
  }

  function matchesPreview(element, text) {
    const preview = compact(element.textContent);
    if (preview === text) return true;
    const abbreviated = preview.match(/^(.{8,}?)(?:…|\.{3})$/u);
    return !!abbreviated && text.startsWith(abbreviated[1].trimEnd());
  }

  function composerHasQuote(composer, anchor, activated) {
    if (!composer) return false;
    const text = anchor.preview;
    // The native quote is a separate preview. The typed question may itself
    // contain a copy of the sentence and is never evidence of an attachment.
    return Array.from(composer.querySelectorAll('*')).some(element => {
      if (element.matches(editorSelector) || element.querySelector(editorSelector) ||
          (element.closest(editorSelector) && !element.closest('blockquote,[contenteditable="false"]')) ||
          element.closest('[hidden],[aria-hidden="true"]')) return false;
      const control = element.closest('button,[role="button"]');
      if (control && !activated && !control.closest('[data-testid*="quote"],[data-message-quote],blockquote')) return false;
      return element.getClientRects().length > 0 && matchesPreview(element, text);
    });
  }

  function replyActionRow(answer) {
    const turn = answer.closest(adapter.selectors.turn);
    if (!turn) return null;
    const actions = 'button[data-testid="copy-turn-action-button"],button[data-testid="good-response-turn-action-button"],button[data-testid="bad-response-turn-action-button"]';
    for (const action of turn.querySelectorAll(actions)) {
      const owner = action.closest(adapter.selectors.message);
      if ((owner && owner !== answer) || action.closest('.markdown,pre') ||
          !(answer.compareDocumentPosition(action) & Node.DOCUMENT_POSITION_FOLLOWING)) continue;
      if (!owner) {
        // Shared turn wrappers may also contain actions for the user's message.
        const preceding = Array.from(turn.querySelectorAll(adapter.selectors.message)).filter(message =>
          message.compareDocumentPosition(action) & Node.DOCUMENT_POSITION_FOLLOWING);
        if (preceding.at(-1) !== answer) continue;
      }
      for (let row = action.parentElement; row && row !== turn && !row.contains(answer); row = row.parentElement) {
        if (row.querySelector(adapter.selectors.message)) break;
        if (row.matches('[role="toolbar"],[data-testid="message-actions"]') || row.querySelectorAll(actions).length > 1) return row;
      }
    }
    return null;
  }

  function endsWithBrokenAnnotation(answer) {
    if (!answer.text.endsWith(':codex-annotation')) return false;
    const body = answer.element.querySelector(adapter.selectors.body) || answer.element;
    const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT, node =>
      node.data.trim() && !node.parentElement.closest('button,[role="toolbar"],[hidden],[aria-hidden="true"]')
        ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP);
    const tail = walker.lastChild();
    return !!tail && !tail.parentElement.closest('pre,code,kbd,samp,a,blockquote') &&
      /(?:^|[\s.!?。！？]):codex-annotation\s*$/.test(tail.data);
  }

  function createAnnotationRecovery(signal) {
    const chinese = /^zh\b/i.test(document.documentElement.lang || navigator.language);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'dual-nav-annotation-recovery';
    button.setAttribute('aria-label', chinese ? '复制纯文本补发请求' : 'Copy request for a plain reply');
    button.addEventListener('click', async () => {
      const request = chinese
        ? '请用普通 Markdown 完整重发你上一条回答，引用时请用 Markdown 引用块。请只复述已有结果，避免重做之前的操作。'
        : 'Please resend your previous reply in full as plain Markdown. Use Markdown blockquotes for quotations. Restate the existing result without repeating any actions.';
      try {
        await navigator.clipboard.writeText(request);
        button.setAttribute('aria-label', chinese ? '已复制，粘贴到输入框发送' : 'Copied. Paste into the composer and send.');
      } catch {
        button.setAttribute('aria-label', chinese ? '复制失败，点击重试' : 'Copy failed. Click to retry.');
      }
    }, {signal});
    return button;
  }

  function createQuoteReturns({getSnapshot, onJump, signal}) {
    let enabled = false, showHighlight = true, linkStyle = root.DualNav.preferences.defaults.quoteReturnStyle;
    let recent = null, attached = null, pending = null, highlightTimer = 0;
    const links = new Map(), buttons = new Map();
    let annotationRecovery = null;
    function rememberSelection() {
      if (!enabled) return;
      const selection = readSelection(getSnapshot());
      if (selection) recent = selection;
    }
    document.addEventListener('pointerup', rememberSelection, {signal});
    document.addEventListener('keyup', event => { if (event.shiftKey) rememberSelection(); }, {signal});
    function captureAsk(event) {
      if (!enabled) return;
      const button = event.target.closest?.('button,[role="button"],[role="menuitem"]');
      if (button && [button.textContent, button.title, button.getAttribute('aria-label')].some(
        label => /^(?:Ask ChatGPT|(?:询问|问问?|问一下|向)\s*ChatGPT(?:\s*提问)?|引用并提问)$/i.test(label?.trim()))) {
        attached = readSelection(getSnapshot()) || recent;
      }
    }
    document.addEventListener('pointerdown', captureAsk, {capture:true, signal});
    document.addEventListener('click', captureAsk, {capture:true, signal});

    function noteSend(target, turns) {
      if (!enabled || (!recent && !attached)) return;
      const input = document.querySelector('#prompt-textarea');
      const composer = target?.closest('form') || input?.closest('form') ||
        (input || target)?.closest('[data-type="unified-composer"],#composer-background');
      const anchor = [attached, recent].find(candidate => candidate && composerHasQuote(composer, candidate, candidate === attached));
      // Enter or a send-button click can also generate a submit event.
      if (!anchor && pending && performance.now() - pending.at < 300) return;
      if (!anchor && !attached) { pending = null; return; }
      const editor = composer?.querySelector(editorSelector);
      pending = {
        anchor: anchor || attached, confirmed: !!anchor, at: performance.now(),
        prompt: compact(editor?.value ?? editor?.textContent ?? ''),
        known: new Set(turns.filter(turn => turn.user).map(turn => turn.id))
      };
    }

    function update(snapshot, turns) {
      // A plain follow-up can request the last reply again when ChatGPT cuts it off.
      const answer = turns.at(-1)?.assistant;
      const recoveryTarget = answer && !snapshot.streaming && snapshot.main?.contains(answer.element) &&
        endsWithBrokenAnnotation(answer) ? answer.element : null;
      if (annotationRecovery && annotationRecovery.parentElement !== recoveryTarget) {
        annotationRecovery.remove();
        annotationRecovery = null;
      }
      if (recoveryTarget && !annotationRecovery) {
        annotationRecovery = createAnnotationRecovery(signal);
        recoveryTarget.append(annotationRecovery);
      }

      if (!enabled) return;
      if (pending && performance.now() - pending.at > 15000) pending = null;
      if (pending) {
        const last = turns.at(-1);
        if (last?.user && !pending.known.has(last.id) && snapshot.messages.some(message => message.id === last.id)) {
          const {anchor, confirmed, prompt} = pending;
          const turn = last.user.element.closest(adapter.selectors.turn) || last.user.element;
          const quoted = turn.querySelectorAll('blockquote,[data-testid*="quote"],[data-message-quote]');
          if ((!prompt || last.user.text.includes(prompt)) && (confirmed ||
              Array.from(quoted).some(element => matchesPreview(element, anchor.preview)))) links.set(last.id, anchor);
          pending = recent = attached = null;
        }
      }
      if (!links.size) return;
      const mounted = new Set();
      for (const turn of turns) {
        const anchor = links.get(turn.id), answer = turn.assistant?.element;
        if (!anchor || !answer || !snapshot.main?.contains(answer) || turn.assistant.streaming) continue;
        mounted.add(turn.id);
        let button = buttons.get(turn.id);
        if (!button) {
          button = document.createElement('button');
          button.type = 'button';
          const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
          svg.setAttribute('viewBox', '0 0 24 24');
          svg.setAttribute('aria-hidden', 'true');
          const path = document.createElementNS(svg.namespaceURI, 'path');
          path.setAttribute('d', 'M8 4 4 8l4 4M5 8h10a4 4 0 0 1 4 4v1M5 16h9M5 20h6');
          svg.append(path);
          button.append(svg);
          button.className = 'dual-nav-quote-return';
          const excerpt = anchor.preview.replace(/^(.{96}).+$/u, '$1…');
          const chinese = /^zh\b/i.test(document.documentElement.lang || navigator.language);
          const label = chinese ? '回到原文' : 'Back to passage';
          button.dataset.sourceLabel = chinese ? '引用原文' : 'Quoted passage';
          button.title = label;
          button.setAttribute('aria-label', label);
          button.setAttribute('aria-description', excerpt);
          button.addEventListener('click', event => onJump(anchor, event.detail === 0), {signal});
          buttons.set(turn.id, button);
        }
        if (button.dataset.style !== linkStyle) {
          button.dataset.style = linkStyle;
          button.dataset.caption = button.getAttribute(linkStyle === 'excerpt' ? 'aria-description' : 'aria-label');
        }
        // CSS keeps the control's caption out of the answer text and quote offsets.
        const row = linkStyle === 'link' ? replyActionRow(answer) : null;
        const parent = row || answer;
        if (button.parentNode !== parent) parent.append(button);
      }
      for (const [id, button] of buttons) {
        if (!mounted.has(id)) { button.remove(); buttons.delete(id); }
      }
    }

    function clearHighlight() {
      clearTimeout(highlightTimer);
      root.CSS?.highlights?.delete(highlightName);
    }
    function highlight(range) {
      if (!showHighlight || !enabled || !root.CSS?.highlights) return;
      CSS.highlights.set(highlightName, new Highlight(range));
      highlightTimer = setTimeout(() => CSS.highlights.delete(highlightName), 2200);
    }
    function hideLinks() {
      pending = recent = attached = null;
      for (const button of buttons.values()) button.remove();
      buttons.clear();
      clearHighlight();
    }
    function configure(settings) {
      if (enabled && !settings.quoteReturnEnabled) hideLinks();
      if (showHighlight && !settings.quoteHighlight) clearHighlight();
      enabled = settings.quoteReturnEnabled;
      showHighlight = settings.quoteHighlight;
      linkStyle = settings.quoteReturnStyle;
    }
    function reset() {
      hideLinks();
      links.clear();
      annotationRecovery?.remove();
      annotationRecovery = null;
    }
    signal.addEventListener('abort', reset, {once:true});
    return {configure, noteSend, update, reset, highlight, clearHighlight};
  }
  root.DualNav.createQuoteReturns = createQuoteReturns;
  root.DualNav.resolveQuoteRange = resolveRange;
})(globalThis);

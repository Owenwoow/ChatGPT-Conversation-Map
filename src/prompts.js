(() => {
  'use strict';
  const nav = globalThis.DualNav;
  const prefix = 'dualNavPrompt:';

  // Keep every prompt in its own key so changes in two chats never replace
  // the entire library. Ignore unrelated or malformed local data.
  function entries(items, query = '') {
    const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
    const results = [];
    for (const [key, value] of Object.entries(items)) {
      if (!key.startsWith(prefix) || typeof value?.body !== 'string' || !value.body.trim()) continue;
      const body = value.body;
      const title = typeof value.title === 'string' ? value.title.trim() : '';
      const text = `${title}\n${body}`.toLowerCase();
      if (!terms.every(term => text.includes(term))) continue;
      const label = title || body.trim().split('\n', 1)[0];
      const snippet = body.trim().replace(/\s+/g, ' ');
      const lower = snippet.toLowerCase();
      const hit = terms.map(term => lower.indexOf(term)).find(index => index >= 0);
      const start = hit > 30 ? hit - 12 : 0;
      results.push({key, value, label, snippet: (start ? '…' : '') + snippet.slice(start, start + 180)});
    }
    return results.sort((a, b) => Number(!!b.value.pinned) - Number(!!a.value.pinned) ||
      (b.value.updatedAt || 0) - (a.value.updatedAt || 0) || a.label.localeCompare(b.label));
  }

  async function write(storage, original, changes) {
    const key = original?.key || prefix + crypto.randomUUID();
    if (original) {
      const latest = (await storage.get(key))[key];
      if (!latest || ['title', 'body', 'pinned', 'updatedAt'].some(field => latest[field] !== original.value[field])) {
        return false;
      }
    }
    if (changes === null) {
      await storage.remove(key);
    } else {
      const {title, body, pinned} = changes;
      if (!body.trim()) throw new Error('Empty prompt');
      await storage.set({[key]: {title: title.trim(), body, pinned: !!pinned, updatedAt: Date.now()}});
    }
    return key;
  }

  function available(editor) {
    return editor?.isConnected && !editor.matches(':disabled, [readonly], [aria-disabled="true"], [aria-readonly="true"]') &&
      (editor.matches('textarea') || editor.isContentEditable);
  }

  function draftText(editor) {
    if (editor.matches('textarea')) return editor.value;
    // ProseMirror paragraphs and Chromium's divs each represent one line.
    // innerText would collapse indentation and double-count empty paragraphs.
    function read(node) {
      if (node.nodeType === Node.TEXT_NODE) return node.data;
      if (node.nodeName === 'BR') return node.nextSibling ? '\n' : '';
      const separator = node.previousSibling && node.matches?.('p,div') ? '\n' : '';
      return separator + Array.from(node.childNodes, read).join('');
    }
    return Array.from(editor.childNodes, read).join('');
  }

  // Save only the current insertion point, before the search box takes focus.
  // When opened from elsewhere, append instead of using a stale selection.
  function capture(editor) {
    if (!available(editor) || document.activeElement !== editor) return null;
    if (editor.matches('textarea')) return {editor, start: editor.selectionStart, end: editor.selectionEnd};
    const selection = document.getSelection();
    if (!selection?.rangeCount || !editor.contains(selection.anchorNode) || !editor.contains(selection.focusNode)) return null;
    return {editor, range: selection.getRangeAt(0).cloneRange()};
  }

  function restore(editor, saved) {
    if (!available(editor)) return false;
    editor.focus({preventScroll: true});
    if (document.activeElement !== editor) return false;
    if (editor.matches('textarea')) {
      if (saved?.editor === editor) editor.setSelectionRange(saved.start, saved.end);
      else editor.setSelectionRange(editor.value.length, editor.value.length);
    } else {
      const selection = document.getSelection();
      let range = saved?.editor === editor && saved.range;
      if (!range || !editor.contains(range.commonAncestorContainer)) {
        range = document.createRange();
        const last = editor.lastElementChild;
        const target = last?.matches('p,div') && editor.lastChild === last ? last : editor;
        range.selectNodeContents(target);
        if (target.lastChild?.nodeName === 'BR') range.setEndBefore(target.lastChild);
        range.collapse(false);
      }
      selection.removeAllRanges();
      selection.addRange(range);
    }
    return true;
  }

  function insert(editor, saved, body) {
    if (!restore(editor, saved)) return false;
    const textarea = editor.matches('textarea');
    const before = textarea ? editor.value : editor.textContent;
    // Chromium's editing command preserves undo and emits a native input event.
    // Never set a rich editor's HTML, simulate Enter, or touch the clipboard.
    // Rich editors with collapsing whitespace turn indentation into NBSP.
    const wrap = !textarea && ['normal','nowrap','pre-line'].includes(getComputedStyle(editor).whiteSpace);
    const previous = wrap && editor.style.whiteSpace;
    const priority = wrap && editor.style.getPropertyPriority('white-space');
    let inserted;
    try {
      if (wrap) editor.style.whiteSpace = 'pre-wrap';
      inserted = document.execCommand?.('insertText', false, body);
    } finally {
      if (wrap) editor.style.setProperty('white-space', previous, priority);
    }
    if (inserted || (textarea ? editor.value : editor.textContent) !== before) return true;
    if (!textarea) return false;
    editor.setRangeText(body, editor.selectionStart, editor.selectionEnd, 'end');
    editor.dispatchEvent(new InputEvent('input', {bubbles: true, inputType: 'insertText', data: body}));
    return true;
  }

  nav.prompts = {prefix, entries, write, draftText, capture, restore, insert};
})();

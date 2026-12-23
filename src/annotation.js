(function () {
  'use strict';

  const marker = ':codex-annotation';
  const directive = /:codex-annotation\{(?:\s*(?:index|id)="[^"\r\n]+")+\s*\}/g;
  const compact = text => text.replace(/[\s*_~#]/g, '');

  // Only the page world can see React props. Inspect the mounted reply's
  // ancestors, never the conversation store or unrelated message branches.
  function originalText(body, id) {
    const key = Object.keys(body).find(name => name.startsWith('__reactFiber$'));
    if (!key) return null;
    for (let fiber = body[key]; fiber; fiber = fiber.return) {
      const props = fiber.memoizedProps;
      const message = props?.message?.message ?? props?.message ?? props?.node?.message;
      if (message?.id !== id || message.author?.role !== 'assistant' ||
          message.status !== 'finished_successfully' || message.content?.content_type !== 'text') continue;
      const parts = message.content.parts;
      if (Array.isArray(parts) && parts.every(part => typeof part === 'string')) {
        const text = parts.join('');
        if (text.includes(marker + '{')) return text;
      }
    }
    return null;
  }

  document.addEventListener('dual-nav-recover-annotation', event => {
    const body = event.target;
    if (!(body instanceof HTMLElement)) return;
    const owner = body.closest('[data-message-author-role="assistant"],[data-chatgpt-search-unit-key$=":assistant"]');
    const id = owner?.dataset.messageId || owner?.dataset.chatgptSearchMessageIds?.trim().split(/\s+/)[0];
    if (!id || !body.textContent.trimEnd().endsWith(marker)) return;
    const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT, node =>
      node.data.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP);
    const tail = walker.lastChild();
    if (!tail?.data.trimEnd().endsWith(marker) ||
        tail.parentElement.closest('pre,code,kbd,samp,a,blockquote,button,[contenteditable="true"]')) return;

    const raw = originalText(body, id);
    if (!raw) return;
    const first = raw.indexOf(marker);
    const prefix = body.textContent.trimEnd().slice(0, -marker.length);
    if (compact(raw.slice(0, first)) !== compact(prefix)) return;
    const rest = raw.slice(first);
    const suffix = rest.replace(directive, '');
    if (suffix.includes(marker) || (!suffix.trim() && !prefix.trim())) return;

    // Preserve the native formatted prefix. Never interpret recovered text as HTML.
    tail.data = tail.data.trimEnd().slice(0, -marker.length) + suffix;
  });
})();

(() => {
  'use strict';
  const setting = 'data-dual-nav-clean-links';
  const edited = 'data-dual-nav-cleaned-link';
  const messageSelector = '[data-message-author-role], [data-chatgpt-search-unit-key]';
  const assistantSelector = '[data-message-author-role="assistant"], [data-chatgpt-search-unit-key$=":assistant"]';
  const sourceKey = 'utm_source';
  const sourceValue = 'chatgpt.com';
  const changes = new WeakMap();

  function enabled() {
    return document.documentElement?.hasAttribute(setting);
  }

  function externalURL(link) {
    try {
      const url = new URL(link.href);
      if ((url.protocol === 'https:' || url.protocol === 'http:') && url.hostname !== location.hostname) return url;
    } catch {}
    return null;
  }

  function removeSource(url) {
    if (!url.searchParams.has(sourceKey, sourceValue)) return null;
    // Preserve the original encoding of unrelated query parameters.
    const parts = url.search.slice(1).split('&');
    const kept = parts.filter(part => !new URLSearchParams(`?${part}`).has(sourceKey, sourceValue));
    url.search = kept.join('&');
    return url.href;
  }

  function writeAttribute(link, name, value) {
    if (value === null) link.removeAttribute(name);
    else link.setAttribute(name, value);
  }

  function setAttribute(link, name, value) {
    const original = link.getAttribute(name);
    if (original === value) return;
    if (!changes.has(link)) changes.set(link, new Map());
    changes.get(link).set(name, {original, value});
    writeAttribute(link, name, value);
    link.setAttribute(edited, '');
  }

  function restoreLink(link) {
    for (const [name, {original, value}] of changes.get(link) || []) {
      if (link.getAttribute(name) === value) writeAttribute(link, name, original);
    }
    changes.delete(link);
    link.removeAttribute(edited);
  }

  function prepareLink(link) {
    if (!(link instanceof HTMLAnchorElement)) return false;
    const role = link.getAttribute('role');
    const assistant = link.closest(messageSelector)?.matches(assistantSelector);
    const url = assistant && (!role || role === 'link') && link.hasAttribute('href') ? externalURL(link) : null;
    if (!url) {
      if (changes.has(link)) restoreLink(link);
      return false;
    }

    const clean = removeSource(url);
    if (clean) setAttribute(link, 'href', clean);
    if (!link.rel.toLowerCase().split(/\s+/).includes('noreferrer')) {
      setAttribute(link, 'rel', `${link.rel} noreferrer`.trim());
    }
    setAttribute(link, 'ping', null);
    if ((clean || link.matches('[data-d-component="link"]')) && !link.hasAttribute('title')) {
      const language = document.documentElement.lang || navigator.language;
      const label = /^zh\b/i.test(language) ? '打开时清理来源标记' : 'Remove attribution on open';
      setAttribute(link, 'title', `${label} ${sourceKey}=${sourceValue}`);
    }
    return true;
  }

  function prepareTree(node) {
    if (node?.nodeType !== Node.ELEMENT_NODE) return;
    if (node.matches('a')) prepareLink(node);
    for (const link of node.querySelectorAll(`a[href], a[${edited}]`)) prepareLink(link);
  }

  function syncSetting() {
    if (enabled()) prepareTree(document.documentElement);
    else document.querySelectorAll(`a[${edited}]`).forEach(restoreLink);
  }

  const observer = new MutationObserver(records => {
    if (records.some(record => record.attributeName === setting)) {
      syncSetting();
      return;
    }
    if (!enabled()) return;
    for (const record of records) {
      if (record.type === 'attributes') prepareTree(record.target);
      else for (const node of record.addedNodes) prepareTree(node);
    }
  });
  observer.observe(document, {
    childList: true, subtree: true, attributes: true,
    attributeFilter: [setting, 'href', 'role', 'data-message-author-role', 'data-chatgpt-search-unit-key']
  });
  syncSetting();

  function openCleanLink(event) {
    if (!enabled() || (event.type === 'auxclick' && event.button !== 1)) return;
    const link = event.target?.closest?.('a[href]');
    if (!prepareLink(link)) return;
    // Keep the browser's native anchor action. Page click handlers may open a
    // different, tracked URL even after the rendered href has been cleaned.
    event.stopImmediatePropagation();
  }

  window.addEventListener('click', openCleanLink, true);
  window.addEventListener('auxclick', openCleanLink, true);
})();

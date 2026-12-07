(() => {
  'use strict';
  const {defaults, readSetting} = globalThis.DualNav.preferences;
  const settingsKey = 'cleanOutboundLinks';
  const statusAttribute = 'data-dual-nav-outbound-links';
  const edited = 'data-dual-nav-cleaned-link';
  const messageSelector = '[data-message-author-role], [data-chatgpt-search-unit-key]';
  const assistantSelector = '[data-message-author-role="assistant"], [data-chatgpt-search-unit-key$=":assistant"]';
  const sourceKey = 'utm_source';
  const sourceValue = 'chatgpt.com';
  const changes = new WeakMap();
  const lifecycle = new AbortController();
  const storage = chrome.storage;
  let status = 'loading', settingsRevision = 0;

  function contextAlive() {
    if (lifecycle.signal.aborted) return false;
    try { if (chrome.runtime?.id) return true; } catch {}
    lifecycle.abort();
    observer.disconnect();
    try { storage.onChanged.removeListener(onSettingsChanged); } catch {}
    restoreLinks();
    document.documentElement?.removeAttribute(statusAttribute);
    return false;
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
    let attributes = changes.get(link);
    if (!attributes) changes.set(link, attributes = new Map());
    attributes.set(name, {original, value});
    writeAttribute(link, name, value);
    link.setAttribute(edited, '');
  }

  function restoreLink(link) {
    const attributes = changes.get(link);
    if (!attributes) return;
    for (const [name, {original, value}] of attributes) {
      if (link.getAttribute(name) === value) writeAttribute(link, name, original);
    }
    changes.delete(link);
    link.removeAttribute(edited);
  }

  function restoreLinks() {
    document.querySelectorAll(`a[${edited}]`).forEach(restoreLink);
  }

  function prepareLink(link) {
    if (!(link instanceof HTMLAnchorElement)) return false;
    const message = link.closest(messageSelector);
    const role = link.getAttribute('role');
    const href = link.getAttribute('href');
    const url = message && (!role || role === 'link') && href ? externalURL(link) : null;
    const clean = url && removeSource(url);
    const cleanedHref = changes.get(link)?.get('href')?.value;
    // Treat a previously tagged URL pasted into the chat the same as the original.
    if (!url || (!message.matches(assistantSelector) && !clean && href !== cleanedHref)) {
      restoreLink(link);
      return false;
    }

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

  const observer = new MutationObserver(records => {
    if (!contextAlive()) return;
    for (const record of records) {
      if (record.type === 'attributes') prepareTree(record.target);
      else for (const node of record.addedNodes) prepareTree(node);
    }
  });

  function publishStatus() {
    document.documentElement?.setAttribute(statusAttribute, status);
  }

  function applySetting(value) {
    status = readSetting(settingsKey, value) ? 'active' : 'disabled';
    publishStatus();
    if (status === 'active') {
      observer.observe(document, {
        childList: true, subtree: true, attributes: true,
        attributeFilter: ['href', 'role', 'data-message-author-role', 'data-chatgpt-search-unit-key']
      });
      prepareTree(document.documentElement);
    } else {
      observer.disconnect();
      restoreLinks();
    }
  }

  function onSettingsChanged(updated, area) {
    if (area !== 'local' || !updated[settingsKey] || !contextAlive()) return;
    settingsRevision++;
    applySetting(updated[settingsKey].newValue);
  }

  function openCleanLink(event) {
    if (status !== 'active' || !contextAlive() || (event.type === 'auxclick' && event.button !== 1)) return;
    const link = event.target?.closest?.('a[href]');
    if (!prepareLink(link)) return;
    // Keep the browser's native anchor action. Page handlers can open a
    // different, tracked URL even after the rendered href has been cleaned.
    event.stopImmediatePropagation();
  }

  publishStatus();
  if (!document.documentElement) {
    document.addEventListener('DOMContentLoaded', publishStatus, {once: true, signal: lifecycle.signal});
  }
  const options = {capture: true, signal: lifecycle.signal};
  window.addEventListener('click', openCleanLink, options);
  window.addEventListener('auxclick', openCleanLink, options);

  // Start independently of the map UI, including pages with an existing map host.
  storage.onChanged.addListener(onSettingsChanged);
  const revision = settingsRevision;
  storage.local.get({[settingsKey]: defaults[settingsKey]}).then(settings => {
    if (contextAlive() && revision === settingsRevision) applySetting(settings[settingsKey]);
  }).catch(() => {
    if (!contextAlive() || revision !== settingsRevision) return;
    status = 'unavailable';
    publishStatus();
  });
})();

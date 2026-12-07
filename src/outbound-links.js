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

  function externalURL(value) {
    if (typeof value !== 'string' && !(value instanceof URL)) return null;
    try {
      const url = new URL(value, document.baseURI);
      if ((url.protocol === 'https:' || url.protocol === 'http:') && url.hostname !== location.hostname) return url;
    } catch {}
    return null;
  }

  function removeSource(url) {
    if (!url?.searchParams.has(sourceKey, sourceValue)) return null;
    // Preserve the original encoding of unrelated query parameters.
    const parts = url.search.slice(1).split('&');
    const kept = parts.filter(part => !new URLSearchParams(`?${part}`).has(sourceKey, sourceValue));
    url.search = kept.join('&');
    return url.href;
  }

  function setAttribute(link, name, value) {
    const original = link.getAttribute(name);
    if (original === value) return;
    let attributes = changes.get(link);
    if (!attributes) changes.set(link, attributes = new Map());
    attributes.set(name, {original, value});
    if (value === null) link.removeAttribute(name);
    else link.setAttribute(name, value);
    link.setAttribute(edited, '');
  }

  function prepareLink(event) {
    if (!enabled()) return;
    const link = event.target.closest?.('a[href]');
    if (!link?.closest(messageSelector)?.matches(assistantSelector)) return;
    const url = externalURL(link.href);
    if (!url) return;
    const clean = removeSource(url);
    if (clean) setAttribute(link, 'href', clean);
    if (!link.rel.toLowerCase().split(/\s+/).includes('noreferrer')) {
      setAttribute(link, 'rel', `${link.rel} noreferrer`.trim());
    }
    setAttribute(link, 'ping', null);

    // ChatGPT's rich response links can add the marker in their click handler.
    if ((clean || link.matches('[data-d-component="link"]')) && !link.hasAttribute('title')) {
      const language = document.documentElement.lang || navigator.language;
      const label = /^zh\b/i.test(language) ? '打开时移除来源标记' : 'Attribution removed on open';
      setAttribute(link, 'title', `${label} ${sourceKey}=${sourceValue}`);
    }
  }

  for (const type of ['pointerover', 'focusin', 'pointerdown', 'click', 'auxclick', 'contextmenu']) {
    document.addEventListener(type, prepareLink, true);
  }

  function restoreLink(link) {
    const attributes = changes.get(link);
    if (attributes) {
      for (const [name, {original, value}] of attributes) {
        if (link.getAttribute(name) !== value) continue;
        if (original === null) link.removeAttribute(name);
        else link.setAttribute(name, original);
      }
      changes.delete(link);
    }
    link.removeAttribute(edited);
  }

  const observer = new MutationObserver(() => {
    if (!enabled()) document.querySelectorAll(`a[${edited}]`).forEach(restoreLink);
  });
  if (document.documentElement) {
    observer.observe(document.documentElement, {attributes: true, attributeFilter: [setting]});
  } else {
    document.addEventListener('DOMContentLoaded', () => {
      observer.observe(document.documentElement, {attributes: true, attributeFilter: [setting]});
    }, {once: true});
  }

  // Let ChatGPT finish its own click and confirmation handling. Clean the
  // destination it hands off to the browser, including click-time attribution.
  const open = window.open;
  window.open = function (url, target, features) {
    const clean = enabled() && removeSource(externalURL(url));
    if (!clean) return Reflect.apply(open, this, arguments);
    const privateFeatures = features ? `${features},noreferrer` : 'noreferrer';
    return Reflect.apply(open, this, [clean, target, privateFeatures]);
  };

  const anchorClick = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    const clean = enabled() && removeSource(externalURL(this.href));
    if (!clean) return Reflect.apply(anchorClick, this, arguments);
    setAttribute(this, 'href', clean);
    setAttribute(this, 'referrerpolicy', 'no-referrer');
    setAttribute(this, 'ping', null);
    try {
      return Reflect.apply(anchorClick, this, arguments);
    } finally {
      restoreLink(this);
    }
  };
})();

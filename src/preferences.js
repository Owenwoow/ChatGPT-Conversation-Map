(() => {
  'use strict';
  const defaults = Object.freeze({
    quoteReturnEnabled: true, quoteReturnStyle: 'excerpt', quoteHighlight: true,
    leftEnabled: true, hoverPreview: true, bookmarksEnabled: true,
    rightEnabled: true, outlineWidth: 'auto', autoExpand: true, autoCollapse: false,
    immersiveMode: false, collapseAnalysis: true, newChatTab: true, promptLibraryEnabled: true,
    blockCopyEnabled: true, blockCopyFormat: 'html', cleanOutboundLinks: true,
    developerMode: false
  });
  const choices = {
    quoteReturnStyle: ['link', 'excerpt'],
    outlineWidth: ['auto', 'narrow', 'medium', 'wide'],
    blockCopyFormat: ['html', 'png', 'svg']
  };
  function readSetting(key, value) {
    const valid = choices[key] ? choices[key].includes(value) : typeof value === 'boolean';
    return valid ? value : defaults[key];
  }
  const nav = globalThis.DualNav ||= {};
  nav.preferences = {defaults, readSetting};
})();

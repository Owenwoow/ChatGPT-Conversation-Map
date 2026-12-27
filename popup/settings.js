(() => {
  const {defaults, readSetting} = globalThis.DualNav.preferences;
  const messages = {
    en: {
      quoteReturnEnabledLabel: "Return to quoted text",
      quoteReturnStyleLabel: "Link style",
      quoteHighlightLabel: "Highlight the passage",
      hoverPreviewLabel: "Preview on hover",
      bookmarksEnabledLabel: "Turn bookmarks",
      newChatTabLabel: "Ctrl + click for a new tab",
      quoteReturnEnabledHint: "Add a return link at the end of a follow-up answer.",
      quoteReturnStyleHint: "Long excerpts fit on one line.",
      quoteHighlightHint: "Briefly highlight the selected words when you return.",
      hoverPreviewHint: "Hover over a tick to read the question and answer.",
      bookmarksEnabledHint: "Show saved marks and the bookmark button.",
      newChatTabHint: "Use Ctrl + click on New chat to keep the current chat open.",
      quoteTitle: "Quoted follow-ups",
      mapTitle: "Conversation map",
      outlineTitle: "Response outline",
      styleLink: "Toolbar icon",
      styleExcerpt: "Quote card",
      pageTitle: 'ChatGPT Conversation Map · Settings',
      appName: 'Conversation Map',
      leftLabel: 'Show conversation map',
      leftHint: 'Jump between turns on the left.',
      rightLabel: 'Show response outline',
      rightHint: 'Browse response headings on the right.',
      widthLabel: 'Outline width',
      widthHint: 'Adapts to the available space.',
      widthAuto: 'Auto',
      widthNarrow: 'Narrow · 240 px',
      widthMedium: 'Medium · 320 px',
      widthWide: 'Wide · 400 px',
      expandLabel: 'Auto-expand while generating',
      expandHint: 'Show the outline as new headings appear.',
      collapseLabel: 'Auto-collapse',
      collapseHint: 'Collapse when you leave. Manually opened outlines stay open.',
      focusTitle: 'Focused reading',
      analysisLabel: 'Collapse analysis details',
      analysisHint: 'Click the analysis status to view the code and output.',
      immersiveLabel: 'Immersive mode',
      immersiveHint: 'Hide the ChatGPT sidebar after the second message in a conversation.',
      toolsTitle: 'Chat tools',
      promptLibraryLabel: 'Prompt library',
      promptLibraryHint: 'Use the floating button outside the composer or press Alt + P. Saved prompts stay on this device.',
      diagnosticsTitle: 'Diagnostics',
      developerModeLabel: 'Developer mode',
      developerModeHint: 'Inspect headings and blocks from the bottom right of a chat. Turning this off clears all marks.',
      blockCopyLabel: 'Copy content blocks',
      blockCopyHint: 'Show a copy button on static diagrams and cards.',
      blockCopyFormatLabel: 'Export format',
      blockCopyFormatHint: 'Copy HTML or PNG, or download SVG.',
      blockCopyHtml: 'HTML source',
      blockCopyPng: 'PNG image',
      blockCopySvg: 'SVG file',
      cleanOutboundLinksLabel: 'Clean outbound links',
      cleanOutboundLinksHint: 'Clean ChatGPT attribution from answer links and tagged links pasted into the chat.',
      latestRelease: 'View latest release',
      loading: 'Loading settings…',
      saving: 'Saving…',
      saved: 'Saved · Applied immediately',
      saveError: 'Could not save. Try changing the setting again.',
      loadError: 'Could not load settings. Please reopen the extension.'
    },
    zh: {
      quoteReturnEnabledLabel: "返回原文",
      quoteReturnStyleLabel: "入口样式",
      quoteHighlightLabel: "跳转后高亮原句",
      hoverPreviewLabel: "悬停预览",
      bookmarksEnabledLabel: "轮次书签",
      newChatTabLabel: "Ctrl + 点击新建标签页",
      quoteReturnEnabledHint: "在引用追问的回答末尾显示返回入口。",
      quoteReturnStyleHint: "较长的原文摘录会缩为一行。",
      quoteHighlightHint: "回到原文时，短暂标出当时选中的文字。",
      hoverPreviewHint: "鼠标移到刻度上时显示本轮问答摘录。",
      bookmarksEnabledHint: "显示已标记的刻度和书签按钮。",
      newChatTabHint: "按住 Ctrl 点击「新聊天」时，保留当前对话。",
      quoteTitle: "划词追问",
      mapTitle: "对话小地图",
      outlineTitle: "回答目录",
      styleLink: "工具栏图标",
      styleExcerpt: "原文卡片",
      pageTitle: 'ChatGPT 对话地图 · 设置',
      appName: '对话地图',
      leftLabel: '显示对话小地图',
      leftHint: '在页面左侧定位历史提问',
      rightLabel: '显示回答目录',
      rightHint: '在页面右侧浏览章节结构',
      widthLabel: '目录宽度',
      widthHint: '空间不足时自动收窄',
      widthAuto: '自动',
      widthNarrow: '窄 · 240 像素',
      widthMedium: '中 · 320 像素',
      widthWide: '宽 · 400 像素',
      expandLabel: '生成时自动展开',
      expandHint: '跟随新回答的标题更新',
      collapseLabel: '自动收起',
      collapseHint: '离开自动展开的目录后收起；手动展开则保持',
      focusTitle: '专注阅读',
      analysisLabel: '默认收起分析内容',
      analysisHint: '点击分析状态可查看代码和输出',
      immersiveLabel: '沉浸模式',
      immersiveHint: '从会话中的第二条消息起，发送后自动收起 ChatGPT 侧边栏',
      toolsTitle: '聊天工具',
      promptLibraryLabel: '提示词快捷库',
      promptLibraryHint: '点击输入框外的「提示词」悬浮按钮或按 Alt + P 打开。关闭后仍保留本机保存的内容。',
      diagnosticsTitle: '问题诊断',
      developerModeLabel: '开发者模式',
      developerModeHint: '在对话右下角点「检查元素」，诊断目录和图块。关闭会清空所有标记。',
      blockCopyLabel: '图块复制',
      blockCopyHint: '悬停静态图表或卡片时显示复制按钮',
      blockCopyFormatLabel: '导出格式',
      blockCopyFormatHint: '复制 HTML 或 PNG，或者下载 SVG',
      blockCopyHtml: 'HTML 源码',
      blockCopyPng: 'PNG 图片',
      blockCopySvg: 'SVG 文件',
      cleanOutboundLinksLabel: '清理外链来源',
      cleanOutboundLinksHint: '清理回答外链与贴回对话的 ChatGPT 来源标记',
      latestRelease: '查看最新版',
      loading: '正在读取设置…',
      saving: '正在保存…',
      saved: '已保存，即时生效',
      saveError: '保存失败，请重新调整此项设置',
      loadError: '无法读取设置，请重新打开扩展'
    }
  };

  const browserLanguage = globalThis.chrome?.i18n?.getUILanguage?.() || navigator.language || 'en';
  const locale = /^zh\b/i.test(browserLanguage) ? 'zh' : 'en';
  const text = messages[locale];
  document.documentElement.lang = locale === 'zh' ? 'zh-CN' : 'en';
  document.title = text.pageTitle;
  for (const element of document.querySelectorAll('[data-i18n]')) {
    element.textContent = text[element.dataset.i18n];
  }

  const status = document.getElementById('status');
  const versionLink = document.getElementById('installedVersion');
  versionLink.textContent = `v${chrome.runtime.getManifest().version}`;
  versionLink.title = text.latestRelease;
  versionLink.ariaLabel = `${versionLink.textContent} · ${text.latestRelease}`;
  const controls = Object.keys(defaults).map(key => document.getElementById(key));
  const persisted = {...defaults};
  const latestChanges = new Map();
  let saveQueue = Promise.resolve();
  let pending = 0, failed = false;

  function showStatus(key, state) {
    status.textContent = text[key];
    status.dataset.state = state;
  }

  function save(input) {
    const key = input.id;
    const value = input.type === 'checkbox' ? input.checked : input.value;
    const change = {};
    latestChanges.set(key, change);
    if (!pending) failed = false;
    pending++;
    showStatus('saving', 'saving');
    // Keep controls focusable while serializing writes in the user's change order.
    saveQueue = saveQueue.then(async () => {
      try {
        await chrome.storage.local.set({[key]:value});
        persisted[key] = value;
      } catch {
        failed = true;
        if (latestChanges.get(key) === change) {
          if (input.type === 'checkbox') input.checked = persisted[key];
          else input.value = persisted[key];
        }
      } finally {
        if (latestChanges.get(key) === change) latestChanges.delete(key);
        pending--;
        if (!pending) showStatus(failed ? 'saveError' : 'saved', failed ? 'error' : 'saved');
      }
    });
    return saveQueue;
  }

  async function load() {
    try {
      const settings = await chrome.storage.local.get(defaults);
      for (const input of controls) {
        const key = input.id;
        persisted[key] = readSetting(key, settings[key]);
        if (input.type === 'checkbox') input.checked = persisted[key];
        else input.value = persisted[key];
        input.addEventListener('change', () => save(input));
        input.disabled = false;
      }
      status.textContent = '';
      status.dataset.state = 'ready';
    } catch {
      showStatus('loadError', 'error');
    }
  }

  load();
})();

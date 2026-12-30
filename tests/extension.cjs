const {chromium,expect}=require('@playwright/test');
const fs=require('node:fs/promises');
const path=require('node:path');
(async()=>{
 const dir=path.resolve(__dirname,'..');
 await fs.mkdir(path.join(dir,'artifacts'),{recursive:true});
 const profile=await fs.mkdtemp(path.join(dir,'artifacts/profile-'));
 const channel=process.env.EXTENSION_TEST_BROWSER ?? 'chromium';
 let context;
 try {
  // Worker-opened tabs can start navigating before Playwright attaches its fixture route.
  // Keep those first requests offline too, without changing the user's browser.
  context=await chromium.launchPersistentContext(profile,{headless:true,channel,viewport:{width:1600,height:1000},
    args:[`--disable-extensions-except=${dir}`,`--load-extension=${dir}`,'--host-resolver-rules=MAP chatgpt.com ~NOTFOUND']});
  const page=await context.newPage();
  await context.route('https://chatgpt.com/**',route=>route.fulfill({path:path.join(__dirname,'fixture.html'),contentType:'text/html'}));
  await page.goto('https://chatgpt.com/c/extension-test');
  const root=page.locator('#dual-navigator-host');await expect(root.locator('.tick')).toHaveCount(8);
  console.log('PASS Manifest V3 真实加载及声明式脚本注入');
  const newChatPage=await context.newPage();
  try {await require('./new-chat-scenario.cjs')(newChatPage);} finally {await newChatPage.close();}
  const manager=await context.newPage();
  await manager.goto(channel==='msedge'?'edge://extensions/':'chrome://extensions/');
  const installed=await manager.evaluate(()=>new Promise(resolve=>{
   chrome.developerPrivate.getExtensionsInfo({includeDisabled:false,includeTerminated:false},extensions=>{
    resolve(extensions.filter(extension=>extension.name==='ChatGPT 对话地图'));
   });
  }));
  expect(installed).toHaveLength(1);
  expect(installed[0].state).toBe('ENABLED');
  const {id}=installed[0];
  let popup=await context.newPage();await popup.goto(`chrome-extension://${id}/popup/index.html`);
  const outboundPage=await context.newPage();
  try {
   await require('./outbound-links-scenario.cjs')(context,outboundPage,popup);
  } finally {await outboundPage.close();}
  await require('./quote-return-scenario.cjs')(context,popup);
  const analysisSwitch=popup.locator('#collapseAnalysis');
  await expect(analysisSwitch).toBeChecked();
  for(const label of ['已分析','分析已暂停','分析出错']) {
    await page.evaluate(label=>{
      const activity=document.createElement('div');
      activity.innerHTML='<button type="button" aria-labelledby="analysis-label" aria-expanded="true"></button><span id="analysis-label"><span aria-live="polite"></span></span><pre id="analysis-output">Python</pre>';
      const button=activity.querySelector('button'), output=activity.querySelector('pre');
      button.onclick=()=>{
        output.hidden=button.getAttribute('aria-expanded')==='true';
        button.setAttribute('aria-expanded',String(!output.hidden));
      };
      activity.querySelector('[aria-live]').textContent=label;
      document.querySelector('main').append(activity);
    },label);
    const analysis=page.getByRole('button',{name:label,exact:true}), output=page.locator('#analysis-output');
    await expect(output).toBeHidden();
    // The native page can open an existing disclosure after hydration.
    await analysis.evaluate(button=>button.click());
    await expect(output).toBeHidden();
    await analysisSwitch.uncheck();
    await expect(output).toBeVisible();
    await popup.reload();await expect(analysisSwitch).not.toBeChecked();
    await analysisSwitch.check();
    await expect(output).toBeHidden();
    await analysis.focus();await analysis.press('Enter');
    await expect(output).toBeVisible();
    await page.evaluate(()=>window.dispatchEvent(new Event('resize')));
    await page.waitForTimeout(300);
    await expect(output).toBeVisible();
    await analysis.evaluate(button=>button.parentElement.remove());
  }
  console.log('PASS 分析默认折叠、延迟自动展开、设置开关和手动展开');
  await expect(popup.locator('#leftEnabled')).toBeChecked();
  await popup.locator('#leftEnabled').uncheck();await expect(root.locator('.rail')).toBeHidden();
  await popup.locator('#leftEnabled').check();await expect(root.locator('.rail')).toBeVisible();
  await popup.locator('#rightEnabled').uncheck();await expect(root.locator('.toc')).toBeHidden();
  await popup.reload();await expect(popup.locator('#rightEnabled')).not.toBeChecked();
  await popup.locator('#rightEnabled').check();await expect(root.locator('.toc')).toBeVisible();
  await expect(popup.locator('#outlineWidth')).toBeVisible();
  await page.setViewportSize({width:2200,height:1000});
  await popup.locator('#outlineWidth').selectOption('wide');
  await expect.poll(()=>root.locator('.toc').evaluate(el=>el.getBoundingClientRect().width)).toBe(400);
  await popup.reload();await expect(popup.locator('#outlineWidth')).toHaveValue('wide');
  await popup.locator('#outlineWidth').selectOption('narrow');
  await expect.poll(()=>root.locator('.toc').evaluate(el=>el.getBoundingClientRect().width)).toBe(240);
  await popup.locator('#outlineWidth').selectOption('auto');
  await page.setViewportSize({width:1600,height:1000});
  console.log('PASS 扩展弹窗、设置保存、跨页面即时生效');
  await root.locator('.tick').nth(2).hover();
  const bookmark=root.locator('.bookmark-toggle');await expect(bookmark).toBeEnabled();await bookmark.click();
  await expect(bookmark).toHaveAttribute('aria-pressed','true');await expect(root.locator('.tick').nth(2)).toHaveClass(/marked/);
  await expect.poll(()=>root.locator('.tick').nth(2).evaluate(el=>getComputedStyle(el,'::after').width)).toBe('21px');
  const markedColor=await root.locator('.tick').nth(2).evaluate(el=>getComputedStyle(el,'::after').backgroundColor);
  const currentColor=await root.locator('.tick.active').evaluate(el=>getComputedStyle(el,'::after').backgroundColor);
  expect(markedColor).not.toBe(currentColor);
  await root.locator('.tick').nth(2).click();await expect(root.locator('.tick').nth(2)).toHaveAttribute('aria-current','step');
  await expect.poll(()=>root.locator('.tick').nth(2).evaluate(el=>getComputedStyle(el,'::after').backgroundColor)).toBe(currentColor);
  expect(await root.locator('.tick').nth(2).evaluate(el=>getComputedStyle(el,'::before').backgroundColor)).toBe(markedColor);
  const stored=await popup.evaluate(()=>chrome.storage.local.get(null));
  const keys=Object.keys(stored).filter(key=>key.startsWith('dualNavBookmark:'));
  expect(keys).toHaveLength(1);expect(stored[keys[0]]).toBe(true);
  await popup.locator('#bookmarksEnabled').uncheck();
  await expect(bookmark).toBeHidden();
  await expect(root.locator('.tick.marked')).toHaveCount(0);
  await popup.locator('#hoverPreview').uncheck();
  const nextTick=root.locator('.tick').nth(3);
  await nextTick.hover();
  await expect(root.locator('.preview')).toBeHidden();
  await nextTick.click();
  await expect(nextTick).toHaveAttribute('aria-current','step');
  await expect(root.locator('.preview')).toBeHidden();
  await page.keyboard.press('Tab');
  await expect(root.locator('.preview')).toBeVisible();
  await popup.locator('#bookmarksEnabled').check();
  await expect(root.locator('.tick').nth(2)).toHaveClass(/marked/);
  await expect(bookmark).toBeEnabled();
  await popup.locator('#hoverPreview').check();
  await page.reload();await expect(root.locator('.tick').nth(2)).toHaveClass(/marked/);
  const other=await context.newPage();await other.goto('https://chatgpt.com/c/other-extension-test');
  const otherRoot=other.locator('#dual-navigator-host');await expect(otherRoot.locator('.tick')).toHaveCount(8);
  await expect(otherRoot.locator('.tick.marked')).toHaveCount(0);
  await other.goto('https://chatgpt.com/c/extension-test');await expect(otherRoot.locator('.tick').nth(2)).toHaveClass(/marked/);
  await otherRoot.locator('.tick').nth(2).hover();await otherRoot.locator('.bookmark-toggle').click();
  await expect(root.locator('.tick').nth(2)).not.toHaveClass(/marked/);
  await other.close();
  await root.locator('.tick').nth(2).focus();await page.keyboard.press('Tab');await expect(bookmark).toBeFocused();
  await page.keyboard.press('Space');await expect(root.locator('.tick').nth(2)).toHaveClass(/marked/);await expect(bookmark).toBeEnabled();
  await expect(bookmark).toBeFocused();
  await page.keyboard.press('Space');await expect(root.locator('.tick').nth(2)).not.toHaveClass(/marked/);
  console.log('PASS 轮次标记、刷新持久化、会话隔离及跨页面同步');
  await popup.locator('#autoCollapse').check();
  await page.locator('#dual-navigator-host').locator('.toc').hover();await page.mouse.move(900,500);
  await expect(root.locator('.toc')).toBeHidden();
  await page.evaluate(()=>{const button=document.createElement('button');button.dataset.testid='stop-button';document.querySelector('main').append(button);});
  await expect(root.locator('.toc')).toBeVisible();
  await root.locator('.heading').last().focus();await page.keyboard.press('Tab');
  await expect(root.locator('.toc')).toBeHidden();
  await root.locator('.open').click();await expect(root.locator('.toc')).toBeVisible();
  await root.locator('.collapse').click();await root.locator('.open').click();await root.locator('.toc').hover();await page.mouse.move(900,500);await page.waitForTimeout(900);await expect(root.locator('.toc')).toBeVisible();
  console.log('PASS 自动收起、Tab离开自动收起、生成时自动展开、手动展开保持到手动关闭');
  await expect(root.locator('.star-toggle,.stars-filter,.toc-title,.pin')).toHaveCount(0);
  await expect(root.locator('.collapse')).toHaveText('−');
  await root.locator('.collapse').click();
  await page.setViewportSize({width:600,height:800});
  await expect(root.locator('.open')).toBeVisible();await root.locator('.open').click();
  await expect(root.locator('.toc')).toBeVisible();await expect(root.locator('.toc')).toHaveClass(/overlay/);
  await root.locator('.heading').first().click();await expect(root.locator('.toc')).toBeVisible();
  await root.locator('.collapse').click();await expect(root.locator('.toc')).toBeHidden();
  console.log('PASS 原版左侧功能、精简目录与收起图标；窄屏可手动展开跳转关闭');
  await popup.locator('#autoCollapse').uncheck();
  await require('./draft-scenario.cjs')(page);
  console.log('PASS 真实MV3隔离环境下临时会话转正式会话，首次目录动态更新且保持历史隔离');
  await require('./immersive-scenario.cjs')(page,popup);
  popup=await require('./block-export.cjs')(page,popup);
  await require('./context-reload-scenario.cjs')(page,popup);
 } finally {await context?.close();await fs.rm(profile,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});

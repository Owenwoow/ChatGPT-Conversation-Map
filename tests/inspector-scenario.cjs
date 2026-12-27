const {expect} = require('@playwright/test');
const path = require('node:path');
const fs = require('node:fs/promises');
const manifest = require('../manifest.json');

module.exports = async function inspectorScenario(browser, previewDir) {
  const page = await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
  const errors = [];
  page.on('pageerror',error=>errors.push(error.message));
  try {
    await page.route('**/*',route=>route.fulfill({path:path.join(__dirname,'fixture.html'),contentType:'text/html'}));
    await page.goto('https://chatgpt.com/c/private-conversation-id');
    await page.evaluate(()=>{
      // Only the test fixture opens the inspector's closed root to Playwright.
      const attach = Element.prototype.attachShadow;
      Element.prototype.attachShadow = function(options) {
        return attach.call(this,this.id==='dual-nav-inspector' ? {mode:'open'} : options);
      };
      Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.copied=text;}}});
      const listeners = new Set();
      window.chrome ||= {};
      chrome.storage = {local:{get:async values=>({...values})},onChanged:{addListener:fn=>listeners.add(fn)}};
      window.devMode = value=>listeners.forEach(fn=>fn({developerMode:{newValue:value}},'local'));
      const body = document.querySelector('.markdown');
      body.innerHTML = `<div data-dil-response>
        <h1>计算机网络 · 学习笔记</h1>
        <p>从一次网页访问开始，理解数据在网络中的传输过程。</p>
        <section data-d-component="section"><h2 id="missed">一、连接是怎么建立的？</h2></section>
        <p>建立连接后，双方就可以开始传输数据。</p>
        <div data-d-component="grid" style="display:grid;grid-template-columns:1fr 1fr;gap:16px">
          <div data-d-component="box" data-d-has-border style="padding:18px;border:1px solid #8886;border-radius:14px">
            <strong>客户端</strong><p>发起连接请求</p><a id="link" href="/c/secret-link">查看详情</a>
          </div>
          <div data-d-component="box" data-d-has-border style="padding:18px;border:1px solid #8886;border-radius:14px">
            <strong>服务端</strong><p>确认请求并作出响应</p>
          </div>
        </div>
        <h2>二、数据传输</h2>
        <p>发送方把数据拆成多个报文段，接收方按序重组并确认。</p>
        <div id="private" hidden data-d-component="box" data-d-has-border data-test="private-key">私密正文
          <textarea>私密草稿</textarea><button>私密按钮</button>
        </div></div>`;
      document.querySelector('[data-message-id="a0"]').dataset.messageId = 'private-message-id';
      document.querySelector('#link').onclick = ()=>{window.opened=true;return false;};
    });
    const scripts = manifest.content_scripts.find(s=>s.js.includes('src/content.js')).js;
    for (const file of ['src/preferences.js',...scripts]) await page.addScriptTag({path:path.join(__dirname,'..',file)});
    const host = page.locator('#dual-nav-inspector');
    const ui = id => host.locator('#'+id);
    await expect(host).toHaveCount(0);
    await page.evaluate(()=>devMode(true));
    await ui('launch').click();
    await page.locator('#missed').hover();
    await expect(ui('bounds').locator('[data-tone=bad]')).not.toHaveCount(0);
    await expect(ui('focus')).toBeVisible();
    if (previewDir) await page.screenshot({path:path.join(previewDir,'choose.png')});
    await page.locator('#missed').click();
    await expect(ui('heading')).toContainText('封面标题');
    await ui('issue').selectOption('missing');
    await ui('note').fill('希望这个章节标题出现在目录中。');
    if (previewDir) await page.screenshot({path:path.join(previewDir,'diagnose.png')});
    await ui('more').click();
    await page.locator('#link').click();
    expect(await page.evaluate(()=>window.opened)).toBeUndefined();
    await expect(ui('block')).toContainText('grid');
    await ui('matched').click();
    await expect(ui('tag')).toContainText('grid');
    await ui('original').click();
    await ui('parent').click();
    await expect(ui('tag')).toContainText('box');
    await expect(ui('range')).toBeVisible();
    await ui('issue').selectOption('large');
    await page.evaluate(()=>document.documentElement.classList.add('dark'));
    await expect(host).toHaveAttribute('data-dark','');
    if (previewDir) await page.screenshot({path:path.join(previewDir,'block.png')});
    await ui('marks').getByText('01').click();
    await expect(ui('note')).toHaveValue('希望这个章节标题出现在目录中。');
    await ui('more').click();
    await page.keyboard.press('Escape');
    await expect(ui('marks').locator('button')).toHaveCount(2);
    await ui('more').click();
    await page.evaluate(()=>document.querySelector('#private').hidden=false);
    await page.locator('#private').click({position:{x:8,y:10}});
    await expect(ui('block')).toContainText('交互控件');
    await page.evaluate(()=>document.querySelector('#private').remove());
    await ui('export').click();
    await ui('save').click();
    const report = await page.evaluate(()=>window.copied);
    expect(report).toContain('richResponseDirectChild');
    expect(report).not.toMatch(/私密|private-|secret-link|连接是怎么建立的/);
    await ui('json').click();
    const preview = await ui('preview').textContent();
    const download = page.waitForEvent('download');
    await ui('save').click();
    const file = await download;
    expect(await fs.readFile(await file.path(),'utf8')).toBe(preview);
    expect(preview).not.toMatch(/私密|private-|secret-link|连接是怎么建立的/);
    const {marks} = JSON.parse(preview);
    expect(marks).toHaveLength(3);
    expect(marks[0].expected.issue).toBe('missing');
    expect(marks[0].heading.indexed).toBe(false);
    expect(marks[0].outline.total).toBe(2);
    expect(marks[1].block.exportable).toBe(true);
    expect(marks[1].block.node).not.toBe(marks[1].target);
    expect(marks[2].block.exportable).toBe(false);
    await ui('back').click();
    await ui('remove').click();
    await expect(ui('marks').locator('button')).toHaveCount(2);
    await ui('more').click();
    await page.evaluate(()=>{
      const node = document.createElement('div');
      node.setAttribute('role','heading');
      node.setAttribute('data-d-component','new-section');
      node.textContent = '未知组件';
      document.querySelector('[data-dil-response]').prepend(node);
    });
    await page.getByText('未知组件').click();
    await expect(ui('tag')).toContainText('new-section');
    await expect(ui('heading')).toContainText('不是 H1');
    await ui('issue').selectOption('level');
    await ui('level').selectOption('3');
    await ui('export').click();
    await ui('json').click();
    const third = JSON.parse(await ui('preview').textContent()).marks[2];
    expect(third.expected.level).toBe(3);
    expect(third.structure.nodes[0].attrs.role).toBe('heading');
    expect(JSON.stringify(third)).not.toContain('未知组件');
    await ui('hide').click();
    await page.evaluate(()=>history.pushState({},'','/c/elsewhere'));
    await expect(ui('launch')).toHaveText('检查元素');
    await ui('launch').click();
    await page.evaluate(()=>devMode(false));
    await expect(host).toHaveCount(0);
    await page.locator('#link').click();
    expect(await page.evaluate(()=>window.opened)).toBe(true);
    expect(errors).toEqual([]);
    console.log('PASS 开发者模式选择、识别轨迹、多处标记、脱敏导出、会话隔离与退出');
  } finally {await page.close();}
};

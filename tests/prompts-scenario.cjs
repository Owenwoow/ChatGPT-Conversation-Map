const {expect} = require('@playwright/test');
const path = require('node:path');
const manifest = require('../manifest.json');

module.exports = async function promptsScenario(browser) {
  const page = await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(5000);
  try {
    await page.route('**/*', route => route.fulfill({path:path.join(__dirname,'fixture.html'),contentType:'text/html'}));
    await page.goto('https://chatgpt.com/c/prompts');
    await page.evaluate(() => {
      // Only this mock page exposes the closed library for Playwright.
      const attach = Element.prototype.attachShadow;
      window.restoreShadow = () => { Element.prototype.attachShadow = attach; };
      Element.prototype.attachShadow = function(options) {
        return attach.call(this, this.id === 'dual-nav-prompts' ? {mode:'open'} : options);
      };
      document.querySelector('.composer').innerHTML = `<form class="input" data-chatgpt-composer>
        <textarea id="prompt-textarea">前替换后</textarea></form>`;
      document.querySelector('aside').innerHTML = '<textarea id="prompt-textarea">旁栏</textarea>';
      window.submits = 0;
      document.addEventListener('submit', event => {event.preventDefault(); window.submits++;});
      document.querySelector('form').onkeydown = event => {if (event.key === 'Enter') window.submits++;};
      Object.defineProperty(navigator,'clipboard',{value:{writeText:async text => {window.copied=text;}}});
      const listeners = new Set();
      const data = window.data = {};
      function change(key, newValue) {
        if (newValue == null) delete data[key]; else data[key] = newValue;
        for (const fn of listeners) fn({[key]:{newValue}},'local');
      }
      window.chrome ||= {};
      chrome.storage = {local:{
        getKeys:async () => Object.keys(data),
        get:async keys => {
          if (typeof keys === 'string') return {[keys]:data[keys]};
          if (Array.isArray(keys)) return Object.fromEntries(keys.map(key => [key,data[key]]));
          return {...keys,...data};
        },
        set:async update => {for (const [key,value] of Object.entries(update)) change(key,value);},
        remove:async key => change(key)
      },onChanged:{addListener:fn => listeners.add(fn)}};
    });
    const start = manifest.content_scripts.find(s=>s.js.includes('src/preferences.js')).js;
    const scripts = manifest.content_scripts.find(s=>s.js.includes('src/content.js'));
    for (const file of start.filter(file=>file!=='src/outbound-links.js')) await page.addScriptTag({path:path.join(__dirname,'..',file)});
    await page.evaluate(() => {
      // To the page, the target inside a shadow root looks like an ordinary div.
      // Reproduce type-to-focus handlers registered before document_idle.
      window.addEventListener('keydown', event => {
        if (event.altKey && event.code === 'KeyP') event.preventDefault();
        if (event.key.length === 1 && !event.altKey && !event.ctrlKey && !event.metaKey &&
            !event.target.matches('input,textarea,[contenteditable]')) {
          document.querySelector('.composer :is(textarea,[contenteditable])')?.focus();
        }
      }, true);
    });
    for (const file of scripts.css) await page.addStyleTag({path:path.join(__dirname,'..',file)});
    for (const file of scripts.js) await page.addScriptTag({path:path.join(__dirname,'..',file)});
    const ui = page.locator('#dual-nav-prompts');
    const el = id => ui.locator('#'+id);
    const editor = page.locator('form #prompt-textarea');
    const rows = ui.locator('.item');
    const button = name => ui.getByRole('button',{name,exact:true});
    const body = '第一行 <b>示例</b>\n\n  第二行 {{变量}}';
    await expect(ui).toHaveCount(1);
    await expect(el('launch')).toHaveCount(0);
    await page.keyboard.press('Alt+b');
    await expect(el('panel')).toBeHidden();
    await editor.focus();
    await editor.evaluate(node => node.setSelectionRange(1,3));
    await page.keyboard.press('Alt+p');
    await page.keyboard.type('abc');
    await expect(editor).toHaveValue('前替换后',{timeout:500});
    await expect(el('search')).toHaveValue('abc');
    await editor.evaluate(node=>node.focus());
    await expect(el('search')).toBeFocused();
    await page.keyboard.press('Escape');
    await page.keyboard.press('Alt+p');
    await expect(el('search')).toBeFocused();
    await el('new').click();
    await expect(el('save')).toBeDisabled();
    await page.keyboard.type('first line');
    await page.keyboard.press('Enter');
    await page.keyboard.insertText('中文正文');
    await expect(el('body')).toHaveValue('first line\n中文正文');
    await el('title').click();
    await editor.evaluate(node=>node.focus());
    await page.keyboard.type('title');
    await expect(el('title')).toHaveValue('title');
    await expect(editor).toHaveValue('前替换后');
    await el('title').fill('CET4 模板');
    await el('body').fill(body);
    await el('body').press('Control+Enter');
    await expect(rows).toHaveCount(1);
    await el('search').fill('cet4  变量');
    await expect(rows).toHaveCount(1);
    await expect(rows.locator('b')).toHaveCount(0);
    await el('search').press('Control+Enter');
    await expect.poll(()=>page.evaluate(()=>window.copied)).toBe(body);
    await expect(editor).toHaveValue('前替换后');
    await el('search').dispatchEvent('keydown',{key:'Enter',isComposing:true,bubbles:true});
    await expect(el('panel')).toBeVisible();
    await el('search').press('Enter');
    await expect(editor).toHaveValue('前'+body+'后');
    await expect(editor).toBeFocused();
    await expect(page.locator('aside textarea')).toHaveValue('旁栏');

    await editor.press('Alt+p');
    await el('draft').click();
    await expect(el('body')).toHaveValue('前'+body+'后');
    await el('body').fill('再举例');
    await el('save').click();
    await expect(rows).toHaveCount(2);
    await rows.last().getByRole('button',{name:'置顶'}).click();
    await expect(rows.first()).toContainText('CET4');
    await el('search').press('ArrowDown');
    await el('search').press('Enter');
    await expect(editor).toHaveValue('前'+body+'再举例后');

    await page.evaluate(()=>{
      document.querySelector('form').innerHTML = '<div contenteditable="true" id="prompt-textarea"><p>前后</p></div>';
      const node = document.querySelector('form #prompt-textarea');
      node.focus();
      getSelection().collapse(node.firstChild.firstChild,1);
    });
    await editor.press('Alt+p');
    await rows.first().locator('.choose').click();
    await expect(editor).toBeFocused();
    expect(await editor.evaluate(node => DualNav.prompts.draftText(node))).toBe('前'+body+'后');
    await expect(editor.locator('b')).toHaveCount(0);
    await page.keyboard.press('Alt+p');
    await el('draft').click();
    await expect(el('body')).toHaveValue('前'+body+'后');
    await el('cancel').click();
    await rows.last().getByRole('button',{name:'编辑'}).click();
    await el('body').fill('请再举一个例子');
    await el('body').press('Escape');
    await expect(el('panel')).toBeHidden();
    await page.keyboard.press('Alt+p');
    await expect(el('body')).toBeFocused();
    await expect(el('body')).toHaveValue('请再举一个例子');
    await el('save').click();
    await expect(rows.last()).toContainText('请再举一个例子');
    await rows.last().getByRole('button',{name:'编辑'}).click();
    await el('delete').click();
    await button('保留').click();
    await el('delete').click();
    await button('确认删除').click();
    await expect(rows).toHaveCount(1);
    await page.evaluate(()=>document.querySelector('form').remove());
    await rows.first().locator('.choose').click();
    await expect(el('feedback')).toContainText('无法插入');
    await button('复制正文').click();
    await expect(el('feedback')).toContainText('已复制');
    await page.mouse.click(10,10);
    await expect(el('panel')).toBeHidden();

    // Compare the native layout with the library off and on, including
    // actual line breaks in a draft and the attachment and voice controls.
    await page.evaluate(()=>chrome.storage.local.set({promptLibraryEnabled:false}));
    await page.evaluate(()=>{
      document.querySelector('.composer').innerHTML = `<div data-codex-composer-root>
        <div data-composer-body class="input">
          <div data-composer-footer-responsive style="display:flex;align-items:center;gap:12px">
            <div style="display:flex;align-items:center"><button type="button" aria-label="添加文件等内容">＋</button></div>
            <div data-composer-input style="flex:1"><div role="textbox" data-composer-markdown contenteditable="true"><p>前后</p></div></div>
            <button aria-label="听写">♪</button>
          </div>
        </div></div>`;
    });
    const toolbar = page.locator('[data-composer-footer-responsive]');
    const modern = toolbar.getByRole('textbox');
    const layout = () => toolbar.evaluate(node=>{
      const range = document.createRange();
      range.selectNodeContents(node.querySelector('[data-composer-markdown] p'));
      const box = rect => [rect.x, rect.y, rect.width, rect.height];
      return {
        controls: [node.parentNode, node, ...node.querySelectorAll('button,[role="textbox"]')].map(el=>box(el.getBoundingClientRect())),
        lines: Array.from(range.getClientRects(), box)
      };
    });
    const single = await layout();
    await modern.evaluate(node=>{node.firstChild.textContent='用于检查输入框换行的位置。'.repeat(10);});
    const multi = await layout();
    expect(multi.lines.length).toBeGreaterThan(1);
    await page.evaluate(()=>chrome.storage.local.set({promptLibraryEnabled:true}));
    await expect(ui).toHaveCount(1);
    await expect(el('panel')).toBeHidden();
    expect(await layout()).toEqual(multi);
    const composer = page.locator('[data-composer-body]');
    await modern.evaluate(node=>{node.firstChild.textContent='前后';});
    await expect.poll(layout).toEqual(single);
    expect(await modern.evaluate(node=>DualNav.adapter.findComposer(null)?.editor === node)).toBe(true);
    await expect(toolbar.locator('button')).toHaveCount(2);
    await modern.evaluate(node=>{
      node.focus();
      getSelection().collapse(node.firstChild.firstChild,1);
    });
    await page.keyboard.press('Alt+p');
    await expect(el('search')).toBeFocused();
    await expect(rows).toHaveCount(1);
    const panelBox = () => el('panel').boundingBox();
    const initial = await panelBox(), chat = await composer.boundingBox();
    expect(initial.x + initial.width / 2).toBeCloseTo(chat.x + chat.width / 2, 0);
    expect(initial.y + initial.height).toBeLessThan(chat.y);
    const drag = async (handle, dx, dy) => {
      const box = await handle.boundingBox();
      const x = box.x + box.width / 2, y = box.y + box.height / 2;
      await page.mouse.move(x,y);
      await page.mouse.down();
      await page.mouse.move(x+dx,y+dy,{steps:5});
      await page.mouse.up();
    };
    await drag(el('heading'), -100, -180);
    const moved = await panelBox();
    expect(moved.x).toBeCloseTo(initial.x - 100, 0);
    expect(moved.y).toBeCloseTo(initial.y - 180, 0);
    await drag(ui.locator('[data-edge="se"]'), 100, 120);
    const resized = await panelBox();
    expect(resized.width).toBeCloseTo(initial.width + 100, 0);
    expect(resized.height).toBeCloseTo(initial.height + 120, 0);
    await expect(el('search')).toBeFocused();
    expect(await layout()).toEqual(single);
    await page.keyboard.press('Alt+p');
    await page.evaluate(()=>chrome.storage.local.set({promptLibraryEnabled:false}));
    await expect(ui).toHaveCount(0);
    await page.evaluate(()=>chrome.storage.local.set({promptLibraryEnabled:true}));
    await expect(ui).toHaveCount(1);
    await page.keyboard.press('Alt+p');
    await expect.poll(panelBox).toEqual(resized);
    await page.setViewportSize({width:480,height:360});
    await expect.poll(async () => {
      const box = await panelBox();
      return box.x >= 0 && box.y >= 0 && box.x + box.width <= 480 && box.y + box.height <= 360;
    }).toBe(true);
    await page.setViewportSize({width:1440,height:900});
    await expect.poll(panelBox).toEqual(resized);
    await el('heading').dblclick();
    await expect.poll(panelBox).toEqual(initial);
    expect(await page.evaluate(()=>window.data.dualNavPromptLayout)).toBeUndefined();
    expect(await layout()).toEqual(single);
    await page.keyboard.type('cet');
    await page.evaluate(()=>{
      const btn = document.querySelector('[aria-label="添加文件等内容"]');
      const group = btn.parentNode.cloneNode(false);
      group.append(btn.cloneNode(true));
      btn.parentNode.replaceWith(group);
      document.querySelector('[data-composer-markdown]').focus();
    });
    expect(await layout()).toEqual(single);
    await page.keyboard.type('4');
    await expect(el('search')).toHaveValue('cet4');
    await page.keyboard.press('Enter');
    await expect(modern).toBeFocused();
    expect(await modern.evaluate(node=>DualNav.prompts.draftText(node))).toBe('前'+body+'后');
    await page.keyboard.press('Alt+p');
    await el('new').click();
    await page.keyboard.type('temporary');
    await page.keyboard.press('Alt+p');
    await expect(el('panel')).toBeHidden();
    await expect(modern).toBeFocused();
    await page.keyboard.press('Alt+p');
    await expect(el('body')).toHaveValue('temporary');
    const textHeight = (await el('body').boundingBox()).height;
    await drag(ui.locator('[data-edge="n"]'), 0, -80);
    expect((await el('body').boundingBox()).height).toBeCloseTo(textHeight + 80, 0);
    await page.keyboard.type('!');
    await expect(el('body')).toHaveValue('temporary!');
    await el('reset').click();
    await el('cancel').click();
    // Moving a long list must not expand it or shift the header out from under the pointer.
    await page.evaluate(() => {
      const sample = Object.keys(data).find(key=>key.startsWith('dualNavPrompt:'));
      const update = {};
      for (let i=0;i<15;i++) update['dualNavPrompt:extra'+i] = {...data[sample],title:'列表 '+i};
      return chrome.storage.local.set(update);
    });
    await expect(rows).toHaveCount(16);
    const full = await panelBox();
    await drag(el('heading'), 80, -50);
    const shifted = await panelBox();
    expect(shifted.height).toBe(full.height);
    expect(shifted.y).toBeCloseTo(full.y - 50, 0);
    await el('reset').click();
    await page.evaluate(async () => {
      for (let i=0;i<15;i++) await chrome.storage.local.remove('dualNavPrompt:extra'+i);
    });
    await expect(rows).toHaveCount(1);
    await page.evaluate(()=>chrome.storage.local.set({promptLibraryEnabled:false}));
    await expect(ui).toHaveCount(0);
    await expect(toolbar.locator('button')).toHaveCount(2);
    await modern.focus();
    await page.keyboard.type('ok');
    await expect(modern).toContainText('ok');
    expect(await page.evaluate(()=>Object.keys(data).filter(k=>k.startsWith('dualNavPrompt:')))).toHaveLength(1);

    // Re-enable with the production closed root and a newly mounted composer.
    await page.evaluate(()=>{
      window.restoreShadow();
      document.querySelector('.composer').innerHTML = '<form class="input" data-chatgpt-composer><textarea>草稿</textarea></form>';
      return chrome.storage.local.set({promptLibraryEnabled:true});
    });
    await expect(ui).toHaveCount(1);
    expect(await ui.evaluate(node=>node.shadowRoot === null)).toBe(true);
    await page.locator('form textarea').focus();
    await page.locator('form textarea').evaluate(node=>node.setSelectionRange(2,2));
    await page.keyboard.press('Alt+p');
    await page.keyboard.type('cet4');
    await page.keyboard.press('Enter');
    await expect(page.locator('form textarea')).toHaveValue('草稿'+body);
    expect(await page.evaluate(()=>window.submits)).toBe(0);
    expect(errors).toEqual([]);
    console.log('PASS 提示词快捷库、焦点与选区、插入、复制、管理、浮窗对齐、拖动、缩放和布局恢复');
  } finally { await page.close(); }
};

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
    const scripts = manifest.content_scripts.find(s=>s.js.includes('src/content.js')).js;
    for (const file of ['src/preferences.js',...scripts]) await page.addScriptTag({path:path.join(__dirname,'..',file)});
    const ui = page.locator('#dual-nav-prompts');
    const el = id => ui.locator('#'+id);
    const editor = page.locator('form #prompt-textarea');
    const rows = ui.locator('.item');
    const button = name => ui.getByRole('button',{name,exact:true});
    const body = '第一行 <b>示例</b>\n\n  第二行 {{变量}}';
    await expect(el('launch')).toBeVisible();
    await editor.focus();
    await editor.evaluate(node => node.setSelectionRange(1,3));
    await el('launch').click();
    await expect(el('search')).toBeFocused();
    await el('new').click();
    await expect(el('save')).toBeDisabled();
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
    await el('launch').click();
    await el('draft').click();
    await expect(el('body')).toHaveValue('前'+body+'后');
    await el('cancel').click();
    await rows.last().getByRole('button',{name:'编辑'}).click();
    await el('body').fill('请再举一个例子');
    await el('body').press('Escape');
    await expect(el('panel')).toBeHidden();
    await el('launch').click();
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
    await page.evaluate(()=>chrome.storage.local.set({promptLibraryEnabled:false}));
    await expect(ui).toHaveCount(0);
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
    console.log('PASS 提示词快捷库、草稿选区、多行插入、复制、搜索、管理及开关');
  } finally { await page.close(); }
};

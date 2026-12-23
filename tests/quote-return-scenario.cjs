const {expect} = require('@playwright/test');
const path = require('node:path');

module.exports = async function quoteReturnScenario(browser, popup) {
  const page = await browser.newPage({viewport: {width: 1200, height: 900}, reducedMotion: 'reduce'});
  try {
    const fixture = await require('node:fs/promises').readFile(path.join(__dirname, 'fixture.html'), 'utf8');
    function setupQuoteFixture() {
      document.documentElement.style.overflowAnchor = 'none';
      const thread = document.querySelector('#thread');
      thread.replaceChildren();
      thread.style.paddingTop = '600px';
      addTurn(0, '<p>前文 共同句子 后文甲。</p><p>别处 共同句子 后文乙。</p><p>另外一段 独立引用 内容。</p>');
      document.querySelector('.composer').innerHTML = `
        <form data-chatgpt-composer>
          <div id="preview"></div>
          <div id="prompt-textarea" contenteditable="true"></div>
          <button type="submit" data-testid="send-button">发送</button>
        </form>
        <button type="button" id="ask">Ask ChatGPT</button>`;
      const form = document.querySelector('form');
      const preview = document.querySelector('#preview');
      const editor = document.querySelector('#prompt-textarea');
      document.querySelector('#ask').addEventListener('click', () => {
        preview.textContent = window.selectedQuote;
      });
      editor.addEventListener('keydown', event => {
        if (event.key === 'Enter' && !event.shiftKey) {
          event.preventDefault();
          form.requestSubmit();
        }
      });
      window.nextTurn = 1;
      form.addEventListener('submit', event => {
        event.preventDefault();
        const id = window.nextTurn++;
        addTurn(id, `<p>回答 ${id}</p>`);
        document.querySelector(`[data-message-id="u${id}"]`).textContent = editor.textContent;
        preview.textContent = '';
        editor.textContent = '';
      });
    }
    // Install the scenario before document_idle, including when testing the real extension.
    const html = fixture.replace('</body>', () => `<script>(${setupQuoteFixture})();</script></body>`);
    await page.route('https://chatgpt.com/**', route => route.fulfill({body: html, contentType: 'text/html'}));
    await page.goto('https://chatgpt.com/c/quote-return-test');
    if (!popup) {
      await page.addStyleTag({path: path.join(__dirname, '../src/shell.css')});
      for (const script of ['preferences', 'adapter', 'model', 'annotation', 'quote-return', 'content']) {
        await page.addScriptTag({path: path.join(__dirname, `../src/${script}.js`)});
      }
    }
    const root = page.locator('#dual-navigator-host');
    await expect(root.locator('.tick')).toHaveCount(1);

    const select = async (index, text) => page.evaluate(({index, text}) => {
      const node = document.querySelectorAll('[data-message-id="a0"] .markdown p')[index].firstChild;
      const start = node.data.indexOf(text);
      const range = document.createRange();
      range.setStart(node, start);
      range.setEnd(node, start + text.length);
      const selection = getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      window.selectedQuote = text;
      document.dispatchEvent(new PointerEvent('pointerup', {bubbles: true}));
    }, {index, text});
    const send = async (id, method) => {
      const editor = page.locator('#prompt-textarea');
      await editor.fill('问题 ' + id);
      if (method === 'click') await page.locator('[data-testid="send-button"]').click();
      else if (method === 'enter') await editor.press('Enter');
      else await page.locator('form').evaluate(form => form.requestSubmit());
      await expect(root.locator('.tick')).toHaveCount(id + 1);
    };
    const ask = () => page.locator('#ask').click();
    const button = id => page.locator(`[data-message-id="a${id}"] .dual-nav-quote-return`);

    await select(0, '共同句子');
    await send(1, 'click');
    await expect(button(1)).toHaveCount(0);

    await select(0, '共同句子');
    await ask();
    await page.locator('#preview').evaluate(element => { element.textContent = ''; });
    await send(2, 'enter');
    await expect(button(2)).toHaveCount(0);

    await select(1, '共同句子');
    await ask();
    await send(3, 'submit');
    await expect(button(3)).toHaveCount(1);
    await expect(button(3)).toHaveAttribute('data-style', 'excerpt');
    await expect(button(3)).toHaveAttribute('data-caption', '共同句子');
    expect(await button(3).evaluate(el => getComputedStyle(el, '::after').content)).toContain('共同句子');
    if (popup) {
      await popup.locator('#quoteReturnStyle').selectOption('link');
      await expect(button(3)).toHaveAttribute('data-style', 'link');
      const reply = button(3);
      await expect(reply.locator('svg')).toBeVisible();
      expect(await reply.evaluate(el => getComputedStyle(el, '::after').content)).toBe('none');
      const article = page.locator('article').filter({has: page.locator('[data-message-id="a3"]')});
      await article.evaluate(el => {
        const row = document.createElement('div');
        row.setAttribute('role', 'toolbar');
        row.innerHTML = '<button data-testid="copy-turn-action-button">复制</button>';
        el.append(row);
      });
      const toolbarButton = article.getByRole('toolbar').getByRole('button', {name: '回到原文'});
      await expect(toolbarButton).toHaveCount(1);
      await expect(reply).toHaveCount(0);
      await toolbarButton.press('Enter');
      await expect(page.locator('[data-message-id="a0"] .markdown p').nth(1)).toBeFocused();
      await article.getByRole('toolbar').evaluate(el => el.remove());
      await expect(reply).toHaveCount(1);
      await popup.locator('#quoteReturnStyle').selectOption('excerpt');
      await expect(button(3)).toHaveAttribute('data-style', 'excerpt');
    }

    await select(2, '独立引用');
    await ask();
    await send(4, 'click');
    await expect(button(4)).toHaveCount(1);

    await page.evaluate(() => {
      const body = document.querySelector('[data-message-id="a0"] .markdown');
      body.innerHTML = body.innerHTML;
    });
    await page.locator('[data-message-id="a4"]').scrollIntoViewIfNeeded();
    await button(3).click();
    await expect.poll(() => page.evaluate(() => {
      const highlight = CSS.highlights.get('dual-nav-quote');
      if (!highlight) return null;
      const range = [...highlight][0];
      return {text: range.toString(), parent: range.startContainer.parentElement.textContent};
    })).toEqual({text: '共同句子', parent: '别处 共同句子 后文乙。'});
    const top = await page.evaluate(() => Math.round(
      [...CSS.highlights.get('dual-nav-quote')][0].getBoundingClientRect().top
    ));
    const viewportHeight = await page.evaluate(() => document.scrollingElement.clientHeight);
    expect(Math.abs(top - viewportHeight / 3)).toBeLessThan(5);
    if (popup) {
      await popup.locator('#quoteReturnStyle').selectOption('excerpt');
      await expect(button(3)).toHaveAttribute('data-caption', '共同句子');
      await expect(button(4)).toHaveAttribute('data-caption', '独立引用');
      await popup.reload();
      await expect(popup.locator('#quoteReturnStyle')).toHaveValue('excerpt');
      await popup.locator('#quoteHighlight').uncheck();
      await button(3).press('Enter');
      await expect(page.locator('[data-message-id="a0"] p').nth(1)).toBeFocused();
      expect(await page.evaluate(() => CSS.highlights.has('dual-nav-quote'))).toBe(false);
      await popup.locator('#quoteReturnEnabled').uncheck();
      await expect(button(3)).toHaveCount(0);
      await expect(popup.locator('#quoteHighlight')).toBeHidden();
      await select(0, '共同句子');
      await ask();
      await send(5, 'enter');
      await popup.locator('#quoteReturnEnabled').check();
      await expect(button(3)).toHaveAttribute('data-caption', '共同句子');
      await expect(button(5)).toHaveCount(0);
      await expect(popup.locator('#quoteHighlight')).not.toBeChecked();
      await popup.locator('#quoteHighlight').check();
      await popup.locator('#quoteReturnStyle').selectOption('link');
      await expect(button(3)).toHaveAttribute('data-caption', '回到原文');
      expect(await button(3).evaluate(el => el.parentElement.textContent)).not.toContain('回到原文');
    }

    await page.locator('[data-message-id="a4"]').scrollIntoViewIfNeeded();
    await button(4).click();
    await expect.poll(() => page.evaluate(() => {
      const highlight = CSS.highlights.get('dual-nav-quote');
      return highlight && [...highlight][0].toString();
    })).toBe('独立引用');

    await page.evaluate(() => {
      const body = document.querySelector('[data-message-id="a0"] .markdown');
      body.querySelectorAll('p')[1].textContent = '别处 已修改的句子 后文乙。';
    });
    await button(3).click();
    await expect(root.locator('.status')).toContainText('未能确认原句，已回到原回答。');
    const sameParagraph = page.locator('[data-message-id="a0"] .markdown p').last();
    await sameParagraph.evaluate(el => { el.textContent = '甲：同一句。乙：同一句。'; });
    await select(2, '同一句');
    await ask();
    const next = popup ? 6 : 5;
    await send(next, 'enter');
    await sameParagraph.evaluate(el => { el.textContent = '甲：原句已修改。乙：同一句。'; });
    await button(next).click();
    await expect(root.locator('.status')).toContainText('已回到原段落');
    expect(await page.evaluate(() => CSS.highlights.has('dual-nav-quote'))).toBe(false);
    console.log('PASS 引用返回、入口设置、键盘定位与重复原句变化回退');

    const body = page.locator(`[data-message-id="a${next}"] .markdown`);
    await body.evaluate((element, id) => {
      const message = {
        id, author: {role: 'assistant'}, status: 'finished_successfully',
        content: {content_type: 'text', parts: [
          '对，**简单**。 :codex-annotation{index="1" id="abc"}后续文字:codex-annotation{index="2" id="def"}<img src=x>'
        ]}
      };
      element.__reactFiber$fixture = {return: {memoizedProps: {message}}};
      element.innerHTML = '<p>对，<strong>简单</strong>。 :codex-annotation</p>';
    }, 'a' + next);
    await expect(body).toHaveText('对，简单。 后续文字<img src=x>');
    await expect(body.locator('strong')).toHaveText('简单');
    await expect(body.locator('img')).toHaveCount(0);
    await body.evaluate(element => {
      element.__reactFiber$fixture.return.memoizedProps.message.id = 'other';
      element.textContent = '对，简单。 :codex-annotation';
      element.dispatchEvent(new Event('dual-nav-recover-annotation', {bubbles: true}));
    });
    await expect(body).toHaveText('对，简单。 :codex-annotation');
    console.log('PASS 同一回复批注后续原文恢复、格式保留、纯文本与消息隔离');

    await page.evaluate(() => {
      const passage = '长文中间的这一段，应该可以准确返回。';
      document.querySelector('[data-message-id="a0"] .markdown').innerHTML =
        '<p>' + '前文'.repeat(1200) + '</p><p>' + passage + '</p><p>' + '后文'.repeat(1200) + '</p>';
      addTurn(20, '<p>解释这句话。</p>');
      document.querySelector('[data-message-id="u20"]').innerHTML =
        '<button data-annotation-attachment="true"><span>1 条注释</span><span>这是什么</span><span>“<span>' + passage + '</span>”</span></button>';
    });
    await button(20).click({timeout: 5000});
    await expect.poll(() => page.evaluate(() => {
      const range = [...(CSS.highlights.get('dual-nav-quote') || [])][0];
      return range && range.getBoundingClientRect().top < innerHeight && range.toString();
    })).toBe('长文中间的这一段，应该可以准确返回。');
    console.log('PASS 从已发送的注释卡片恢复长文原句并高亮');
  } finally {
    await page.close();
  }
};

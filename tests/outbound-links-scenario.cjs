const {expect} = require('@playwright/test');
const {createServer} = require('node:http');

module.exports = async function testOutboundLinks(context, page, settings) {
  const requests = [];
  const server = createServer((request, response) => {
    if (request.url.startsWith('/dual-nav-links/')) {
      requests.push({host: request.headers.host, path: request.url, referer: request.headers.referer});
    }
    response.end('Outbound test');
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const {port} = server.address();
  const destination = `http://127.0.0.1:${port}/dual-nav-links`;
  const alternate = `http://localhost:${port}/dual-nav-links`;
  const marker = 'utm_source=chatgpt.com';
  const query = 'id=82931&q=camp%20site~';
  const toggle = settings.locator('#cleanOutboundLinks');
  const sourcePage = 'https://chatgpt.com/c/outbound-links-test';
  const fixture = route => route.fulfill({
    contentType: 'text/html',
    body: '<!doctype html><html lang="zh-CN"><main></main><div id="dual-navigator-host" data-preexisting-map hidden></div></html>'
  });
  await context.route(sourcePage, fixture);

  async function checkNavigation(action, href, referrer) {
    const index = requests.length;
    const opened = context.waitForEvent('page');
    await action();
    const target = await opened;
    try {
      await expect(target).toHaveURL(href);
      await expect(target.locator('body')).toHaveText('Outbound test');
      expect(requests).toHaveLength(index + 1);
      const url = new URL(href);
      expect(requests[index]).toEqual({host: url.host, path: url.pathname + url.search, referer: referrer});
    } finally {
      await target.close();
    }
  }

  try {
    await page.goto(sourcePage);
    await expect(page.locator('#dual-navigator-host')).toHaveAttribute('data-preexisting-map', '');
    await expect(toggle).toBeChecked();
    await expect(page.locator('html')).toHaveAttribute('data-dual-nav-outbound-links', 'active');
    await page.evaluate(({destination, alternate, marker, query}) => {
      const referrer = document.createElement('meta');
      referrer.id = 'outbound-test-referrer';
      referrer.name = 'referrer';
      referrer.content = 'origin';
      document.head.append(referrer);
      const fixture = document.createElement('section');
      fixture.id = 'outbound-link-fixture';
      fixture.innerHTML = `
        <div data-chatgpt-search-unit-key="outbound:0:assistant">
          <a id="native-outbound" target="_blank" rel="noopener"
             href="${destination}/native?${marker}&${query}&utm_source=partner#details"><span>原生链接 ↗</span></a>
          <a id="rich-outbound" data-d-component="link" target="_blank" rel="noopener noreferrer"
             href="${alternate}/rich?${query}#details">回答外链 ↗</a>
          <a id="github-outbound" target="_blank" href="https://github.com/?${marker}">GitHub ↗</a>
          <a id="interactive-outbound" role="button" href="${destination}/button?${marker}">交互入口</a>
          <a id="internal-link" href="/c/next?${marker}">站内链接</a>
        </div>
        <div data-message-author-role="user">
          <a id="user-outbound" href="${destination}/user?utm_source=partner">用户链接</a>
          <a id="pasted-outbound" target="_blank" href="${destination}/pasted?${marker}">粘贴回对话的外链</a>
          <a id="pasted-github-outbound" target="_blank" href="https://github.com/?${marker}">粘贴的 GitHub 外链</a>
        </div>`;
      document.querySelector('main').prepend(fixture);
      fixture.querySelector('#rich-outbound').addEventListener('click', event => {
        event.preventDefault();
        event.currentTarget.dataset.siteHandler = 'called';
        window.open(`${alternate}/rich?${query}&${marker}#details`, '_blank', 'noopener');
      });
      fixture.querySelector('#interactive-outbound').addEventListener('click', event => {
        event.preventDefault();
        event.currentTarget.dataset.siteHandler = 'called';
      });
    }, {destination, alternate, marker, query});

    const native = page.locator('#native-outbound');
    const nativeClean = `${destination}/native?${query}&utm_source=partner#details`;
    await expect(native).toHaveAttribute('href', nativeClean);
    await expect(native).toHaveText('原生链接 ↗');
    await expect(native).toHaveAttribute('title', /utm_source=chatgpt\.com/);
    await expect(page.locator('#github-outbound')).toHaveAttribute('href', 'https://github.com/');
    await checkNavigation(() => native.locator('span').click({button: 'middle'}), nativeClean, undefined);
    await checkNavigation(() => native.locator('span').click({modifiers: ['Control']}), nativeClean, undefined);
    await checkNavigation(() => native.press('Enter'), nativeClean, undefined);

    const rich = page.locator('#rich-outbound');
    await checkNavigation(() => rich.click(), `${alternate}/rich?${query}#details`, undefined);
    await expect(rich).not.toHaveAttribute('data-site-handler', 'called');

    const dynamicHref = `${alternate}/streamed?keep=a%20b&${marker}`;
    const streamed = page.locator('#streamed-outbound');
    await page.evaluate(href => {
      const answer = document.createElement('div');
      answer.dataset.messageAuthorRole = 'assistant';
      const link = document.createElement('a');
      link.id = 'streamed-outbound';
      link.target = '_blank';
      link.href = href;
      link.textContent = '新生成的外链';
      answer.append(link);
      document.querySelector('#outbound-link-fixture').append(answer);
    }, dynamicHref);
    await expect(streamed).toHaveAttribute('href', `${alternate}/streamed?keep=a%20b`);
    await streamed.evaluate((link, href) => link.setAttribute('href', href), `${dynamicHref}&more=2`);
    await expect(streamed).toHaveAttribute('href', `${alternate}/streamed?keep=a%20b&more=2`);
    await checkNavigation(() => streamed.click(), `${alternate}/streamed?keep=a%20b&more=2`, undefined);

    await expect(page.locator('#user-outbound')).toHaveAttribute('href', `${destination}/user?utm_source=partner`);
    await expect(page.locator('#pasted-github-outbound')).toHaveAttribute('href', 'https://github.com/');
    const pasted = page.locator('#pasted-outbound');
    await expect(pasted).toHaveAttribute('href', `${destination}/pasted`);
    await checkNavigation(() => pasted.click(), `${destination}/pasted`, undefined);
    await expect(page.locator('#internal-link')).toHaveAttribute('href', `/c/next?${marker}`);
    const interactive = page.locator('#interactive-outbound');
    await interactive.click();
    await expect(interactive).toHaveAttribute('data-site-handler', 'called');
    await expect(interactive).toHaveAttribute('href', `${destination}/button?${marker}`);

    await toggle.uncheck();
    await expect(page.locator('html')).toHaveAttribute('data-dual-nav-outbound-links', 'disabled');
    await expect(pasted).toHaveAttribute('href', `${destination}/pasted?${marker}`);
    await expect(native).toHaveAttribute('href', `${destination}/native?${marker}&${query}&utm_source=partner#details`);
    await expect(native).toHaveAttribute('rel', 'noopener');
    await expect(native).not.toHaveAttribute('title', /./);
    await expect(streamed).toHaveAttribute('href', `${dynamicHref}&more=2`);
    await checkNavigation(() => rich.click(), `${alternate}/rich?${query}&${marker}#details`, 'https://chatgpt.com/');
    await expect(rich).toHaveAttribute('data-site-handler', 'called');
    await toggle.check();
    await expect(page.locator('#github-outbound')).toHaveAttribute('href', 'https://github.com/');
    console.log('PASS 清理独立启动、粘贴的带标链接、渲染改写、原生打开、首个请求及设置恢复');
  } finally {
    await new Promise(resolve => {
      server.close(resolve);
      server.closeAllConnections();
    });
    await page.locator('#outbound-link-fixture, #outbound-test-referrer')
      .evaluateAll(elements => elements.forEach(element => element.remove()));
    await context.unroute(sourcePage, fixture);
  }
};

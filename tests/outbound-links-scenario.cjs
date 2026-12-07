const {expect} = require('@playwright/test');
const {createServer} = require('node:http');

module.exports = async function testOutboundLinks(context, page, settings) {
  const targetRequests = [];
  const server = createServer((request, response) => {
    if (request.url.startsWith('/dual-nav-links/')) {
      targetRequests.push({path: request.url, referer: request.headers.referer});
    }
    response.end('Outbound test');
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const origin = `http://127.0.0.1:${server.address().port}`;
  const destination = `${origin}/dual-nav-links`;

  async function checkNavigation(action, href, referrer) {
    const index = targetRequests.length;
    const openedPage = context.waitForEvent('page');
    await action();
    const target = await openedPage;
    try {
      await expect(target).toHaveURL(href);
      await expect(target.locator('body')).toHaveText('Outbound test');
      expect(targetRequests).toHaveLength(index + 1);
      expect(targetRequests[index]).toEqual({path: href.slice(origin.length).split('#')[0], referer: referrer});
    } finally {
      await target.close();
    }
  }

  const toggle = settings.locator('#cleanOutboundLinks');
  const stamp = 'utm_source=chatgpt.com';
  const encodedQuery = 'id=82931&q=camp%20site~';
  try {
    await expect(toggle).toBeChecked();
    await expect(page.locator('html')).toHaveAttribute('data-dual-nav-clean-links', '');
    await page.evaluate(({destination, stamp, encodedQuery}) => {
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
             href="${destination}/native?${stamp}&${encodedQuery}&utm_source=partner#details"><span>原生链接 ↗</span></a>
          <a id="rich-outbound" data-d-component="link" target="_blank" rel="noopener noreferrer"
             href="${destination}/rich?${encodedQuery}#details">回答外链 ↗</a>
          <a id="synthetic-outbound" data-d-component="link" target="_blank"
             href="${destination}/synthetic">程序打开 ↗</a>
        </div>
        <div data-message-author-role="user">
          <a id="user-outbound" href="${destination}/user?${stamp}">用户链接</a>
        </div>`;
      document.querySelector('main').prepend(fixture);
      fixture.querySelector('#rich-outbound').addEventListener('click', event => {
        event.preventDefault();
        if (!confirm('继续访问？')) return;
        window.open(new URL(`${destination}/rich?${encodedQuery}&${stamp}#details`), '_blank', 'noopener');
      });
      fixture.querySelector('#synthetic-outbound').addEventListener('click', event => {
        event.preventDefault();
        const link = document.createElement('a');
        link.href = `${destination}/synthetic?${stamp}`;
        link.target = '_blank';
        link.click();
      });
    }, {destination, stamp, encodedQuery});

    const native = page.locator('#native-outbound');
    await native.locator('span').hover();
    await expect(native).toHaveText('原生链接 ↗');
    await expect(native).toHaveAttribute('title', /utm_source=chatgpt\.com/);
    const nativeClean = `${destination}/native?${encodedQuery}&utm_source=partner#details`;
    await expect(native).toHaveAttribute('href', nativeClean);
    await checkNavigation(() => native.locator('span').click({button: 'middle'}), nativeClean, undefined);
    await checkNavigation(() => native.locator('span').click({modifiers: ['Control']}), nativeClean, undefined);
    await checkNavigation(() => native.press('Enter'), nativeClean, undefined);

    const rich = page.locator('#rich-outbound');
    const beforeReject = targetRequests.length;
    page.once('dialog', dialog => dialog.dismiss());
    await rich.click();
    expect(targetRequests).toHaveLength(beforeReject);
    page.once('dialog', dialog => dialog.accept());
    await checkNavigation(() => rich.click(), `${destination}/rich?${encodedQuery}#details`, undefined);
    await checkNavigation(() => page.locator('#synthetic-outbound').click(), `${destination}/synthetic`, undefined);

    const user = page.locator('#user-outbound');
    await user.hover();
    await expect(user).toHaveAttribute('href', `${destination}/user?${stamp}`);
    await expect(user).not.toHaveAttribute('title', /./);

    await toggle.uncheck();
    await expect(native).toHaveAttribute('href', `${destination}/native?${stamp}&${encodedQuery}&utm_source=partner#details`);
    await expect(native).toHaveAttribute('rel', 'noopener');
    await expect(native).not.toHaveAttribute('title', /./);
    page.once('dialog', dialog => dialog.accept());
    await checkNavigation(() => rich.click(), `${destination}/rich?${encodedQuery}&${stamp}#details`, 'https://chatgpt.com/');
    await toggle.check();
    await expect(page.locator('html')).toHaveAttribute('data-dual-nav-clean-links', '');
    console.log('PASS 外链首次请求、来源标记和请求头、原生打开方式、页面确认及开关恢复');
  } finally {
    await new Promise(resolve => {
      server.close(resolve);
      server.closeAllConnections();
    });
    await page.locator('#outbound-link-fixture, #outbound-test-referrer')
      .evaluateAll(elements => elements.forEach(element => element.remove()));
  }
};

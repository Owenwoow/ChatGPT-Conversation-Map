const {chromium,expect} = require('@playwright/test');
const path = require('node:path');
const assert = require('node:assert/strict');

async function richReportScenario(browser) {
  const page = await browser.newPage({viewport:{width:1680,height:991},reducedMotion:'reduce'});
  try {
    await page.route('**/*',route=>route.fulfill({path:path.join(__dirname,'fixture.html'),contentType:'text/html'}));
    await page.goto('https://chatgpt.com/?temporary-chat=true');
    await page.evaluate(()=>{
      const bar = n=>`<div data-d-component="box"><div data-d-component="row">项目<h4 data-d-component="title" data-d-tabular-nums="true">${n}%</h4></div>
        <div data-d-component="box" data-d-clip="true" data-d-has-height style="height:10px;background:#eee">
          <div data-d-component="box" data-d-has-width data-d-has-height style="height:10px;width:${n}%;background:green"></div>
        </div></div>`;
      document.querySelector('#thread').innerHTML=`
        <div data-chatgpt-search-unit-key="sample:0:user"><div data-user-message-bubble>生成月报</div></div>
        <div data-chatgpt-search-unit-key="sample:1:assistant"><div data-markdown-text-style="assistant-message">
        <div data-dil-response><div id="report" data-d-component="box" data-d-has-border data-d-clip="true">
          <div data-d-component="box" style="background:#eee">
            <div data-d-component="row">封面</div><div data-d-component="box">
              <h1 data-d-component="title" data-d-size="2xl">示例馆</h1><h1 data-d-component="title" data-d-size="2xl">月度报告</h1>
              <h2 data-d-component="title">副标题</h2></div>
            <div data-d-component="row"><h1 data-d-component="title" data-d-size="2xl" data-d-tabular-nums="true">2026</h1></div>
          </div>
          <div data-d-component="box" id="chapters">
            <h2 data-d-component="title">概览</h2>
            <div id="metrics" data-d-component="grid"><div data-d-component="grid-item"><h1 data-d-component="title">300</h1><p>总量</p></div></div>
            <h2 data-d-component="title" id="target">趋势</h2>
            <div id="bars" data-d-component="box">${bar(40)}${bar(80)}</div>
            <h2 data-d-component="title">计划</h2>
            <ol id="timeline" data-d-component="list" data-d-marker-layout="custom" data-d-marker="number" data-d-connector="solid">
              <li data-d-component="list-item"><span aria-hidden="true" data-d-marker="number"></span><p>开始</p></li>
              <li data-d-component="list-item"><span aria-hidden="true" data-d-marker="number"></span><p>完成</p></li>
            </ol>
            <h2 data-d-component="title">附录</h2>
            <h3 data-d-component="title">表格说明</h3>
            <ol id="plain" data-d-component="list" data-d-marker-layout="native" data-d-marker="number"><li>普通编号</li><li>末项</li></ol>
            <div id="plainBox" data-d-component="box"><p>普通正文</p><p>换段</p></div>
            <h3 data-d-component="title">引用说明</h3><h3 data-d-component="title">代码示例</h3>
            <div data-d-component="box" style="background:#eee"><h1 data-d-component="title">结束语</h1></div>
          </div>
        </div></div></div></div>`;
      document.querySelector('.composer').innerHTML='<form><div data-composer-markdown role="textbox" contenteditable="true" style="min-height:32px"></div></form>';
      document.querySelector('#thread').style.paddingBottom='1100px';
      const style=document.createElement('style');
      style.textContent='#timeline{counter-reset:step}#timeline li{counter-increment:step}#timeline li>span::before{content:counter(step)}';
      document.head.append(style);
      Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.copied=text;}}});
    });
    for(const file of ['preferences','adapter','model','block-export','diagnostics','quote-return','content']) {
      await page.addScriptTag({path:path.join(__dirname,'../src',file+'.js')});
    }
    const read = ()=>page.evaluate(()=>{
      const {adapter,blockRules}=DualNav;
      const snapshot=adapter.scan();
      const selectors=['#metrics h1','#bars h4','#timeline p','#plain li','#plainBox p','#target'];
      return {
        headings:snapshot.messages.at(-1).headings.map(h=>h.text),
        blocks:selectors.map(s=>blockRules.findBlock(document.querySelector(s))?.id || null)
      };
    });
    const expected={headings:['示例馆 月度报告','概览','趋势','计划','附录','表格说明','引用说明','代码示例'],
      blocks:['metrics','bars','timeline',null,null,null]};
    assert.deepEqual(await read(),expected);
    assert.deepEqual(await page.evaluate(()=>{
      const {adapter,diagnostics,ConversationStore}=DualNav;
      const snapshot=adapter.scan(), turns=new ConversationStore().update(snapshot);
      const inspect=selector=>diagnostics.inspect(document.querySelector(selector),{
        snapshot,turns,active:turns[0],settings:{blockCopyEnabled:true,rightEnabled:true},outlineVisible:true
      }).data;
      const title=inspect('h1+h1'), steps=inspect('#timeline');
      return [title.heading.index,title.heading.mismatch,steps.block.exportable,steps.structure.nodes[0].attrs['data-d-connector']];
    }),[1,false,true,'solid']);
    const nav=page.locator('#dual-navigator-host');
    await expect(nav.locator('.heading')).toHaveText(expected.headings);
    await nav.locator('.heading').filter({hasText:'趋势'}).click();
    await expect.poll(()=>page.locator('#target').evaluate(el=>Math.round(el.getBoundingClientRect().top))).toBe(90);
    const copy=page.locator('#dual-nav-export-host .copy');
    for(const [selector,includes] of [['#bars h4',['40%','80%','width:40%']],['#timeline p',['开始','完成','>1</span>','>2</span>']]]) {
      await page.locator(selector).first().hover();
      await copy.click();
      const html=await page.evaluate(()=>window.copied);
      for(const text of includes) assert(html.includes(text),text);
      assert.doesNotMatch(html,/月度报告|普通正文|附录/);
    }
    // A streaming update can replace the layout after hover but before the click.
    await page.evaluate(()=>{
      window.copied=null;
      document.querySelector('#timeline').removeAttribute('data-d-connector');
    });
    await copy.click();
    assert.equal(await page.evaluate(()=>window.copied===null),true,'不能沿用已失效的复制范围');
    await expect(copy).toBeHidden();
    await page.evaluate(()=>{
      document.querySelector('#timeline').setAttribute('data-d-connector','solid');
      document.querySelector('#chapters').insertAdjacentHTML('beforeend',
        '<div data-chart-widget-download-exclude><button aria-label="图表选项"></button></div><div class="cm-content" contenteditable="true">示例</div>');
    });
    assert.deepEqual(await read(),expected);
    assert.deepEqual(await page.evaluate(()=>{
      const {adapter,blockRules}=DualNav;
      const editor=adapter.findComposer(document.querySelector('main')).editor;
      return [adapter.isComposer(editor),adapter.isComposer(document.querySelector('.cm-content')),
        !!blockRules.findBlock(document.querySelector('[data-chart-widget-download-exclude]'))];
    }),[true,false,false]);
    console.log('PASS 整篇报告分区、封面与正文目录、章节跳转、透明进度条组、独立步骤、普通列表与代码编辑器隔离');
  } finally {await page.close();}
}

module.exports=richReportScenario;
if(require.main===module) (async()=>{
  const browser=await chromium.launch({headless:true});
  try {await richReportScenario(browser);} finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});

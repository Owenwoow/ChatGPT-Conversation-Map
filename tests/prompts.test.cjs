const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const context = {DualNav:{}, crypto, document:{}};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../src/prompts.js'), 'utf8'), context);
const {prefix, entries, write, capture, insert} = context.DualNav.prompts;

test('按置顶和更新时间排序，标题和正文支持不区分大小写的多词搜索', () => {
  const data = {
    [prefix+'a']:{title:' 英语 ', body:'请标注 CET4 词汇', updatedAt:10},
    [prefix+'b']:{body:'先给结论\n再举例', pinned:true, updatedAt:1},
    [prefix+'c']:{body:'  示例 <img>  ', updatedAt:30},
    [prefix+'d']:{body:' \t\n'}, [prefix+'e']:null, [prefix+'f']:{body: 1},
    other:{title:'其他', body:'其他'}, developerMode:true
  };
  assert.deepEqual(Array.from(entries(data), entry=>entry.label), ['先给结论','示例 <img>','英语']);
  assert.equal(entries(data,'  cet4   英语 ')[0].key, prefix+'a');
  assert.equal(entries(data,'词汇 其他').length, 0);
  assert.equal(entries(data,'<IMG>')[0].value.body,'  示例 <img>  ');
});

test('分条保存和删除，保留空行与缩进，并拒绝用旧编辑覆盖已修改或已删除的条目', async () => {
  const data = {other:1};
  const storage = {
    get: async key => ({[key]:data[key]}),
    set: async changes => Object.assign(data, changes),
    remove: async key => delete data[key]
  };
  const body = '  第一行\n\n{内容}\n';
  await write(storage, null, {title:'  标题 ',body});
  const first = entries(data)[0];
  assert.equal(first.value.title,'标题');
  assert.equal(first.value.body, body);
  await write(storage, null, {title:'',body:'其他条目'});
  assert.equal(await write(storage, first, {...first.value, pinned:true}), first.key);
  assert.equal(await write(storage, first, null), false);
  const latest = entries(data)[0];
  assert.equal(latest.value.pinned, true);
  assert.equal(await write(storage, latest, null), latest.key);
  assert.equal(await write(storage, latest, latest.value), false);
  assert.equal(entries(data).length, 1);
  assert.equal(data.other, 1);
  await assert.rejects(write(storage, null, {title:'空白',body:'\n '}));
  await assert.rejects(write({set:async()=>{throw Error('quota');}}, null, latest.value), /quota/);
});

test('原生编辑命令不可用时只在可编辑文本框内替换原选区；未聚焦则追加', () => {
  const doc = context.document;
  context.InputEvent = class {constructor(type, options) {this.type=type; this.data=options.data;}};
  doc.execCommand = () => false;
  const events = [];
  const editor = {
    isConnected:true, value:'前草稿后', selectionStart:1, selectionEnd:3,
    matches:selector=>selector==='textarea', focus(){doc.activeElement=this;},
    setSelectionRange(start,end){this.selectionStart=start; this.selectionEnd=end;},
    setRangeText(value,start,end){this.value=this.value.slice(0,start)+value+this.value.slice(end);},
    dispatchEvent(event){events.push([event.type,event.data]);}
  };
  editor.focus();
  const saved = capture(editor);
  doc.activeElement=null;
  editor.setSelectionRange(0,0);
  assert.equal(insert(editor, saved, 'A\nB'),true);
  assert.equal(editor.value,'前A\nB后');
  doc.activeElement=null;
  assert.equal(insert(editor, capture(editor), 'C'),true);
  assert.equal(editor.value,'前A\nB后C');
  editor.isConnected=false;
  assert.equal(insert(editor, saved, 'D'),false);
  assert.deepEqual(events,[['input','A\nB'],['input','C']]);
});

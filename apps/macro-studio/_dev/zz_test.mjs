import { createRequire } from 'node:module'; import { uiaNodes } from './dom_nodes.mjs';
const pw = createRequire(import.meta.url)('playwright'), br = await pw.chromium.launch(), p = await br.newPage(); console.log(br.version());
const dump = async (t, html) => { await p.setContent(html); const c = await p.context().newCDPSession(p); await c.send('Accessibility.enable'); const ax = (await c.send('Accessibility.getFullAXTree')).nodes; console.log('## ' + t); ax.forEach(n => console.log((n.ignored ? 'i ' : '  ') + n.nodeId + '<' + (n.parentId || '') + ' ' + (n.role && n.role.value) + ' ' + JSON.stringify(n.name && n.name.value) + ' ' + JSON.stringify((n.name && n.name.sources || []).filter(s => s.value || s.nativeSource).map(s => [s.type, s.nativeSource, s.value && s.value.value])) + ' ' + JSON.stringify((n.properties || []).map(q => q.name + '=' + q.value.value).join(' ')))); const u = await uiaNodes(p, { live: true }); u.nodes.forEach(n => console.log('   U ' + JSON.stringify(n))); };
await dump('wrap', '<label><input type=checkbox id=a> 개인정보 a 동의</label><br><label><input type=radio name=r id=r> 긴급</label>');
await dump('for', '<input type=checkbox id=a><label for=a>약관에 동의합니다</label>');
await dump('date', `<input type=date id=d oninput="if(this.value)this.value='2020-01-01'">`);
await p.focus('#d'); await p.keyboard.type('12222026'); await p.waitForTimeout(200); { const u = await uiaNodes(p, { live: true }); console.log('after', JSON.stringify(u.nodes), await p.inputValue('#d')); }
await br.close(); console.log('1 통과'); process.exit(1);

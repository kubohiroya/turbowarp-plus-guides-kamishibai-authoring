// SPDX-License-Identifier: MPL-2.0
// 第7〜25単元（ブロック台本編）の「操作した後」の図の定義。写すのは scripts/render-screen-figures.mjs。
// 編集用の練習作品（docs/blocks/*.sb3）を開き、会話の順に実際に書き替えて再生する。
import assert from 'node:assert/strict';
const wide={width:1800,height:900},B=n=>'dsl4SourceBlock'+n;
/** 日本語の文字を、写す言語の文字にする。英語の図では render-screen-figures.mjs が訳を渡す。定義には日本語だけを書く。 */
let t=v=>v;
export const setWords=words=>{t=words};
const pause=(p,ms)=>p.waitForTimeout(ms);
const box=(p,id)=>p.evaluate(id=>{const g=document.querySelector(`.blocklyBlockCanvas g[data-id="${id}"]`),q=[...g.children].find(c=>c.localName==='path').getBoundingClientRect();return {x:q.x,y:q.y,width:q.width,height:q.height}},id);
const whole=(p,id)=>p.evaluate(id=>{const r=document.querySelector(`.blocklyBlockCanvas g[data-id="${id}"]`).getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height}},id);
const input=(p,id,name)=>p.evaluate(([id,name])=>vm.editingTarget.blocks._blocks[id].inputs[name].block,[id,name]);
const value=(p,id)=>p.evaluate(id=>Object.values(vm.editingTarget.blocks._blocks[id].fields)[0].value,id);
const away=async p=>{await p.mouse.move(1500,860);await pause(p,500)};
/** ブロックの上端の高さ。遠くにあって描画が省かれているときも分かるように、コードエリアの座標から求める。 */
const topOf=(p,id)=>p.evaluate(id=>{const ws=(window.Blockly||window.ScratchBlocks).getMainWorkspace(),m=ws.getCanvas().getScreenCTM();return m.f+m.d*ws.getBlockById(id).getRelativeToSurfaceXY().y},id);
/** ブロックが見える高さ（既定は画面の中ほど）まで、コードを動かす。 */
const reach=async(p,id,y=420)=>{for(let i=0;i<14;i++){const d=await topOf(p,id)-y;if(Math.abs(d)<60)break;await p.mouse.move(900,700);await p.mouse.wheel(0,Math.max(-500,Math.min(500,d)));await pause(p,450)}await away(p)};
/** 白い欄を書き替える。長い文の欄は「テキストを編集」の画面で直す。 */
const edit=async(p,id,name,ja)=>{const text=t(ja),field=await input(p,id,name),r=await box(p,field);await p.mouse.click(r.x+Math.min(r.width/2,120),r.y+r.height/2);await pause(p,900);
 const d=p.locator('.ReactModal__Content:visible,dialog[open]').last();
 if(await d.count()&&await d.locator('textarea').count()){await d.locator('textarea').first().fill(text);await d.getByRole('button',{name:t('保存')}).last().click()}
 else{await p.keyboard.press('ControlOrMeta+A');await p.keyboard.type(text);await p.keyboard.press('Enter')}
 await pause(p,900);assert.equal(await value(p,field),text);await away(p)};
// 公式の一覧にある拡張には確認の画面が出ないので、出たときだけ答える。
const start=async p=>{const b=p.getByText(t('すべて有効にして実行'));if(await b.count())await b.click();await pause(p,5000)};
/** 書き替えたブロックを赤い枠で囲む。from から to までを写す。 */
const code=async(p,from,to,marks,text=[],label)=>({label,clip:[...await Promise.all([from,to].map(id=>box(p,id))),...await Promise.all(marks.map(id=>box(p,id)))],pad:10,marks:await Promise.all(marks.map(id=>box(p,id))),text});
const rect=p=>p.evaluate(()=>{const r=vm.runtime.renderer.canvas.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height}});
const shot=async(p,label,text=[])=>({label,clip:[await rect(p)],wait:60,text:[text].flat()});
/** 表紙の上のほう（題名とボタン）だけ。 */
const top=async(p,label)=>{const r=await rect(p);return {label,clip:[{...r,height:r.height*.6}],wait:60}};
/** 左の星の透け方が n を過ぎた瞬間の値を留める。写し取るまでの間に、透け方が進んでしまうため。 */
const freeze=(p,sign,n)=>p.evaluate(([sign,n])=>new Promise((done,fail)=>{const from=Date.now(),e=vm.runtime.targets.find(t=>t.sprite?.name==='Star').effects;let seen=false;delete e.ghost;e.ghost=0;const look=()=>{const t=vm.runtime.targets.find(t=>t.sprite?.name==='Star'),g=t.effects.ghost;seen||=t.visible&&g>50;if(seen&&t.visible&&(sign==='>'?g>n:g<n)){Object.defineProperty(t.effects,'ghost',{get:()=>g,set(){},configurable:true,enumerable:true});return done(g)}if(Date.now()-from>20000)return fail(Error('ghost '+g));requestAnimationFrame(look)};look()}),[sign,n]);
/** 隠した引出しを出したままに戻す。 */
const unhide=async p=>{await p.mouse.click(1794,297);await pause(p,1200);await p.locator(`[title="${t('実行画面の表示')}"]:visible`).first().waitFor()};
const flag=p=>p.locator(`[title="${t('実行')}"]:visible,[aria-label="${t('実行')}"]:visible`).first();
const stop=async p=>{await p.locator(`[title="${t('止める')}"]:visible,[aria-label="${t('止める')}"]:visible`).first().click();await pause(p,900)};
/** 緑の旗から表紙まで。 */
const cover=async p=>{await flag(p).click();await pause(p,1500);await away(p)};
const play=async p=>{await cover(p);const r=await p.locator(`[title="${t('紙芝居を始める')}"]:visible,[aria-label="${t('紙芝居を始める')}"]:visible`).first().boundingBox();await p.mouse.move(r.x+r.width/2,r.y+r.height/2);await pause(p,200);await p.mouse.down();await pause(p,150);await p.mouse.up();await p.mouse.move(1000,860)};
/** ステージの上に出ている文字に text が現れるまで待つ。 */
const words=(p,ja)=>p.waitForFunction(text=>{const c=vm.runtime.renderer.canvas.getBoundingClientRect(),n=s=>s.replace(/\s/g,'');return [...document.querySelectorAll('text,div,button,span')].some(e=>n(e.textContent).includes(n(text))&&!e.closest('.injectionDiv')&&e.checkVisibility?.()&&(r=>r.x>=c.x-5&&r.right<=c.right+5&&r.y>=c.y-5&&r.bottom<=c.bottom+5&&r.width)(e.getBoundingClientRect()))},t(ja),{timeout:25000,polling:60});
const say=(label,text,before)=>async p=>{await before?.(p);await words(p,text);await pause(p,250);return shot(p,label)};
/** ステージの座標（中央が0,0）を押す。 */
const tap=async(p,x,y)=>{const r=await rect(p),k=r.width/480;await p.mouse.move(r.x+r.width/2+x*k,r.y+r.height/2-y*k);await pause(p,150);await p.mouse.down();await pause(p,120);await p.mouse.up()};
const press=async(p,ja)=>{await words(p,ja);const name=t(ja);await pause(p,500);const c=await rect(p);const all=p.getByText(name,{exact:true});for(let i=await all.count()-1;i>=0;i--){const b=await all.nth(i).boundingBox();if(b&&b.x>=c.x&&b.y>=c.y&&b.y<c.y+c.height){await p.mouse.move(b.x+b.width/2,b.y+b.height/2);await pause(p,150);await p.mouse.down();await pause(p,120);await p.mouse.up();return}}assert.fail('ボタンがない '+name)};
const fig=(unit,caption,alt,steps)=>({open:'docs/blocks/'+unit+'.sb3',viewport:wide,caption,alt,steps});
const next=(caption,alt,steps)=>({caption,alt,steps});
const first=f=>async p=>{await start(p);return f(p)};

/** ブロックを文字の所でつかみ、to の真下へつなぐ。inside は枠の内側のいちばん上へ入れる。 */
const drag=async(p,id,target,{edge=8,grab=44,dx=0}={})=>{const a=await box(p,id),b=typeof target==='string'?await box(p,target):target;const x=a.x+grab,y=a.y+Math.min(26,a.height/2);await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+16,y+14,{steps:5});const tx=b.x+dx+(x-a.x),ty=(typeof target==='string'?b.y+b.height+edge:b.y)+(y-a.y);await p.mouse.move(tx,ty,{steps:22});await pause(p,350);await p.mouse.up();await pause(p,900);await away(p)};
const parentOf=(p,id)=>p.evaluate(id=>vm.runtime.targets[0].blocks._blocks[id].parent,id);
const nextOf=(p,id)=>p.evaluate(id=>vm.runtime.targets[0].blocks._blocks[id].next,id);
const ids=(p,op)=>p.evaluate(op=>Object.values(vm.runtime.targets[0].blocks._blocks).filter(b=>b.opcode.endsWith('__'+op)).map(b=>b.id),op);
/** 「台本の骨組み」から、名前の始まりが name のブロックを出して置く。 */
const take=async(p,op,ja,x,y)=>{const name=t(ja).replace(/\s/g,'');const old=await ids(p,op);const k=await p.getByText(/^Kamishibai DSL 4/).filter({visible:true}).first().boundingBox();await p.mouse.click(k.x+k.width/2,k.y-10);await pause(p,900);await p.getByText(new RegExp('^\\s*'+t('紙芝居')+'\\s*$','i')).filter({visible:true}).last().click();await pause(p,900);const g=await p.evaluate(group=>{const e=[...document.querySelectorAll('div,button,span')].filter(e=>e.checkVisibility()&&e.textContent.replace(/\s/g,'')===group).at(-1);if(!e)return null;const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]},t('台本の骨組み').replace(/\s/g,''));assert.ok(g,'台本の骨組みがない');await p.mouse.click(...g);await pause(p,1500);
 const seek=()=>p.evaluate(name=>{const c=[...document.querySelectorAll('.blocklyFlyout text')].filter(t=>t.textContent.replace(/\s/g,'')===name).map(t=>t.getBoundingClientRect()).find(r=>r.width&&r.y>90);return c&&[c.x+c.width/2,c.y+c.height/2]},name);let at=await seek();const lo=k.y+60;for(let i=0;i<12&&at&&at[1]>lo+330;i++){await p.mouse.move(k.x+60,lo+200);await p.mouse.wheel(0,at[1]-lo-200);await pause(p,500);at=await seek()}assert.ok(at,'パレットにない '+name);
 await p.mouse.move(...at);await p.mouse.down();await p.mouse.move(at[0]-20,at[1]+20,{steps:5});await p.mouse.move(x,y,{steps:20});await pause(p,350);await p.mouse.up();await pause(p,1200);await away(p);const now=(await ids(p,op)).filter(i=>!old.includes(i));assert.equal(now.length,1,'置けたブロックの数');return now[0]};
const M=n=>'dsl4Module1Block'+n;
let END,INC;

export const screens={
 include:{
  'practice-1':fig('include','直す前の三つの言葉','上から順に、昼の背景で「夜になったら右上を見てくださいね！」、夜の背景で「星を見つけた！」「また明日ね！」とプラが言っている。',[say('昼の台本','右上を見てくださいね',async p=>{await start(p);await play(p)}),say('夜の台本 find','星を見つけた！'),say('夜の台本 bye','また明日ね！')]),
  'practice-4':next('二か所を直した結果：表紙の題名と、夜の言葉が変わる','上は題名「星をさがしに」の表紙、下は夜の背景でプラが「金色の一番星ですよ！」と言っている画面。',[async p=>{await stop(p);await reach(p,M(4));await edit(p,M(4),'TEXT','金色の一番星ですよ！');await reach(p,B(7));await edit(p,B(7),'VALUE','{"title":"星をさがしに","subtitle":"第7単元　設定と台本を分ける"}');await cover(p);await words(p,'星をさがしに');return top(p,'表紙')},say('夜','金色の一番星ですよ！',play)]),
  'practice-6':next('ステージの右上の四角いボタンを押すと出るメニュー','メニューの「引出しを自動的に隠す」と、右上のボタンが赤い枠で囲まれている。',async p=>{await stop(p);const b=p.locator(`[title="${t('実行画面の表示')}"]:visible`).first();await b.click();await pause(p,900);const m=p.getByText(t('引出しを自動的に隠す')).last(),r=await m.boundingBox();return {clip:[{x:r.x-60,y:r.y-122,width:Math.max(270,r.width+100),height:344}],marks:[b,m],text:['引出しを自動的に隠す']}}),
  'practice-8':next('何もない所に置き、名前を書いた後','紫の「紙芝居 4.0」のブロックの欄に end.k4.yml と書かれ、赤い枠で囲まれている。',async p=>{await p.getByText(t('引出しを自動的に隠す')).last().click();await pause(p,1200);await reach(p,M(9),330);const r=await box(p,M(9));END=await take(p,'kamishibai','紙芝居',r.x+60,r.y+210);await edit(p,END,'LABEL','end.k4.yml');return code(p,END,END,[END],['end.k4.yml'])}),
  'practice-10':next('昼の台本に、二つ目の「ブロックを取り込む」をつないだ後','昼の台本で night.k4.yml を取り込むブロックのすぐ下に、欄がまだ空の「ブロックを取り込む」がつながり、赤い枠で囲まれている。',async p=>{await drag(p,M(6),END);assert.equal(await parentOf(p,M(6)),END);await reach(p,B(2),420);INC=await take(p,'includeBlocks','ブロックを取り込む',900,700);await drag(p,INC,B(2),{edge:-6});assert.equal(await parentOf(p,INC),B(2));return code(p,B(2),B(10),[INC],['night.k4.yml'])}),
  'practice-12':next('分けた後も、同じように最後まで続く','夜の背景でプラが「また明日ね！」と言っている。',say(undefined,'また明日ね！',async p=>{await edit(p,INC,'LABEL','end.k4.yml');await unhide(p);await play(p);await pause(p,900);await unhide(p)}))},
 pose:{
  'practice-1':{open:'docs/blocks/manual.sb3',viewport:wide,caption:'直したセリフと、プラをクリックした結果',alt:'上は find のセリフが「星がこたえてくれた！」に変わったブロックで、赤い枠で囲まれている。下は夜の背景でプラが同じ言葉を言っている。',steps:[async p=>{await start(p);await reach(p,B(16));await edit(p,B(16),'TEXT','星がこたえてくれた！');return code(p,B(13),B(16),[B(16)],['星がこたえてくれた'],'直した後')},say('プラをクリックした後','星がこたえてくれた！',async p=>{await play(p);await words(p,'プラをクリック');await pause(p,4200);const t=await p.evaluate(()=>{const t=vm.runtime.targets.find(t=>t.sprite?.name==='Pura'&&t.visible);return [t.x,t.y]});await tap(p,...t)})]}},
 sound:{
  'practice-4':fig('sound','つなぎ直した後：Bell は最初のセリフのすぐ上','「シーン find」の中で、曲の枠のすぐ下に「終わるまで音 Bell を鳴らす」があり、赤い枠で囲まれている。その下に「星はどこでしょうか？」「星を見つけた！」「BGM を止める」が続く。',async p=>{await start(p);await reach(p,B(18),330);const s=await box(p,B(18));await drag(p,B(19),{x:s.x+560,y:s.y+230});assert.equal(await parentOf(p,B(19)),null);await drag(p,B(18),{x:s.x+560,y:s.y+60});assert.equal(await parentOf(p,B(18)),null);await drag(p,B(19),B(17),{edge:-6});assert.equal(await nextOf(p,B(17)),B(19));await drag(p,B(18),B(16),{edge:-6});assert.equal(await nextOf(p,B(16)),B(18));assert.equal(await nextOf(p,B(18)),B(17));await reach(p,B(12),200);return code(p,B(12),B(20),[B(18)],['Bell','星はどこでしょうか'])})},
 sparkle:{
  'practice-1':fig('sparkle','左の星：はっきり見えるときと、薄くなったとき','上は左右の星がどちらもはっきり見える画面、下は左の星だけが薄くなった画面。',[async p=>{await start(p);await play(p);await freeze(p,'<',5);return shot(p,'はっきり')},async p=>{await freeze(p,'>',80);return shot(p,'薄いとき')}]),
  'practice-3':next('回数を直した後','「回くりかえす」の数が 2 になり、赤い枠で囲まれている。',async p=>{await stop(p);await reach(p,B(16),380);await edit(p,B(16),'TIMES','2');return code(p,B(16),B(19),[B(16)],['2'])}),
  'practice-5':next('書き替えた後：薄くするのも戻すのも1秒','「アニメーションさせる」の二つのブロックが赤い枠で囲まれている。上の欄は transparency が 90、下は 0 で始まる。',async p=>{await edit(p,B(17),'SPEC','{"to":{"transparency":90},"seconds":1}');await edit(p,B(18),'SPEC','{"to":{"transparency":0},"seconds":1}');return code(p,B(16),B(19),[B(17),B(18)],['transparency'])})},
 macro:{
  'practice-2':fig('macro','find の引数だけを書き替えた後','「シーン find」の「命令のまとまり call を使う」の欄が {"line":"一番星ですよ！"} になり、赤い枠で囲まれている。',async p=>{await start(p);await reach(p,B(15));await edit(p,B(15),'ARGS','{"line":"一番星ですよ！"}');return code(p,B(9),B(15),[B(15)],['一番星ですよ'])}),
  'practice-4':next('昼と夜で言葉は違い、待つ時間はどちらも5秒','上は昼の背景でプラが「空を見てくださいね！」、下は夜の背景で「一番星ですよ！」と言っている。',[say('昼','空を見てくださいね！',async p=>{await reach(p,B(7));await edit(p,B(7),'VALUE','{"params":{"line":"string"},"actions":[{"Pura.show":{"skin":"PuraIdle","x":-100,"y":-85,"scale":15}},{"Pura.say":{"text":{"param":"line"},"seconds":5}}]}');await play(p)}),say('5秒後、夜','一番星ですよ！')])},
 variable:{
  'practice-4':fig('variable','足す数を 2 にした結果：0点 → 2点','上でプラが「いまは 0 点。」、下で「星を見つけた！ 2 点！」と言っている。',[say('最初のセリフ','いまは 0 点。',async p=>{await start(p);await reach(p,B(18));await edit(p,B(18),'BY','2');await play(p)}),say('足した後','2 点！')]),
  'practice-5':next('最初の数を 5 にした結果：5点 → 7点','上でプラが「いまは 5 点。」、下で「星を見つけた！ 7 点！」と言っている。',[say('最初のセリフ','いまは 5 点。',async p=>{await stop(p);await reach(p,B(12));await edit(p,B(12),'VALUE','5');await play(p)}),say('2を足した後','7 点！')])},
 repeat:{
  'practice-3':fig('repeat','2回にした結果：きらりが2回、合計は1回','上から順に、「きらり！ 1 点！」「きらり！ 2 点！」「合計 2 点！」とプラが言っている。',[say('1回目','きらり！ 1 点！',async p=>{await start(p);await reach(p,B(14));await edit(p,B(14),'TIMES','2');await play(p)}),say('2回目','きらり！ 2 点！'),say('枠の外（1回だけ）','合計 2 点！')])},
 click:{
  'practice-2':fig('click','モコをクリックした結果：ヒントを聞いてから夜になる','上はモコが「夜空の右上を見てね！」、下は夜の背景でプラが「星が見えた！」と言っている。',[say('モコをクリック','夜空の右上を見てね！',async p=>{await start(p);await play(p);await words(p,'どちらかをクリック');await pause(p,4200);await tap(p,110,-65)}),say('そのあと','星が見えた！')]),
  'practice-4':next('行き先を入れ替えた後','「登場人物へのタッチで移る」の欄が {"Pura":"hint","Moko":"find"} になり、赤い枠で囲まれている。',async p=>{await stop(p);await reach(p,B(15));await edit(p,B(15),'ROUTES','{"Pura":"hint","Moko":"find"}');await reach(p,B(10),200);return code(p,B(10),B(15),[B(15)],['hint'])}),
  'practice-5':next('入れ替えた結果：プラならヒント、モコならすぐ夜','上はプラを押した場合で、モコのヒントが出る。下はモコを押した場合で、すぐに夜になり「星が見えた！」と出る。',[say('左のプラをクリック','夜空の右上を見てね！',async p=>{await play(p);await words(p,'どちらかをクリック');await pause(p,4200);await tap(p,-110,-65)}),say('もう一度始めて、右のモコをクリック','星が見えた！',async p=>{await stop(p);await play(p);await words(p,'どちらかをクリック');await pause(p,4200);await tap(p,110,-65)})])},
 condition:{
  'practice-2':fig('condition','星が 2 のとき：下のセリフ「もう少し」','上でプラが「星の数は 2」、下で「もう少し」と言っている。',[say('最初','星の数は 2',async p=>{await start(p);await play(p)}),say('次','もう少し')]),
  'practice-4':next('星を 3 にしたとき：上のセリフ「やった！」','上でプラが「星の数は 3」、下で「やった！」と言っている。',[say('最初','星の数は 3',async p=>{await stop(p);await reach(p,B(14));await edit(p,B(14),'VALUE','3');await play(p)}),say('次','やった！')])},
 choice:{
  'practice-1':fig('choice','最初の画面：二つのボタンから選ぶ','昼の背景の下のほうに、「空を探す」と「丘を探す」のボタンが縦に並んでいる。',say(undefined,'空を探す',async p=>{await start(p);await play(p);await words(p,'空を探す');await pause(p,600)})),
  'practice-2':next('「丘を探す」を押した結果','夜の背景でモコが「丘の星だ！」と言っている。',say(undefined,'丘の星だ！',p=>press(p,'丘を探す'))),
  'practice-4':next('言葉だけを替えた結果：ボタンは変わり、行き先は同じ','上はボタンが「空を見上げる」に変わった画面、下はそれを押した後で、プラが「空の星ですよ！」と言っている。',[say('ボタンの言葉','空を見上げる',async p=>{await stop(p);await reach(p,B(14));await edit(p,B(14),'OPTIONS','{"sky":{"scene":"sky","button":{"text":"空を見上げる"}},"hill":{"scene":"hill","button":{"text":"丘を探す"}}}');await play(p);await words(p,'空を見上げる');await pause(p,600)}),say('押した後','空の星ですよ！',p=>press(p,'空を見上げる'))])},
 memory:{
  'practice-2':fig('memory','「空を探す」を選んだときの三つの言葉','上から順に、プラが「夜になりましたよ」「空の星」「おしまい」と言っている。',[say('1','夜になりましたよ',async p=>{await start(p);await play(p);await press(p,'空を探す')}),say('2','空の星'),say('3','おしまい')]),
  'practice-4':next('route を hill にした結果：同じボタンでも「丘の星」になる','上でプラが「夜になりましたよ」、下で「丘の星」と言っている。',[say('「空を探す」を押す','夜になりましたよ',async p=>{await stop(p);await reach(p,B(18));await edit(p,B(18),'VALUE','hill');await play(p);await press(p,'空を探す')}),say('次','丘の星')])},
 list:{
  'practice-1':fig('list','最初の一組：名前の次にヒント','上でプラが「一番星」、下で「右上を見てくださいね」と言っている。',[say('hint.star','一番星',async p=>{await start(p);await play(p)}),say('hint.clue','右上を見てくださいね')]),
  'practice-4':next('三組にした結果：三番星のヒントまで読む','上でプラが「三番星」、下で「左を見てくださいね」と言っている。',[say('三組目の名前','三番星',async p=>{await stop(p);await reach(p,B(13));await edit(p,B(13),'ITEMS','[{"star":"一番星","clue":"右上を見てくださいね"},{"star":"二番星","clue":"丘の上ですよ"},{"star":"三番星","clue":"左を見てくださいね"}]');await play(p)}),say('三組目のヒント','左を見てくださいね')])},
 reader:{
  'practice-2':fig('reader','待っている間：ふきだしの右下に小さな三角','昼の背景でプラが「読めたら進みましょう」と言い、ふきだしに次へ進む印が出ている。',say(undefined,'読めたら進みましょう',async p=>{await start(p);await play(p);await words(p,'読めたら進みましょう');await pause(p,3500)})),
  'practice-3':next('空を1回クリックした後','上でプラが「夜空を見てくださいね」、下は夜の背景で「星を見つけた！」と言っている。',[say('クリックの後','夜空を見てくださいね',p=>tap(p,120,110)),say('約2秒後','星を見つけた！')]),
  'practice-5':next('書き替えた後：新しい言葉で待つ','昼の背景でプラが「準備ができたら空を押してね」と言い、ふきだしに次へ進む印が出ている。',say(undefined,'準備ができたら',async p=>{await stop(p);await reach(p,B(14));await edit(p,B(14),'SPEC','{"text":"準備ができたら空を押してね","waitFor":"advance"}');await edit(p,B(15),'SECONDS','5');await play(p);await words(p,'準備ができたら');await pause(p,3000)}))},
 move:{
  'practice-1':fig('move','丘を登って、夜になる','上から順に、丘を登り始めたプラ、丘の上へ動いたプラ、夜の背景で「星を見つけた！」と言うプラ。',[async p=>{await start(p);await play(p);await pause(p,500);return shot(p,'歩き始め')},async p=>{await pause(p,2300);return shot(p,'丘の上')},say('夜','星を見つけた！')]),
  'practice-5':next('x を二つとも 95 にした結果：夜になっても同じ位置','上は昼で右の丘の上に着いたプラ、下は夜で同じ位置のプラが「星を見つけた！」と言っている。',[async p=>{await stop(p);await reach(p,B(13));await edit(p,B(13),'SECONDS','1');await edit(p,B(13),'X','95');await reach(p,B(21));await edit(p,B(21),'X','95');await play(p);await p.waitForFunction(()=>vm.runtime.targets.some(t=>t.sprite?.name==='Pura'&&t.x>=94&&t.visible),null,{timeout:15000,polling:30});return shot(p,'昼')},say('夜','星を見つけた！')])},
 signal:{
  'practice-1':fig('signal','jump の結果：モコが上に動いて戻り、次の言葉が出る','上はモコが上へ動いた画面、下は元の位置に戻り、プラが「もどってきましたね！」と言っている画面。',[async p=>{await start(p);await play(p);await p.waitForFunction(()=>vm.runtime.targets.some(t=>t.sprite?.name==='Moko'&&t.visible&&t.y>-35),null,{timeout:20000,polling:20});return shot(p,'合図を受け取ったモコ')},say('動き終わった後','もどってきましたね！')]),
  'practice-4':next('step にした結果：モコが左へ動いて戻る','上はモコが左へ寄った画面、下は元の位置に戻り、プラが「もどってきましたね！」と言っている画面。',[async p=>{await stop(p);await reach(p,B(15));await edit(p,B(15),'MESSAGE','step');await play(p);await p.waitForFunction(()=>vm.runtime.targets.some(t=>t.sprite?.name==='Moko'&&t.visible&&t.x<85),null,{timeout:20000,polling:20});return shot(p,'合図を受け取ったモコ')},say('動き終わった後','もどってきましたね！')]),
  'practice-5':next('Moko をダブルクリックした後：コードと実行画面が並ぶ','上は、左の一覧で Moko が赤い枠で囲まれ、コードに jump と step を受け取る二つのまとまりがある画面。下は実行画面で、緑の旗が赤い枠で囲まれている。',[async p=>{await stop(p);const m=p.locator('[class*=sprite-selector-item]:visible').filter({hasText:'Moko'}).first();await m.dblclick();await pause(p,2500);await away(p);return {label:'左：一覧とコード',clip:[{x:0,y:48,width:500,height:290}],marks:[m],text:['jump','step','を受け取ったとき']}},async p=>{const r=await rect(p);return {label:'右：実行画面',clip:[{...r,x:r.x-4,y:r.y-44,height:r.height+48}],marks:[flag(p)]}}])},
 faces:{
  'practice-1':fig('faces','最初の並び：驚いたモコが手前、2秒後に笑う','上は驚いた顔のモコがプラの手前にいる画面、下は笑った顔に替わった画面。',[async p=>{await start(p);await play(p);await pause(p,1300);return shot(p,'最初')},async p=>{await pause(p,1900);return shot(p,'2秒後')}]),
  'practice-3':next('重なりを back にした結果：プラが手前','プラが手前に、驚いた顔のモコがその後ろに見える。',async p=>{await pause(p,1500);await reach(p,B(16));await edit(p,B(16),'LAYER','back');await play(p);await pause(p,1300);return shot(p)}),
  'practice-5':next('顔を入れ替えた結果：先に笑い、後から驚く','上はプラの後ろで笑うモコ、下は2秒後に驚いた顔になったモコ。',[async p=>{await stop(p);await edit(p,B(17),'SKIN','Happy');await edit(p,B(19),'SKIN','Wow');await play(p);await pause(p,1300);return shot(p,'最初')},async p=>{await pause(p,1900);return shot(p,'2秒後')}])},
 ending:{
  'practice-1':fig('ending','表紙と、終わりのカード','上は題名「練習作品」の表紙、下は「おしまい」のカードが出た画面。',[async p=>{await start(p);await cover(p);await words(p,'練習作品');return top(p,'表紙')},say('最後のセリフの後','次へ',play)]),
  'practice-3':next('題名を替えた後：背景の Day はそのまま','「表紙に出す題名と作者」の欄が {"title":"プラと星の丘"} になり、赤い枠で囲まれている。すぐ上の「表紙」は Day のまま。',async p=>{await pause(p,3500);await reach(p,B(7));await edit(p,B(7),'VALUE','{"title":"プラと星の丘"}');return code(p,B(6),B(8),[B(7)],['プラと星の丘'])}),
  'practice-5':next('両方を替えた結果','上は題名「プラと星の丘」の表紙、下は「また会おうね」のカードが出た画面。',[async p=>{await edit(p,B(8),'VALUE','{"card":{"title":"また会おうね","seconds":5},"returnToTitle":true}');await cover(p);await words(p,'プラと星の丘');return top(p,'新しい表紙')},say('約5秒見えるカード','また会おうね',play)])},
 language:{
  'practice-1':fig('language','最初に読む言葉を選ぶ画面','昼の背景に「日本語」と「English」のボタンが出ている。',say(undefined,'English',async p=>{await start(p);await play(p);await words(p,'English');await pause(p,600)})),
  'practice-3':next('「日本語」を選んだ結果：セリフが「一番星ですよ！」に変わった','夜の背景でプラが「一番星ですよ！」と言っている。',say(undefined,'一番星ですよ！',async p=>{await stop(p);await reach(p,B(14));await edit(p,B(14),'TEXT','一番星ですよ！');await play(p);await press(p,'日本語')})),
  'practice-5':next('「English」を選んだ結果：英語だけが出る','夜の背景でプラが「The first star!」と言っている。',say(undefined,'The first star!',async p=>{await stop(p);await reach(p,B(19));await edit(p,B(19),'TEXT','The first star!');await edit(p,B(19),'SECONDS','6');await play(p);await press(p,'English')}))},
 finale:{
  'practice-2':fig('finale','「空を見上げる」を選んだ結果','上は「空を見上げる」と「丘に登る」のボタンが出た画面、下は夜の背景でプラが「一番星を見つけましたよ！」と言っている画面。',[say('空を1回押すとボタンが出る','空を見上げる',async p=>{await start(p);await play(p);await words(p,'読めたら空を押してくださいね');await pause(p,2500);await tap(p,120,110);await words(p,'空を見上げる');await pause(p,600)}),say('「空を見上げる」を押した後','一番星を見つけましたよ！',p=>press(p,'空を見上げる'))]),
  'practice-7':next('書き替えた二つの結末','上は空の結末でプラが「雲の上から、おやすみ！」、下は丘の結末でモコが「明日もここで会おう！」と言っている。',[say('空を見上げる','雲の上から、おやすみ！',async p=>{await stop(p);await reach(p,B(20));await edit(p,B(20),'TEXT','雲の上から、おやすみ！');await reach(p,B(25));await edit(p,B(25),'TEXT','明日もここで会おう！');await play(p);await words(p,'読めたら空を押してくださいね');await pause(p,2500);await tap(p,120,110);await press(p,'空を見上げる')}),say('丘に登る','明日もここで会おう！',async p=>{await stop(p);await play(p);await words(p,'読めたら空を押してくださいね');await pause(p,2500);await tap(p,120,110);await press(p,'丘に登る')})]),
  'practice-8':next('保存の画面：別の名前を付ける','「プロジェクトを保存」の画面。名前の欄に「わたしの紙芝居」と入り、赤い枠で囲まれている。保存先は「SB3 ファイル」が選ばれている。',async p=>{await stop(p);await p.getByText(t('ファイル'),{exact:true}).first().click();await pause(p,600);await p.getByRole('button',{name:new RegExp('^'+t('プロジェクトを保存'))}).first().click();await pause(p,900);const d=p.locator('dialog[open],.ReactModal__Content').last(),i=d.locator('input:not([type=radio])').first();await i.fill(t('わたしの紙芝居'));return {clip:[d],pad:-4,marks:[i,d.getByText(t('SB3 ファイル')).first()],text:['わたしの紙芝居','SB3 ファイル']}})},
};

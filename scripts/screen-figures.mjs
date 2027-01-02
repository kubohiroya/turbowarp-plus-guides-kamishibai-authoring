// SPDX-License-Identifier: MPL-2.0
// 「画面を操作した後」の図の定義。写すのは scripts/render-screen-figures.mjs。
// 練習作品（first-story.sb3）を、会話の順に実際に操作する。
import assert from 'node:assert/strict';
const parent=(p,id)=>p.evaluate(id=>vm.runtime.targets[0].blocks._blocks[id].parent,id);
const B=n=>'dsl4SourceBlock'+n,DAY=B(10),SHOW=B(11),SAY=B(12),GOTO=B(13),GREET=B(9),FIND=B(14),NIGHT_SAY=B(17);
const wide={width:1800,height:1300},first='docs/work/first-story.sb3';
const at=(p,id)=>p.evaluate(id=>{const g=document.querySelector(`.blocklyBlockCanvas g[data-id="${id}"]`),q=[...g.children].find(c=>c.localName==='path').getBoundingClientRect();return {x:q.x,y:q.y,width:q.width,height:q.height}},id);
/** ブロックと、その引数を全部含む範囲。引数は右側に出ることがある。中に入ったブロックと次のブロックは含めない。 */
const full=(p,id)=>p.evaluate(id=>{const all=vm.runtime.targets[0].blocks._blocks,ids=[id],q=Object.entries(all[id].inputs).filter(([k])=>!k.startsWith('SUBSTACK')).flatMap(([,i])=>[i.block,i.shadow]);ids.push(...q.filter(Boolean));const r=ids.map(i=>document.querySelector(`.blocklyBlockCanvas g[data-id="${i}"]`)).filter(Boolean).map(g=>[...g.children].find(c=>c.localName==='path').getBoundingClientRect()),x=Math.min(...r.map(b=>b.left)),y=Math.min(...r.map(b=>b.top));return {x,y,width:Math.max(...r.map(b=>b.right))-x,height:Math.max(...r.map(b=>b.bottom))-y}},id);
const drag=async(p,id,to,edge=6,grab=60)=>{const a=await at(p,id),b=await at(p,to);await p.mouse.move(a.x+grab,a.y+(grab<20?20:8));await p.mouse.down();await p.mouse.move(a.x+grab+18,a.y-20,{steps:5});await p.mouse.move(b.x+grab,b.y+b.height+edge+(grab<20?12:0),{steps:20});await p.waitForTimeout(300);await p.mouse.up();await p.waitForTimeout(500);await p.mouse.move(1500,820);await p.waitForTimeout(900)};
const field=async(p,id,part)=>{const t=await p.evaluate(([id,part])=>{const g=document.querySelector(`.blocklyBlockCanvas g[data-id="${id}"]`),r=[...g.querySelectorAll('text')].find(t=>t.textContent.replaceAll('\u00a0',' ').includes(part)).getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+8}},[id,part]);await p.mouse.click(t.x,t.y);await p.waitForTimeout(1000)};
// 公式の一覧にある拡張には確認の画面が出ないので、出たときだけ答える。
const start=async(p,t)=>{const b=p.getByText(t('すべて有効にして実行'));if(await b.count())await b.click();await p.waitForTimeout(5000)};
const hint='夜になったら、空の右上を見てくださいね！',answer='右上にピンクの星、見つけた！';
const connect=async p=>{await drag(p,SHOW,DAY);await drag(p,SAY,SHOW)};
const write=async(p,t)=>{await field(p,SAY,t('ここに'));await p.keyboard.press('ControlOrMeta+A');await p.keyboard.type(t(hint));await p.keyboard.press('Enter');await p.waitForTimeout(600)};
const panel=(p,name)=>p.locator(`[title="${name}"]:visible,[aria-label="${name}"]:visible`).last().click().then(()=>p.waitForTimeout(2000));
const costume=(p,name)=>p.locator('[class*=sprite-selector-item]:visible').filter({hasText:name}).first();
const editor=p=>p.locator('canvas[class*=paper-canvas]:visible').first();
const paint=async p=>{const c=await editor(p).boundingBox();await p.mouse.click(c.x+c.width/2+150,c.y+c.height/2-110);await p.waitForTimeout(500);await p.locator('[class*=color-button_color-button_]:visible').first().click();await p.waitForTimeout(700);const i=p.locator('input:visible').filter({visible:true});for(let n=0;n<await i.count();n++)if(/^#[0-9a-f]{6}$/i.test(await i.nth(n).inputValue())){await i.nth(n).fill('#ff8fc8');await i.nth(n).press('Enter')}await p.waitForTimeout(500);await p.mouse.click(700,870);await p.waitForTimeout(2000)};
/** ステージ全体（操作ボタンの行を含む）。 */
const stage=async p=>{const c=await p.evaluate(()=>{const r=vm.runtime.renderer.canvas.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height}});return {x:c.x-4,y:c.y-46,width:c.width+8,height:c.height+50}};
const flag=(p,t)=>p.locator(`[title="${t('実行')}"]:visible,[aria-label="${t('実行')}"]:visible`).first();
const begin=(p,t)=>p.locator(`[title="${t('紙芝居を始める')}"]:visible,[aria-label="${t('紙芝居を始める')}"]:visible`).first();
const play=async(p,t)=>{await flag(p,t).click();await p.waitForTimeout(1500);const r=await begin(p,t).boundingBox();await p.mouse.move(r.x+r.width/2,r.y+r.height/2);await p.waitForTimeout(200);await p.mouse.down();await p.waitForTimeout(150);await p.mouse.up()};
const scroll=async(p,dy)=>{await p.mouse.move(900,650);await p.mouse.wheel(0,dy);await p.waitForTimeout(800)};
const join=async p=>{await drag(p,FIND,GREET,24);await drag(p,GOTO,SAY)};
export const screens={
 'kamishibai-authoring-plan':{
  // 一覧を読めないときに出る確認の画面を写す。
  trust:{open:first,before:p=>p.route('**/extensions-v1.json',r=>r.abort()),caption:'拡張の確認：名前・製作者を見てから決める',alt:'「確認: この作品は機能拡張を使います」の画面。拡張の名前と製作者が赤い枠で囲まれ、下に「実行しない」「機能拡張を個別に確認」「すべて有効にして実行」のボタンがある。',
   async steps(p,t){const d=p.locator('.ReactModal__Content').last();return {clip:[d],marks:[d.getByText('Kamishibai DSL 4.0 Runtime').first(),d.getByText(new RegExp('^'+t('製作者'))).first()],text:['この作品は機能拡張を使います','製作者','すべて有効にして実行']}}},
  'practice-2':{open:first,viewport:wide,caption:'準備ができた画面：「シーン greet」の中に「背景を Day にする」',alt:'上に「紙芝居の設定」のかたまり、下に紫の「シーン greet」。その中の青い「背景を Day にする」が赤い枠で囲まれている。',
   async steps(p,t){await start(p,t);return {clip:await Promise.all([1,2,3,4,5,6,7].map(n=>full(p,B(n))).concat(at(p,GREET),full(p,DAY))),pad:8,marks:[await full(p,DAY)],text:['紙芝居の設定','greet','Day']}}}},
 'kamishibai-authoring-scene':{
  'practice-0':{open:first,viewport:wide,caption:'Day のすぐ下につないだ後：紫の枠が広がる',alt:'紫の「シーン greet」の枠の内側で、「背景を Day にする」のすぐ下に「登場人物 Pura を…」がつながり、赤い枠で囲まれている。',
   async steps(p,t){await start(p,t);await drag(p,SHOW,DAY);return {clip:[await at(p,GREET),await full(p,SHOW),...await parent(p,SAY)===SHOW?[await full(p,SAY)]:[]],pad:8,marks:[await full(p,SHOW)],text:['greet','PuraIdle']}}},
  'practice-1':{caption:'セリフもつないだ後：背景 → 登場 → セリフの順',alt:'紫の枠の中に、背景、登場、セリフの三つのブロックが縦につながっている。セリフのブロックが赤い枠で囲まれている。',
   async steps(p,t){await drag(p,SAY,SHOW);return {clip:[await at(p,GREET),await full(p,SHOW),...await parent(p,SAY)===SHOW?[await full(p,SAY)]:[]],pad:8,marks:[await full(p,SAY)],text:['greet','ここにセリフを書く']}}},
  'practice-2':{caption:'書き替えた後：長い文は、ブロックの中では途中まで見える',alt:'セリフのブロックの白い欄が「夜になったら、空の右上を見て…」に変わり、赤い枠で囲まれている。',
   async steps(p,t){await write(p,t);return {clip:[await at(p,GREET),await full(p,SHOW),...await parent(p,SAY)===SHOW?[await full(p,SAY)]:[]],pad:8,marks:[await full(p,SAY)],text:['夜になったら']}}},
  play:{caption:'緑の旗を押し、次に「紙芝居を始める」を押す',alt:'実行画面。左上の緑の旗と、題名の下の「紙芝居を始める」が赤い枠で囲まれている。',
   async steps(p,t){return {clip:[await stage(p)],marks:[flag(p,t),begin(p,t)],text:['紙芝居を始める']}}},
  'practice-3':{caption:'再生した結果：昼の空でプラがヒントを言う',alt:'昼の背景にプラが立ち、「夜になったら、空の右上を見てくださいね！」と言っている。',
   async steps(p,t){await play(p,t);await p.waitForTimeout(1500);return {clip:[await stage(p)],wait:100,text:[hint]}}}},
 'kamishibai-authoring-assets':{
  'practice-0':{open:first,viewport:{...wide,height:900},caption:'「背景画像」で Night を選んだ画面：右上に黄色い星',alt:'背景の一覧で Night が選ばれ、赤い枠で囲まれている。右の絵は夜空で、右上に黄色い星がある。',
   async steps(p,t){await start(p,t);await panel(p,t('背景画像'));await costume(p,'Night').click();await p.waitForTimeout(1500);const c=await editor(p).boundingBox();return {clip:[costume(p,'Day'),{x:c.x,y:c.y,width:c.width*.72,height:c.height}],marks:[costume(p,'Night')],text:['Night','Day']}}},
  'practice-1':{caption:'星をクリックし、「塗りつぶし」で色を変えた後',alt:'「塗りつぶし」の色がピンクになり、赤い枠で囲まれている。右の絵の星もピンクに変わっている。',
   async steps(p,t){await paint(p);const c=await editor(p).boundingBox();return {clip:[{...await costume(p,'Day').boundingBox(),y:c.y-70,height:10},p.getByText(t('塗りつぶし'),{exact:true}).first(),p.locator('[class*=color-button_color-button_]:visible').first(),{x:c.x,y:c.y,width:c.width*.72,height:c.height}],pad:4,marks:[p.locator('[class*=color-button_color-button_]:visible').first()],text:['塗りつぶし']}}},
  'practice-2':{caption:'Day と Night を選び比べる：星があるのは夜だけ',alt:'上は Day を選んだ画面で、昼の空に太陽がある。下は Night を選んだ画面で、夜空にピンクの星がある。',
   steps:['Day','Night'].map(name=>async(p,t)=>{await p.keyboard.press('Escape');await p.mouse.click(700,870);await costume(p,name).click();await p.waitForTimeout(1500);const c=await editor(p).boundingBox();return {label:name+' を選んだとき',clip:[{x:c.x+c.width/2-270,y:c.y+c.height/2-205,width:540,height:410}]}})}},
 'kamishibai-authoring-navigate':{
  'practice-2':{open:first,viewport:wide,caption:'「シーン find へ移る」は、greet の枠の中のいちばん下',alt:'「シーン greet」の枠の中で、セリフのブロックのすぐ下にオレンジの「シーン find へ移る」がつながり、赤い枠で囲まれている。',
   async steps(p,t){await start(p,t);await connect(p);await write(p,t);await drag(p,GOTO,SAY);assert.equal(await parent(p,GOTO),SAY);return {clip:[await at(p,GREET),await full(p,SHOW),...await parent(p,SAY)===SHOW?[await full(p,SAY)]:[]],pad:8,marks:[await full(p,GOTO)],text:['へ移る','find']}}},
  'practice-0':{caption:'つないだ後：二つの紫の枠の左端がそろう',alt:'紫の「シーン greet」の枠の下に、「シーン find」の枠が縦につながり、左端がそろっている。find の枠が赤い枠で囲まれている。',
   async steps(p,t){await drag(p,FIND,GREET,13);assert.equal(await parent(p,FIND),GREET);return {clip:[await at(p,GREET),await at(p,FIND),await full(p,SAY),await full(p,NIGHT_SAY)],pad:8,marks:[await at(p,FIND)],text:['greet','find','Night']}}},
  'night-line':{caption:'「テキストを編集」の画面で、文を書き直したところ',alt:'「テキストを編集」の画面。文の欄に「右上にピンクの星、見つけた！」と書かれている。右下の「保存」が赤い枠で囲まれている。',
   async steps(p,t){await field(p,NIGHT_SAY,t('星を見つけた'));const d=p.locator('.ReactModal__Content:visible,dialog[open]').last();await d.locator('textarea').first().fill(t(answer));return {clip:[d],marks:[d.getByRole('button',{name:t('保存')}).last()],text:['テキストを編集',answer,'保存']}}},
  'save-night-line':{caption:'保存した後：白い欄に新しい言葉が見える',alt:'「シーン find」の中のセリフの欄が「右上にピンクの星、見つけ…」に変わり、赤い枠で囲まれている。',
   async steps(p,t){await p.locator('.ReactModal__Content:visible,dialog[open]').last().getByRole('button',{name:t('保存')}).last().click();await p.mouse.move(1500,820);await p.waitForTimeout(900);return {clip:[await at(p,FIND),await full(p,B(16)),await full(p,NIGHT_SAY)],pad:8,marks:[await full(p,NIGHT_SAY)],text:['右上に']}}},
  'practice-3':{caption:'昼のヒントのあと、自分で塗った星の夜になる',alt:'上は昼の場面で、プラがヒントを言う。下は夜の場面で、右上にピンクの星があり、プラが「右上にピンクの星、見つけた！」と言う。',
   steps:[async(p,t)=>{await panel(p,t('背景画像'));await costume(p,'Night').click();await p.waitForTimeout(1500);await paint(p);await p.keyboard.press('Escape');await panel(p,t('自由配置'));await play(p,t);await p.waitForTimeout(1500);return {label:'昼',clip:[await stage(p)],wait:100,text:[hint]}},async(p,t)=>{await p.waitForTimeout(5200);return {label:'5秒後、夜',clip:[await stage(p)],wait:100,text:[answer]}}]}},
 'kamishibai-authoring-guide':{
  'practice-2':{open:'docs/work/guide-example.sb3',caption:'a のかたまりをクリックした結果：検索欄を指す案内が出る',alt:'画面の上の検索欄が枠で囲まれ、すぐ下に「エディタ上部の作品全体からのキーワード検索欄をクリックしてください。」という案内が出ている。',
   async steps(p,t){const b=p.getByText(t('すべて有効にして実行'));if(await b.count())await b.click();await p.waitForTimeout(4000);await p.evaluate(()=>vm.runtime.startHats('event_whenkeypressed',{KEY_OPTION:'a'}));await p.waitForTimeout(2000);return {clip:[{x:0,y:0,width:900,height:480}],marks:[p.getByPlaceholder(t('検索')).first()],text:['クリックしてください']}}}},
 'kamishibai-authoring-finish':{
  'practice-0':{open:true,caption:'保存の画面：名前に「ぼくの星」、保存先は「SB3 ファイル」',alt:'「プロジェクトを保存」の画面。名前の欄に「ぼくの星」と入り、赤い枠で囲まれている。保存先は「SB3 ファイル」が選ばれている。',
   async steps(p,t){await p.getByText(t('ファイル'),{exact:true}).first().click();await p.waitForTimeout(600);await p.getByRole('button',{name:new RegExp('^'+t('プロジェクトを保存'))}).first().click();await p.waitForTimeout(800);const d=p.locator('dialog[open],.ReactModal__Content').last(),i=d.locator('input:not([type=radio])').first();await i.fill(t('ぼくの星'));return {clip:[d],marks:[i,d.getByText(t('SB3 ファイル')).first()],text:['ぼくの星','SB3 ファイル','保存先を選ぶ']}}},
  'open-run-view':{open:true,caption:'「▾」を押して出るメニュー：「引出しで表示」を選ぶ',alt:'「実行画面を開く」の右端の「▾」と、メニューの「引出しで表示」が赤い枠で囲まれている。',
   async steps(p,t){const a=p.getByText('▾',{exact:true}).first();await a.click();await p.waitForTimeout(700);const m=p.getByRole('menuitem',{name:t('引出しで表示')});return {clip:[p.getByText(t('実行画面を開く'),{exact:true}).first(),a,p.getByText(t('別ウィンドウで表示')).last(),p.getByText(t('テスト実行画面を開く')).last()],pad:14,marks:[a,m],text:['引出しで表示','別ウィンドウで表示']}}}},
};

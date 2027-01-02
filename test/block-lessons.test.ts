// SPDX-License-Identifier: MPL-2.0
import {speechFigures} from '../scripts/lesson-dsl.ts';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {unzipSync, strFromU8} from 'fflate';
import YAML from 'yaml';
import {readBlockLessons} from '../scripts/block-lessons.ts';
import {projectRoot as root} from '../scripts/app-dependency.ts';

const app = '../node_modules/@kubohiroya/turbowarp-kamishibai-app/';
const {createDsl4ProductionSourceFrontend} = await import(app + 'dist/builder/index.js');
const {createDsl4RuntimeController} = await import(app + 'dist/dsl4/runtime-controller.js');
const {createRuntimeExpressionComposition} = await import('@kubohiroya/turbowarp-runtime-expression/composition');
const {extractDsl4BlockSourcesFromProject} = await import(app + 'dist/dsl4/turbowarp-yaml-json-block-source.js');
const {createDsl4BlockSourceGraph} = await import(app + 'dist/dsl4/block-source-export.js');
const {createDsl4SourceGraphFrontend} = await import(app + 'dist/dsl4/source-graph-frontend.js');
const schema = JSON.parse(await readFile(new URL(app + 'schema/dsl-4.schema.json', import.meta.url), 'utf8'));
const frontend = createDsl4SourceGraphFrontend(createDsl4ProductionSourceFrontend(schema, {
    narrativeControlEnabled: true, actionMacrosEnabled: true
}));
const docs = root + '/docs/blocks/';
const read = (file: string) => readFile(docs + file, 'utf8');
const manifest = JSON.parse(await read('manifest.json'));
const guides = YAML.parse(await readFile(root + '/story/blocks/practice.yml', 'utf8'));
const sha = (bytes: Uint8Array | string) => createHash('sha256').update(bytes).digest('hex');

test('nineteen block lessons pair a play-only conversation with the matching editable exercise', async () => {
    const catalog = await read('index.html');
    const lessons = await readBlockLessons(root);
    assert.equal(lessons.length, 19);
    assert.equal(manifest.talks.length, 19);
    assert.equal(manifest.practice.length, 21);
    const signatures = new Set<string>();
    for (const [i, lesson] of lessons.entries()) {
        const {id, source} = lesson;
        const talk = manifest.talks[i];
        assert.equal(talk.id, id);
        assert.equal(talk.sourceSha256, sha(source));
        assert.ok(catalog.includes(`href="${id}.html">第${i + 7}単元`));
        const page = await read(id + '.html');
        const exercise = id === 'pose' ? 'manual.sb3' : id + '.sb3';
        const links = [...page.matchAll(/data-project="([^"]+)"(?: data-tutorial="([^"]+)")? href="([^"]+)"/g)];
        assert.match(page, /<small>再生専用<\/small>/);
        const expected = [[exercise, 'edit', talk.filename], [talk.filename, 'play'], [exercise, 'edit']];
        if (id === 'pose') expected.push(['pose.sb3', 'view']);
        if (id === 'include') expected.push(['split.sb3', 'view']);
        assert.equal(links.length, expected.length, id);
        for (const [j, [, project, tutorial, href]] of links.entries()) {
            const [file, mode, paired] = expected[j];
            const params = new URL(href.replaceAll('&amp;', '&')).searchParams;
            const root = 'https://kubohiroya.github.io/turbowarp-plus-guides-kamishibai-authoring/blocks/';
            assert.equal(project, file);
            assert.equal(tutorial, paired);
            assert.equal(params.get('mode'), mode);
            assert.equal(params.get('project_url'), root + file);
            assert.equal(params.get('tutorial_url'), paired ? root + paired : null);
            assert.equal(params.get('autoplay'), mode === 'play' ? '1' : null);
        }
        const data = await readFile(docs + talk.filename);
        assert.equal(sha(data), talk.sha256);
        const archive = unzipSync(data);
        const project = JSON.parse(strFromU8(archive['project.json']));
        const component = project.extensionStorage.kubohiroyakamishibai4.components.kubohiroyakamishibairuntime4;
        assert.equal(component.sourceDocuments.files[id + '.k4.yml'].source, source);
        assert.equal(component.application.startup, 'story');
        assert.equal(component.artifact.controlProfile, 'tutorial');
        const practiceTitle = lesson.manifest.sections[2].title;
        assert.equal(practiceTitle, '練習作品を変えてみよう');
        // Link numbers are not shown on the exercise, so the conversation calls it by name.
        assert.doesNotMatch(source, /[①②③]/);
        const practice = JSON.parse(strFromU8(unzipSync(await readFile(docs + exercise))['project.json']));
        const title = JSON.parse((Object.values(practice.targets[0].blocks) as any[]).find(b => b.opcode.endsWith('__titleScreen')).inputs.VALUE[1][1]);
        assert.deepEqual(title, {title: '練習作品', subtitle: lesson.document.variables.title});
        assert.ok(page.includes('<h2>' + practiceTitle + '</h2>'));
        const {panels, project: signature} = JSON.parse(strFromU8(archive['tw-plus/workspace.json'])).slices.workspace;
        assert.ok(!signatures.has(signature), id + ' shares another lesson’s saved layout');
        signatures.add(signature);
        assert.ok(page.includes(guides[id].intro));
        assert.match(page.split('<details>')[0], /実行画面を開く.*▾.*引出しで表示/);
        assert.match(page.split('<section id="check">')[1], /保存したSB3を開き直して.*実行画面を開く.*▾.*引出しで表示.*緑の旗を押し/s);
        assert.match(page.split('<details>')[0], /表紙が出たら、緑色の「紙芝居を始める」/);
        assert.doesNotMatch(page, /すぐ下の余白を1回/);
        assert.ok(panels['lesson-practice'].stage);
        assert.ok(panels['tw-plus-stage-display']);
        const dialogue = Array.from(page.matchAll(/<div class="line (\w+)">\s*<img [^>]*><p>(.*?)<\/p><\/div>/gs),
            ([, actor, html]) => {
                // Compare the actual speech, excluding only the separately rendered glossary notes.
                const line = /^<span class="term-line" id="([^"]+)">(.*?)<\/span>((?:<small class="term-note"><b>[^<]+<\/b>[^<]+<\/small>)*)$/s.exec(html);
                assert.ok(line, id + ': missing speech anchor or invalid annotation');
                assert.ok(line[1].startsWith('block-' + id + '--'));
                const text = line[2].replaceAll(/<dfn data-glossary id="[^"]+">|<\/dfn>|<a class="term" data-glossary [^>]+>|<\/a>/g, '').replaceAll('<br>', '\n');
                return {actor, text};
            });
        const expectedDialogue = lesson.manifest.sections.flatMap(section => section.steps.map(({actor, text}) => ({
            actor,
            text: text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
        })));
        assert.deepEqual(dialogue, expectedDialogue, id + ': dialogue must follow the playback script');
    }
});

async function practice(id: string) {
    const data = await readFile(docs + id + '.sb3');
    assert.equal(sha(data), manifest.practice.find(item => item.id === id).sha256);
    const project = JSON.parse(strFromU8(unzipSync(data)['project.json']));
    const blocks = Object.values(project.targets[0].blocks) as any[];
    const by = (opcode: string) => blocks.filter(b => b.opcode.endsWith('__' + opcode));
    // Exercise the authored blocks after each edit. Only physical inputs and display ports are simulated.
    async function play(touch = 'Pura') {
        const graph = await createDsl4BlockSourceGraph(extractDsl4BlockSourcesFromProject(project));
        const parsed = frontend.parse(graph, {project, featureFlags: {dsl4Runtime: true, dsl4SourceIncludes: true},
            maxComposedSourceBytes: graph.limits.maxTotalSourceBytes});
        assert.ok(parsed.ok, JSON.stringify(parsed.diagnostics));
        const lines: string[] = [], poses: string[] = [];
        const events: {command: string, args: any}[] = [];
        const record = (command: string) => (args: unknown) => { events.push({command, args}); };
        const evaluator = createRuntimeExpressionComposition();
        const controller = createDsl4RuntimeController({storyDocument: parsed.storyDocument,
            evaluateCondition: (expression, vars) => evaluator.evaluateCondition(expression, vars),
            narrativeControlEnabled: true, speechAdvanceTypewriterEnabled: true,
            broadcastMessageAndWaitEnabled: true, presentationEffectsEnabled: true, port: {
                ...Object.fromEntries(['moveTo', 'transition', 'bgm', 'sound', 'stopBgm', 'animate',
                    'broadcastMessageAndWait', 'setLayer', 'setSkin', 'wait'].map(command => [command, record(command)])),
                stage() {}, show() {}, hide() {},
                say(value: any) { record('say')(value); lines.push(value.text); },
                choiceButtonInput(value: any) { record('choice')(value); return touch; },
                touchInputToChangeScene() { return touch; },
                waitForPose(value: any) { poses.push(value.pose); }
            }});
        try {
            const result = await controller.start();
            assert.equal(result.status, 'finished', result.error?.message);
            return {lines, poses, events, story: parsed.storyDocument};
        } finally {
            evaluator.releaseAll();
        }
    }
    return {project, by, play};
}

test('the practice works draw both characters as SVG at the size their scripts expect', async () => {
    const sizes: Record<string, number[]> = {Pura: [328, 300], Moko: [82, 75]};
    for (const {id} of manifest.practice) {
        for (const target of (await practice(id)).project.targets.filter((t: any) => t.name in sizes)) {
            for (const costume of target.costumes) {
                assert.equal(costume.dataFormat, 'svg', id);
                assert.deepEqual([costume.rotationCenterX, costume.rotationCenterY], sizes[target.name], id);
            }
        }
    }
});

test('every practice work opens with one settings hat, actors included, right above the story', async () => {
    for (const {id} of manifest.practice) {
        const blocks = (await practice(id)).project.targets[0].blocks;
        const chain = (key: string) => {
            const names: string[] = [];
            for (let next = blocks[key].next; next; next = blocks[next].next) names.push(blocks[next].opcode.split('__').at(-1));
            return names;
        };
        const hats = Object.keys(blocks).filter(key => blocks[key].opcode.endsWith('__kamishibaiConfig'));
        assert.equal(hats.length, 1, id);
        const settings = chain(hats[0]);
        assert.ok(settings.includes('actor') && settings.includes('titleScreen'), id);
        assert.ok(!chain('dsl4SourceHat').some(name => ['actor', 'asset', 'cover', 'titleScreen', 'ending'].includes(name)), id);
        const story = blocks.dsl4SourceHat;
        assert.deepEqual([blocks[hats[0]].x, blocks[hats[0]].y, story.x], [0, 0, 0], id);
        // A row is under 57 units high. The gap keeps the hats apart without pushing the story off the screen.
        const gap = story.y - 57 * (settings.length + 1);
        assert.ok(gap > 40 && gap < 100, id);
    }
});

test('settings apply just by being there, but a split script must be included by name', async () => {
    const {project, by, play} = await practice('include');
    by('titleScreen')[0].inputs.VALUE[1][1] = guides.include.samples[0].value;
    by('sayText')[1].inputs.TEXT[1][1] = '金色の一番星ですよ！';
    const {lines, story} = await play();
    assert.equal(story.titleScreen.title, '星をさがしに');
    assert.deepEqual(lines, ['夜になったら右上を見てくださいね！', '金色の一番星ですよ！', 'また明日ね！']);
    // A name on the settings hat does not tie it to the script of the same name.
    const settings = by('kamishibaiConfig')[0];
    settings.inputs.LABEL[1][1] = 'night.k4.yml';
    assert.equal((await play()).story.titleScreen.title, '星をさがしに');
    const include = by('includeBlocks')[0];
    include.inputs.LABEL[1][1] = 'sky.k4.yml';
    await assert.rejects(play(), /includeBlocks label is empty or missing/);
    const blocks = project.targets[0].blocks;
    blocks.dsl4SourceHat.next = include.next;
    blocks[include.next].parent = 'dsl4SourceHat';
    for (const key of Object.keys(blocks)) if (blocks[key] === include) delete blocks[key];
    await assert.rejects(play(), /Unknown reference/);
});

test('splitting off one more script keeps the story, and the names must match', async () => {
    const whole = await practice('include'), split = await practice('split');
    const hats = (work: typeof split) => work.by('kamishibai').map(hat => hat.inputs.LABEL[1][1]);
    assert.deepEqual(hats(whole).sort(), ['', 'night.k4.yml']);
    assert.deepEqual(hats(split).sort(), ['', 'end.k4.yml', 'night.k4.yml']);
    assert.deepEqual(split.by('includeBlocks').map(b => b.inputs.LABEL[1][1]).sort(), ['end.k4.yml', 'night.k4.yml']);
    assert.deepEqual((await split.play()).lines, (await whole.play()).lines);
    split.by('includeBlocks').find(b => b.inputs.LABEL[1][1] === 'end.k4.yml')!.inputs.LABEL[1][1] = 'ennd.k4.yml';
    await assert.rejects(split.play());
    // The lesson quotes the App: its palette order and the message shown when the names differ.
    const app = await readFile(root + '/node_modules/@kubohiroya/turbowarp-kamishibai-app/dist/dsl4/platform/runtime-error-remedies.js', 'utf8');
    const {document} = (await readBlockLessons(root)).find(lesson => lesson.id === 'include')!;
    const quoted = JSON.stringify(document).match(/『([^』]+)』/)![1];
    assert.ok(app.includes(quoted), quoted);
    assert.ok(guides.include.tip.includes(quoted));
    const palette = await readFile(root + '/node_modules/@kubohiroya/turbowarp-kamishibai-app/dist/dsl4/block-palette-i18n.js', 'utf8');
    for (const label of ['紙芝居 [VERSION] [LABEL]', '紙芝居の設定 [DOCUMENT]', 'ブロックを取り込む [LABEL]', 'シーン [SCENE]']) assert.ok(palette.includes(label), label);
});

test('an included scene can be edited independently and a macro takes a different argument at each call', async () => {
    const split = await practice('include');
    assert.equal(split.by('includeBlocks')[0].inputs.LABEL[1][1], 'night.k4.yml');
    split.by('sayText')[1].inputs.TEXT[1][1] = '金色の一番星ですよ！';
    assert.deepEqual((await split.play()).lines, ['夜になったら右上を見てくださいね！', '金色の一番星ですよ！', 'また明日ね！']);
    const macro = await practice('macro');
    macro.by('includeMacro')[1].inputs.ARGS[1][1] = guides.macro.samples[0].value;
    macro.by('macro')[0].inputs.VALUE[1][1] = guides.macro.samples[1].value;
    assert.deepEqual((await macro.play()).lines, ['空を見てくださいね！', '一番星ですよ！']);
});

test('initial score, increment, loop count and final total follow the learner edits', async () => {
    const score = await practice('variable');
    score.by('setVariable')[0].inputs.VALUE[1][1] = '5';
    score.by('changeVariable')[0].inputs.BY[1][1] = '2';
    assert.deepEqual((await score.play()).lines, ['いまは 5 点。', '星を見つけた！ 7 点！']);
    const loop = await practice('repeat');
    assert.deepEqual((await loop.play()).lines, ['きらり！ 1 点！', 'きらり！ 2 点！', 'きらり！ 3 点！', '合計 3 点！']);
    loop.by('narrativeRepeat')[0].inputs.TIMES[1][1] = '2';
    loop.by('changeVariable')[0].inputs.BY[1][1] = '2';
    assert.deepEqual((await loop.play()).lines, ['きらり！ 2 点！', 'きらり！ 4 点！', '合計 4 点！']);
});

test('both click routes reach the star and swapping the routes reverses the hint', async () => {
    const {by, play} = await practice('click');
    const direct = (await play('Pura')).lines, hint = (await play('Moko')).lines;
    assert.deepEqual(direct.slice(1), ['星が見えた！']);
    assert.deepEqual(hint.slice(1), ['夜空の右上を見てね！', '星が見えた！']);
    by('touchInputToChangeScene')[0].inputs.ROUTES[1][1] = guides.click.samples[0].value;
    assert.deepEqual((await play('Pura')).lines, hint);
    assert.deepEqual((await play('Moko')).lines, direct);
});

test('the camera exercise requests two bundled labels in order and the manual exercise needs no recognition', async () => {
    const pose = await practice('pose'), manual = await practice('manual');
    const component = pose.project.extensionStorage.kubohiroyakamishibai4.components.kubohiroyakamishibairuntime4;
    const files = component.assets.files.filter(f => f.assetId === 'Dance');
    assert.equal(files.length, 3);
    for (const file of files) {
        assert.equal(sha(Buffer.from(file.data, 'base64')), sha(await readFile(root + '/exercises/blocks/dance/' + file.path)));
    }
    const {labels} = JSON.parse(await readFile(root + '/exercises/blocks/dance/metadata.json', 'utf8'));
    const result = await pose.play();
    assert.deepEqual(result.poses, ['dance1', 'dance2']);
    for (const label of result.poses) assert.ok(labels.includes(label));
    const clicked = await manual.play();
    assert.deepEqual(clicked.poses, []);
    assert.equal(manual.by('poseSteps').length, 0);
    assert.equal(clicked.lines.at(-1), '夜空に星が光りましたよ！');
    assert.equal(result.lines.at(-1), clicked.lines.at(-1));
});

test('a score equal to the threshold succeeds and each choice has just one ending', async () => {
    const score = await practice('condition');
    for (const n of [2, 3, 4]) {
        score.by('setVariable')[0].inputs.VALUE[1][1] = String(n);
        assert.deepEqual((await score.play()).lines, ['星の数は ' + n, n >= 3 ? 'やった！' : 'もう少し']);
    }
    const choice = await practice('choice');
    choice.by('choice')[0].inputs.OPTIONS[1][1] = guides.choice.samples[0].value;
    assert.deepEqual((await choice.play('sky')).lines, ['空の星ですよ！', 'また探しましょう！']);
    assert.deepEqual((await choice.play('hill')).lines, ['丘の星だ！', 'また探しましょう！']);
    const memory = await practice('memory');
    const hill = ['夜になりましたよ', '丘の星', 'おしまい'];
    assert.deepEqual((await memory.play('hill')).lines, hill);
    assert.deepEqual((await memory.play('sky')).lines, ['夜になりましたよ', '空の星', 'おしまい']);
    memory.by('setVariable')[0].inputs.VALUE[1][1] = 'hill';
    assert.deepEqual((await memory.play('sky')).lines, hill);
});

test('the third pair supplies two more lines and language selection never reads both scripts', async () => {
    const list = await practice('list');
    list.by('narrativeForEach')[0].inputs.ITEMS[1][1] = guides.list.samples[0].value;
    assert.deepEqual((await list.play()).lines, ['一番星', '右上を見てくださいね', '二番星', '丘の上ですよ', '三番星', '左を見てくださいね']);
    const language = await practice('language');
    language.by('sayText')[0].inputs.TEXT[1][1] = '一番星ですよ！';
    language.by('sayText')[1].inputs.TEXT[1][1] = 'The first star!';
    assert.deepEqual((await language.play('ja')).lines, ['一番星ですよ！']);
    assert.deepEqual((await language.play('en')).lines, ['The first star!']);
});

test('the reader controls the first line and the actor reaches the new position before the fade', async () => {
    const reader = await practice('reader');
    reader.by('say')[0].inputs.SPEC[1][1] = guides.reader.samples[0].value;
    reader.by('sayText')[0].inputs.SECONDS[1][1] = '5';
    const {events} = await reader.play();
    assert.equal(events[0].args.waitFor, 'advance');
    assert.equal(events[0].args.text, '準備ができたら空を押してね');
    assert.equal(events[1].args.seconds, 5);
    const walk = await practice('move');
    const move = walk.by('moveTo')[0].inputs;
    move.X[1][1] = walk.by('show')[1].inputs.X[1][1] = '95';
    move.SECONDS[1][1] = '1';
    const result = await walk.play();
    assert.deepEqual(result.events[0].args, {target: 'Pura', x: 95, y: -25, seconds: 1});
    assert.deepEqual(result.events.slice(1, 3).map(e => e.args.effect), ['fadeOut', 'fadeUp']);
});

test('the bundled bell can be moved before the question without interrupting the music', async () => {
    const audio = await practice('sound');
    assert.deepEqual(audio.project.targets[0].sounds.map(s => s.name), ['Walk', 'Bell']);
    const order = async () => (await audio.play()).events.map(e => e.command);
    assert.deepEqual(await order(), ['bgm', 'say', 'sound', 'say', 'stopBgm']);
    const blocks = audio.project.targets[0].blocks;
    const bell = audio.by('sound')[0], question = audio.by('sayText')[0];
    const first = bell.parent, second = question.next, next = bell.next;
    blocks[question.parent].next = second;
    bell.parent = question.parent;
    question.next = next;
    blocks[next].parent = first;
    question.parent = second;
    bell.next = first;
    assert.deepEqual(await order(), ['bgm', 'sound', 'say', 'say', 'stopBgm']);
});

test('two slow twinkles end fully visible and the new cue has a matching receiver', async () => {
    const stars = await practice('sparkle');
    stars.by('narrativeRepeat')[0].inputs.TIMES[1][1] = '2';
    stars.by('animate').forEach((b, i) => b.inputs.SPEC[1][1] = guides.sparkle.samples[i].value);
    const effects = (await stars.play()).events.filter(e => e.command === 'animate');
    assert.deepEqual(effects.map(e => e.args.to.transparency), [90, 0, 90, 0]);
    assert.ok(effects.every(e => e.args.seconds === 1));
    const signal = await practice('signal');
    const moko = signal.project.targets.find(t => t.name === 'Moko');
    for (const message of ['jump', 'step']) {
        signal.by('broadcastMessageAndWait')[0].inputs.MESSAGE[1][1] = message;
        assert.equal((await signal.play()).events[1].args.message, message);
        assert.equal(moko.blocks[message + 'Hat'].fields.BROADCAST_OPTION[0], message);
        assert.equal(moko.blocks[message + 'End'].next, null);
    }
});

test('the costumes swap behind Pura and the ending card returns to the edited title', async () => {
    const faces = await practice('faces');
    faces.by('setLayer')[0].inputs.LAYER[1][1] = 'back';
    faces.by('setSkin')[0].inputs.SKIN[1][1] = 'Happy';
    faces.by('setSkin')[1].inputs.SKIN[1][1] = 'Wow';
    assert.deepEqual((await faces.play()).events.map(e => e.args.skin ?? e.args.layer ?? e.args.seconds),
        ['back', 'Happy', 2, 'Wow', 3]);
    const book = await practice('ending');
    book.by('titleScreen')[0].inputs.VALUE[1][1] = guides.ending.samples[0].value;
    book.by('ending')[0].inputs.VALUE[1][1] = guides.ending.samples[1].value;
    const {story} = await book.play();
    assert.equal(story.titleScreen.title, 'プラと星の丘');
    assert.deepEqual(story.ending, {card: {title: '読んでくれてありがとう', seconds: 5}, returnToTitle: true});
});

test('every tutorial page offers a parent link and a direct route to the upper indexes', async () => {
    const catalog = 'https://kubohiroya.github.io/turbowarp-plus-packages/courses.html';
    const project = 'https://kubohiroya.github.io/turbowarp-plus-packages/';
    const pages = new Map([
        ['../index.html', catalog],
        ['../talk-lessons/index.html', '../index.html'],
        ['../work/kamishibai-authoring-index.html', '../talk-lessons/index.html'],
        ['index.html', '../index.html']
    ]);
    for (const lesson of await readBlockLessons(root)) pages.set(lesson.id + '.html', 'index.html');
    for (const [file, parent] of pages) {
        const page = await read(file);
        const navs = [...page.matchAll(/data-guide-up[^>]*>(.*?)<\/div>/gs)];
        assert.equal(navs.length, 1, file);
        const links = [...navs[0][1].matchAll(/href="([^"]+)">([^<]+)<\/a>/g)].map(m => [m[1], m[2]]);
        // A breadcrumb: from the list of courses down to the page's own parent.
        assert.deepEqual(links[0], [catalog, '全講座一覧'], file);
        assert.ok(!links.some(([url]) => url.endsWith('specialists.html')), file);
        assert.equal(links.at(-1)![0], parent, file);
        // The family header leads to the whole project.
        assert.ok(page.includes(`<turbowarp-plus-header family-only data-guide-family><a href="${project}"`), file);
    }
});

test('every unit explains its idea with a picture in the conversation and on its page', async () => {
    for (const {id, document} of await readBlockLessons(root)) {
        const pictures = [...speechFigures(document).values()].filter(({file}) => !/^figures\/(blocks|results)\//.test(file));
        assert.equal(pictures.length, ({signal: 4, include: 2} as Record<string, number>)[id] ?? 1, id);
        const page = await read(id + '.html');
        for (const {file, alt} of pictures) {
            assert.ok(alt.length > 15, file);
            assert.ok(page.includes(`src="${file}"`), id + ': ' + file);
            assert.deepEqual(await readFile(docs + file), await readFile(root + '/story/blocks/' + file));
            // The chat view shows only the alt text when a picture has an image or another reference.
            assert.doesNotMatch(await read(file), /<image|<style|href=|url\(/, file);
        }
    }
});

test('block figures show the exercise scripts as static SVG beside the lines that read or edit them', async () => {
    const spec = YAML.parse(await readFile(root + '/story/blocks/block-figures.yml', 'utf8'));
    const lessons = await readBlockLessons(root);
    assert.deepEqual(Object.keys(spec.figures).sort(), lessons.map(lesson => lesson.id).sort());
    const files = new Set<string>();
    for (const {id, document} of lessons) {
        const pictures = speechFigures(document);
        const listed = new Set<string>();
        for (const figure of spec.figures[id]) {
            const file = spec.output + '/' + figure.file;
            files.add(file);
            for (const anchor of figure.anchors) {
                listed.add(anchor);
                assert.deepEqual(pictures.get(anchor), {file, alt: figure.alt, caption: figure.caption}, `${id}: ${anchor}`);
            }
            assert.match(figure.project, /^docs\/blocks\/[a-z]+\.sb3$/);
            assert.ok(figure.alt.length > 15 && figure.caption, `${id}: ${figure.file}`);
            const svg = await readFile(root + '/story/blocks/' + file, 'utf8');
            assert.equal(await read(file), svg, 'published copy of ' + file);
            assert.ok(Buffer.byteLength(svg) <= 1024 * 1024, file);
            assert.match(svg, /^<svg xmlns="http:\/\/www.w3.org\/2000\/svg" width="\d+" height="\d+" viewBox=/);
            // The figure viewer refuses scripts, styles, external or raster images and url() references.
            assert.doesNotMatch(svg, /<!DOCTYPE|<!ENTITY|<\?xml-stylesheet|<(script|foreignObject|iframe|object|embed|link|style|image|animate|set)\b/i, file);
            assert.doesNotMatch(svg, /\son[a-z]+=|\ssrc=|href="(?!#)|url\(\s*['"]?(?!#)|@import/i, file);
            if (figure.highlight?.length) assert.equal(svg.match(/stroke="#e5243b"/g)?.length, figure.highlight.length, file);
        }
        for (const [anchor, {file}] of pictures) if (file.startsWith(spec.output + '/')) assert.ok(listed.has(anchor), `${id}: ${anchor} is not in block-figures.yml`);
    }
    assert.ok(files.size >= 40);
    // Each unit page shows its whole exercise script as SVG, not as a screenshot.
    assert.deepEqual(Object.keys(spec.pages).sort(), lessons.map(lesson => lesson.id).sort());
    for (const {id} of lessons) {
        const file = `${spec.output}/page-${id}.svg`;
        const svg = await readFile(root + '/story/blocks/' + file, 'utf8');
        assert.equal(await read(file), svg);
        assert.doesNotMatch(svg, /<(script|style|image|foreignObject)\b|href="(?!#)|url\(\s*['"]?(?!#)/i, file);
        const page = await read(id + '.html');
        assert.ok(page.includes(`<img src="${file}"`), id);
        assert.doesNotMatch(page, new RegExp(`src="${id}\\.png"`), id);
    }
});

test('every editable exercise opens with the stage pinned in the drawer, not in a tab', async () => {
    const works = new URL('../docs/work/', import.meta.url).pathname;
    for (const file of [...manifest.practice.map((item: any) => docs + item.id + '.sb3'),
        works + 'first-story.sb3', works + 'guide-example.sb3']) {
        const {panels, grid, stageDrawer} = JSON.parse(strFromU8(unzipSync(await readFile(file))['tw-plus/workspace.json'])).slices.workspace;
        assert.deepEqual(stageDrawer, {open: true, selected: true, pinned: true}, file);
        assert.ok(!panels['tw-plus-stage-display'], file);
        assert.doesNotMatch(JSON.stringify(grid), /tw-plus-stage-display/, file);
    }
});

test('the numbered instructions cover the click and the return to the stage', async () => {
    const instructions = async (id: string) => (await read(id + '.html')).split('<ol>')[1].split('</ol>')[0];
    assert.match(await instructions('reader'), /5秒間.*空を1回だけクリック.*夜空を見てくださいね/);
    assert.match(await instructions('signal'), /Moko をダブルクリック.*コードを開いたまま、実行画面の緑の旗/);
    assert.match(await read('language.html'), /次へ.*finale.html/);
    const compare = (await read('signal.html')).split('<section id="compare">')[1].split('</section>')[0];
    assert.equal([...compare.matchAll(/<th scope="row">/g)].length, 4);
});

test('the final project waits for the reader and takes only the chosen path back to the title', async () => {
    const book = await practice('finale');
    assert.deepEqual((await book.play('sky')).lines, ['星を探しましょう。読めたら空を押してくださいね。', '一番星を見つけましたよ！']);
    assert.deepEqual((await book.play('hill')).lines, ['星を探しましょう。読めたら空を押してくださいね。', '丘の上にも星が出たよ！']);
    const [sky, hill, opening, title, end] = guides.finale.samples.map(s => s.value);
    book.by('sayText')[0].inputs.TEXT[1][1] = sky;
    book.by('sayText')[1].inputs.TEXT[1][1] = hill;
    book.by('say')[0].inputs.SPEC[1][1] = opening;
    book.by('titleScreen')[0].inputs.VALUE[1][1] = title;
    book.by('ending')[0].inputs.VALUE[1][1] = end;
    for (const [route, line] of [['sky', sky], ['hill', hill]]) {
        const {lines, events, story} = await book.play(route);
        assert.deepEqual(lines, [JSON.parse(opening).text, line]);
        assert.equal(events[0].args.waitFor, 'advance');
        assert.equal(events[1].command, 'choice');
        assert.equal(story.titleScreen.title, '星からの手紙');
        assert.deepEqual(story.ending, {card: {title: 'きみにも届いたかな？', seconds: 4}, returnToTitle: true});
    }
});

test('the author worksheet and the saved-file checks are reachable from the last lesson', async () => {
    const last = await read('finale.html');
    for (const id of ['draft', 'complete']) {
        assert.ok(last.includes('href="#' + id + '"'));
        assert.ok(last.includes('id="' + id + '"'));
    }
    assert.deepEqual([...last.matchAll(/data-field="([^"]+)"/g)].map(m => m[1]),
        ['plain', 'plain', 'text', 'title', 'card.title']);
    assert.equal([...last.matchAll(/type="checkbox"/g)].length, 4);
    for (const file of ['../index.html', '../talk-lessons/index.html', '../work/kamishibai-authoring-index.html']) {
        const page = await read(file);
        assert.match(page, /第7〜25単元/);
        assert.match(page, /class="run-help"/);
    }
});

// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readdir, readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import YAML from 'yaml';
import {createHash} from 'node:crypto';
import {unzipSync, strFromU8} from 'fflate';
import {readBlockLessons} from '../scripts/block-lessons.ts';
import {readCourse, lessonManifest, sectionIds, combineCourse} from '../scripts/lesson-dsl.ts';
import {staleAppVersionLabels, withAppVersion} from '@kubohiroya/turbowarp-plus-guides-template/src/app-version-labels.mjs';
const root = fileURLToPath(new URL('../', import.meta.url));
const {course, lessons} = await readCourse(root);
// Omit Space to inherit play/pause from the App. A null binding disables the shortcut.
const navigation = {ArrowLeft: 'history.previousAction', ArrowRight: 'navigation.nextAction',
            ArrowUp: 'history.previousScene', ArrowDown: 'navigation.nextScene'};
const sha = (bytes: Uint8Array | string) => createHash('sha256').update(bytes).digest('hex');
const readJSON = async (file: string) => JSON.parse(await readFile(path.join(root, file), 'utf8'));

test('the optional Git workshop opens its own story and separates reading from live practice', async () => {
    const git = 'https://kubohiroya.github.io/turbowarp-plus-guides-git/';
    for (const file of ['docs/index.html', 'docs/talk-lessons/index.html', 'docs/work/' + course.legacyName + '-index.html']) {
        const html = await readFile(path.join(root, file), 'utf8');
        assert.ok(html.includes('href="' + git + 'talk-lessons/applied.html#chapter-16"'), file);
        assert.ok(html.includes('href="' + git + 'practice-guide.html#applied"'), file);
        assert.match(html, /玉手箱の約束.*ログインせずに読めます/);
    }
});

test('the lesson and the working copy are accessible before the diagram index', async () => {
    for (const file of ['docs/index.html', 'docs/talk-lessons/index.html']) {
        const html = await readFile(path.join(root, file), 'utf8');
        const start = html.indexOf('id="start"');
        const diagrams = html.indexOf('id="diagram-index"');
        assert.ok(start >= 0 && diagrams > start, file);
        const links = [...html.slice(start, diagrams).matchAll(/data-project="([^"]+)"(?: data-tutorial="([^"]+)")? href="([^"]+)"/g)];
        assert.match(html, /<small>再生専用<\/small>/);
        const expected = [
            ['first-story.sb3', 'edit', course.legacyName + '-4.0.sb3'],
            [lessons[0].entry.id + '-4.0.sb3', 'play'],
            ['first-story.sb3', 'edit'],
            ['guide-example.sb3', 'view'],
            ['starter-4.0.sb3', 'view']
        ];
        assert.equal(links.length, expected.length);
        for (const [i, [, project, talk, href]] of links.entries()) {
            const [name, mode, paired] = expected[i];
            const params = new URL(href.replaceAll('&amp;', '&')).searchParams;
            assert.equal(params.get('mode'), mode);
            assert.equal(params.get('autoplay'), mode === 'play' ? '1' : null);
            const root = 'https://kubohiroya.github.io/turbowarp-plus-guides-kamishibai-authoring/work/';
            assert.equal(path.basename(project), name);
            assert.equal(talk && path.basename(talk), paired);
            assert.equal(params.get('project_url'), root + name);
            assert.equal(params.get('tutorial_url'), paired ? root + paired : null);
        }
        if (file.includes('talk-lessons')) {
            const firstCard = html.split('id="chapter-01"')[1].split('</article>')[0];
            assert.match(firstCard, /href="#start"/);
        }
    }
});

test('practice distinguishes saving the line from reopening and running the saved project', () => {
    const practice = (unit: string) => lessons.find(l => l.entry.unit === unit)!.manifest.sections
        .find(s => s.id === 'practice')!.steps.map(step => step.text).join('\n');
    assert.match(practice('plan'), /練習作品を開く/);
    assert.ok(lessons.every(l => l.manifest.sections.every(s => s.steps.every(step => !/[①②③]/.test(step.text)))), 'call the exercise by name, not by a link number');
    assert.match(practice('navigate'), /星を見つけた！.*テキストを編集.*「保存」.*緑の旗/s);
    assert.match(practice('finish'), /プロジェクトを保存.*SB3ファイルを開く.*別のタブ.*実行画面を開く.*▾.*引出しで表示.*緑の旗.*紙芝居を始める/s);
});

test('both indexes present the same GIFs and captions as the help dialog', async () => {
    const items = (await readJSON('docs/talk-lessons/index.json')).lessons;
    const units = await Promise.all(items.map((item: any) => readJSON('docs/talk-lessons/' + item.file)));
    for (const prefix of ['talk-lessons/', '']) {
        const file = prefix ? 'docs/index.html' : 'docs/talk-lessons/index.html';
        const html = await readFile(path.join(root, file), 'utf8');
        const data = JSON.parse(html.match(/<script type="application\/json">(.+?)<\/script>/)![1]!);
        const blocks = await readBlockLessons(root);
        assert.equal(data.length, units.length + blocks.length);
        const catalog = await readFile(path.join(root, 'docs/blocks/index.html'), 'utf8');
        const figures = (page: string) => JSON.parse(page.match(/<script type="application\/json">(.+?)<\/script>/)![1]!);
        for (const [i, {id}] of blocks.entries()) {
            const block = data[units.length + i];
            assert.equal(block.length, 4);
            assert.ok(html.includes('class="di-unit" href="' + prefix + '../blocks/' + id + '.html"'));
            const page = await readFile(path.join(root, 'docs/blocks', id + '.html'), 'utf8');
            const expected = block.map((d: any, m: number) => {
                const asset = 'assets/diagram-' + id + '-' + m + '.gif';
                assert.equal(d.src, prefix + asset);
                assert.equal(d.captions.length, 3);
                return {...d, src: '../talk-lessons/' + asset};
            });
            assert.deepEqual(figures(catalog)[i], expected);
            assert.deepEqual(figures(page), [expected]);
            assert.ok(page.includes('class="di-unit" href="#try"'));
        }
        assert.doesNotMatch(html, /di-play|di-bar|di-cycle|data-frame=|GIF保存/);
        const launches = Array.from(html.matchAll(/class="di-unit" href="([^"]+)"/g), m => m[1].replaceAll('&amp;', '&'));
        for (const [i, unit] of units.entries()) {
            const anchor = '#chapter-' + String(i + 1).padStart(2, '0');
            assert.ok(html.includes('class="di-details" href="' + (prefix ? prefix + 'index.html' : '') + anchor + '"'));
            const url = new URL(launches[i]);
            assert.equal(url.pathname, '/turbowarp-plus-editor/editor.html');
            assert.equal(url.searchParams.get('autoplay'), '1');
            assert.equal(url.searchParams.get('mode'), 'play');
            assert.equal(url.searchParams.get('screen'), 'player');
            assert.equal(url.searchParams.get('project_url'),
                'https://kubohiroya.github.io/turbowarp-plus-guides-' + course.id + '/work/' + items[i].id + '-4.0.sb3');
            assert.deepEqual(data[i], unit.diagrams.map((d: any) => ({
                ...d, src: prefix + d.src
            })));
        }
    }
});

test('all unit conversations are generated from the editable DSL', async () => {
    assert.equal(lessons.length, course.id === 'intro' ? 56 : 6);
    const page = await readFile(path.join(root, 'docs/talk-lessons/index.html'), 'utf8');
    assert.doesNotMatch(page, /twPlusStandardLayout/);
    const cards = page.split('<article id="chapter-').slice(1);
    assert.equal(cards.length, lessons.length);
    for (const [i, card] of cards.entries()) {
        assert.ok(card.includes('mode=play&amp;screen=player&amp;autoplay=1&amp;project_url='));
        assert.ok(card.includes('data-project="../work/' + lessons[i].entry.id + '-4.0.sb3"'));
    }
    for (const {entry, document, manifest} of lessons) {
        const {diagrams, ...conversation} = await readJSON('docs/talk-lessons/' + entry.file);
        assert.deepEqual(conversation, manifest);
        assert.deepEqual(diagrams.map((d: any) => d.category), ['仕組み', '用語', 'Plus Editorの操作', 'FAQ']);
        for (const [mode, diagram] of diagrams.entries()) {
            assert.equal(diagram.src, 'assets/diagram-' + entry.id + '-' + mode + '.gif');
            assert.equal(diagram.captions.length, 3);
            assert.ok(diagram.title && diagram.description && diagram.captions.every((line: string) => line.trim()));
        }
        assert.deepEqual(document.controls.keymaps.tutorial, navigation);
        assert.deepEqual(Object.keys(document.actors), ['Pura', 'Moko', 'Heading']);
        for (const id of sectionIds) {
            const actions = document.scenes[id];
            assert.deepEqual(actions[1]['Pura.show'], {skin: 'PuraExplain', x: -85, y: -95, scale: 22});
            assert.deepEqual(actions[2]['Moko.show'], {skin: 'MokoThink', x: 85, y: -95, scale: 22});
            assert.ok(actions.filter((a: any) => a['Pura.show'] || a['Moko.show']).length === 2);
            assert.equal(actions[0].stage, 'board');
            const heading = actions.find((a: any) => a['Heading.setText'])['Heading.setText'];
            assert.deepEqual(heading.text.interpolate.join[1].join[1], {variable: id + '_title'});
        }
    }
});

test('authors can insert and edit a speech without a duplicate conversation source', () => {
    const lesson = lessons[0], document = structuredClone(lesson.document);
    document.scenes.motivation.splice(6, 0, {'Moko.say': {anchor: 'new-question', text: '別の方法も試せる？', styles: ['moko'], waitFor: 'advance'}});
    const manifest = lessonManifest(document, lesson.presentation);
    assert.equal(manifest.sections[0].steps[1].text, '別の方法も試せる？');
    assert.deepEqual(manifest.sections[0].steps[1].placement, lesson.presentation.placement);
    document.scenes.motivation[6]['Moko.say'].text = '自分で編集した質問だよ。';
    assert.equal(lessonManifest(document, lesson.presentation).sections[0].steps[1].text, '自分で編集した質問だよ。');
});

test('each speaker keeps its own bubble colour', () => {
    for (const {document} of lessons) {
        assert.deepEqual(document.bubbleStyles, {pura: {fillColor: '#cfe2ff'}, moko: {fillColor: '#d3f1c8'}});
    }
    const lesson = lessons[0], document = structuredClone(lesson.document);
    document.scenes.motivation.splice(6, 0, {'Pura.say': {anchor: 'uncoloured', text: '色がないよ。', waitFor: 'advance'}});
    assert.throws(() => lessonManifest(document, lesson.presentation), /needs styles: \[pura\]/);
});

test('broken transitions, duplicate speech IDs and removed operation waits are rejected', () => {
    const lesson = lessons[0], transition = structuredClone(lesson.document), duplicate = structuredClone(lesson.document);
    transition.scenes.motivation.pop();
    assert.throws(() => lessonManifest(transition, lesson.presentation), /missing section transition/);
    duplicate.scenes.motivation.splice(6, 0, duplicate.scenes.motivation[5]);
    assert.throws(() => lessonManifest(duplicate, lesson.presentation), /Duplicate utterance/);
    assert.throws(() => lessonManifest(lesson.document, {...lesson.presentation, operationWaits: {missing: {}}}),
        /Lost real operation wait/);
});

test('the whole course preserves every scene and connects units in order', () => {
    const {document, waits} = combineCourse(course, lessons);
    assert.equal(Object.keys(document.scenes).length, lessons.length * 4);
    for (const [i, lesson] of lessons.entries()) {
        for (const section of sectionIds) {
            const title = document.variables[lesson.entry.id + '__' + section + '_title'];
            assert.ok(title.startsWith('第' + (i + 1) + '単元'));
            assert.ok(title.endsWith(lesson.document.variables[section + '_title']));
        }
        const last = document.scenes[lesson.entry.id + '__more'].at(-1);
        if (i < lessons.length - 1) assert.equal(last.goto, lessons[i + 1].entry.id + '__motivation');
        else assert.ok(!last.goto);
    }
    const heading = document.scenes[lessons[0].entry.id + '__feature'].find((a: any) => a['Heading.setText'])['Heading.setText'];
    assert.equal(heading.text, `${lessons[0].document.variables.title}\n2 ${lessons[0].document.variables.feature_title}`);
    assert.equal(Object.keys(waits).length, lessons.reduce((sum, l) => sum + Object.keys(l.presentation.operationWaits).length, 0));
});

test('all tutorial SB3s finish without waiting for the editor or the exercise', async () => {
    const app = '../node_modules/@kubohiroya/turbowarp-kamishibai-app/';
    const {createDsl4ProductionSourceFrontend} = await import(app + 'dist/builder/index.js');
    const {createDsl4RuntimeController} = await import(app + 'dist/dsl4/runtime-controller.js');
    const {createRuntimeExpressionComposition} = await import('@kubohiroya/turbowarp-runtime-expression/composition');
    const schema = JSON.parse(await readFile(new URL(app + 'schema/dsl-4.schema.json', import.meta.url), 'utf8'));
    const frontend = createDsl4ProductionSourceFrontend(schema, {narrativeControlEnabled: true});
    const {artifacts} = await readJSON('docs/work/dsl-build-manifest.json');
    const {talks} = await readJSON('docs/blocks/manifest.json');
    const files = [...artifacts.map(a => 'work/' + a.filename), ...talks.map(t => 'blocks/' + t.filename)];
    assert.equal(files.length, 26);
    for (const file of files) {
        const bytes = await readFile(path.join(root, 'docs', file));
        const archive = unzipSync(bytes, {filter: entry => entry.name === 'project.json'});
        const project = JSON.parse(strFromU8(archive['project.json']));
        const component = project.extensionStorage.kubohiroyakamishibai4.components.kubohiroyakamishibairuntime4;
        const parsed = frontend.parse(component.source.text, {project, featureFlags: {dsl4Runtime: true, dsl4NarrativeControl: true}});
        assert.ok(parsed.ok, JSON.stringify(parsed.diagnostics));
        const evaluator = createRuntimeExpressionComposition();
        let speeches = 0, headings = 0;
        try {
            // Acknowledge each line immediately. No editor or exercise runs in this player.
            const controller = createDsl4RuntimeController({storyDocument: parsed.storyDocument,
                evaluateCondition: (expression, vars) => evaluator.evaluateCondition(expression, vars),
                narrativeControlEnabled: true, speechAdvanceTypewriterEnabled: true, broadcastMessageAndWaitEnabled: true,
                port: {
                    stage() {}, show() {}, hide() {}, setSkin() {},
                    setText() { headings++; }, say() { speeches++; },
                    broadcastMessageAndWait() { assert.fail(file + ' requires a receiver'); }
                }});
            const result = await controller.start();
            assert.equal(result.status, 'finished', file + ' ' + (result.error?.message ?? ''));
            const combined = file === 'work/' + course.legacyName + '-4.0.sb3';
            assert.equal(headings, sectionIds.length * (combined ? lessons.length : 1), file);
            assert.ok(speeches >= headings, file);
            if (combined) assert.equal(speeches, artifacts.at(-1).speeches);
        } finally {
            evaluator.releaseAll();
        }
    }
});

test('the search example owns the editor interaction and can be inspected independently', async () => {
    const files = unzipSync(await readFile(path.join(root, 'docs/work/guide-example.sb3')));
    const project = JSON.parse(strFromU8(files['project.json']));
    assert.deepEqual(project.extensions, ['kubohiroyaeditorguide']);
    assert.deepEqual(project.targets.map(t => t.name), ['Stage', '星']);
    for (const target of project.targets) for (const costume of target.costumes) assert.ok(files[costume.md5ext]);
    const blocks = project.targets[1].blocks;
    const key = Object.values(blocks).find((b: any) => b.fields.KEY_OPTION?.[0] === 'a') as any;
    const assign = blocks[key.next];
    assert.equal(assign.fields.VARIABLE[0], '案内結果');
    const wait = blocks[assign.inputs.VALUE[1]];
    assert.equal(wait.opcode, 'kubohiroyaeditorguide_showAndWait');
    assert.equal(wait.inputs.TARGET[1][1], 'project.search');
    assert.equal(wait.inputs.ACTION[1][1], 'click');
});

test('the six lessons and combined player keep the source without editor controls or exercise sprites', async () => {
    const build = await readJSON('docs/work/dsl-build-manifest.json');
    assert.equal(build.artifacts.length, lessons.length + 1);
    for (const artifact of build.artifacts) {
        const source = await readFile(path.join(root, artifact.source), 'utf8');
        const bytes = await readFile(path.join(root, 'docs/work', artifact.filename));
        assert.equal(sha(bytes), artifact.sha256); assert.equal(bytes.length, artifact.bytes);
        assert.equal(sha(source), artifact.sourceSha256);
        const files = unzipSync(bytes), project = JSON.parse(strFromU8(files['project.json']));
        const component = project.extensionStorage.kubohiroyakamishibai4.components.kubohiroyakamishibairuntime4;
        const sourceName = path.basename(artifact.source);
        assert.equal(component.application.startup, 'story');
        assert.equal(component.artifact.controlProfile, 'tutorial');
        assert.equal(component.artifact.historyNavigationEnabled, true);
        assert.deepEqual(component.artifact.resolvedKeymap, navigation);
        assert.deepEqual(YAML.parse(component.source.text).controls.keymaps.tutorial, navigation);
        const board = project.targets[0].costumes.find((costume: any) => costume.name === 'board');
        assert.match(strFromU8(files[board.md5ext]), /ステージをクリックして進む　Space で一時停止・再生/);
        assert.equal(component.sourceDocuments.entryPath, sourceName);
        assert.equal(component.sourceDocuments.files[sourceName].source, source);
        const author = YAML.parse(source);
        assert.equal(author.stage.mode, 'short');
        assert.equal(author.presentation.layout, 'chat');
        const marker = ' // _twconfig_';
        const config = Object.values(project.targets[0].comments).flatMap((comment: any) =>
            comment.text.split('\n')).find(line => line.endsWith(marker));
        assert.ok(config, artifact.filename);
        const options = JSON.parse(config.slice(0, -marker.length));
        assert.deepEqual(options.plusStage, {backdrop: 'original', ...author.stage});
        // Units whose lines carry `point` also name the practice sprite for the popout guide.
        assert.equal(options.plusPresentation.guideAutoPopout, true);
        const {guideAutoPopout, guidePractices, ...presentation} = options.plusPresentation;
        assert.equal(!!guidePractices, /^\s+point:/m.test(source), artifact.filename + ': guidePractices follows point');
        for (const binding of Object.values(guidePractices ?? {}) as any[]) assert.ok(project.targets.some((t: any) => t.name === binding.name));
        assert.deepEqual(presentation, {layout: 'chat', history: true, chatTitle: 'プラとモコ',
            speakers: [{target: 'Pura', name: 'プラ', side: 'left'}, {target: 'Moko', name: 'モコ', side: 'right'}]});
        assert.deepEqual(project.targets.map((t: any) => t.name), artifact.targets);
        assert.ok(!project.targets.some((t: any) => /LibrarySlot|AdvanceCue|Answer[AB]|^Unit\d+$/.test(t.name)));
        assert.deepEqual(project.targets[0].costumes.map((c: any) => c.name).filter((n: string) => n !== 'Backdrop'), ['board']);
        for (const actor of ['Pura', 'Moko', 'Heading']) {
            const target = project.targets.find((t: any) => t.name === actor);
            assert.ok(target); assert.deepEqual(target.blocks, {});
            assert.ok(target.costumes.every((c: any) => c.dataFormat === 'svg'), actor);
        }
        const workspace = JSON.parse(strFromU8(files['tw-plus/workspace.json']));
        assert.deepEqual(project.targets.map(t => t.name), ['Stage', 'Pura', 'Moko', 'Heading']);
        assert.ok(!project.extensions.includes('kubohiroyaeditorguide'));
        assert.equal(artifact.operationWaits, 0);
        assert.doesNotMatch(source, /broadcastMessageAndWait/);
        const layout = workspace.slices.workspace;
        assert.equal(layout.panels[layout.editingView].stage, true);
        assert.equal(layout.panels['lesson-source'].documentId, 'file:' + sourceName);
        const stage = project.targets[0];
        assert.equal(stage.blocks.titleFlagShow.opcode, 'kubohiroyakamishibai4_kubohiroyakamishibairuntime4__startStory');
        const waits = Object.values(stage.blocks).filter((b: any) => b.opcode === 'kubohiroyaeditorguide_showAndWait');
        assert.equal(waits.length, artifact.operationWaits);
        assert.equal(project.extensionURLs?.kubohiroyakamishibai4, undefined);
        const url = `https://cdn.jsdelivr.net/npm/@kubohiroya/turbowarp-kamishibai-app@${build.app.version}/dist/builder/generated/dsl4-playback-runtime-extension.js`;
        assert.equal(build.app.runtimeUrl, url);
        assert.deepEqual(project.turboWarpPlus.extensions, [{id: 'kubohiroyakamishibai4',
            source: {type: 'remote-cacheable', url}, execution: 'unsandboxed', sha256: build.app.runtimeSha256}]);
        for (const target of project.targets) for (const asset of [...target.costumes, ...target.sounds]) assert.ok(files[asset.md5ext]);
    }
});

test('every Kamishibai SB3 references the pinned App release without carrying its code', async () => {
    const {version} = await readJSON('app-release.json');
    const authored = await readFile(path.join(root, 'node_modules/@kubohiroya',
        'turbowarp-kamishibai-app/dist/extensions/kubohiroyakamishibai4/authored.js'));
    const docs = path.join(root, 'docs');
    const files = (await readdir(docs, {recursive: true})).filter(name => name.endsWith('.sb3'));
    assert.ok(files.length > 0);
    const mismatches: string[] = [];
    for (const name of files) {
        const archive = unzipSync(await readFile(path.join(docs, name)), {
            filter: entry => entry.name === 'project.json'
        });
        const project = JSON.parse(strFromU8(archive['project.json']));
        if (name.endsWith('work/guide-example.sb3')) {
            assert.deepEqual(project.extensions, ['kubohiroyaeditorguide']);
            continue;
        }
        assert.equal(project.extensionURLs?.kubohiroyakamishibai4, undefined);
        const spec = project.turboWarpPlus.extensions.find((entry: any) => entry.id === 'kubohiroyakamishibai4');
        assert.equal(spec.source.type, 'remote-cacheable');
        if (!name.endsWith('-4.0.sb3') || name.endsWith('work/starter-4.0.sb3')) {
            assert.equal(spec.sha256, sha(authored), name);
            assert.ok(spec.source.url.endsWith('/dist/extensions/kubohiroyakamishibai4/authored.js'));
        }
        if (!spec.source.url.includes('turbowarp-kamishibai-app@' + version + '/')) mismatches.push(name);
    }
    assert.deepEqual(mismatches, [], `Expected App ${version} in every SB3`);
});

test('pages name the App release the SB3 is built from', async () => {
    assert.deepEqual(await staleAppVersionLabels(root), [], 'run npm run build to update the App version labels');
    const {version} = await readJSON('app-release.json');
    assert.equal(
        withAppVersion('[Kamishibai App 4.0.39](https://github.com/kubohiroya/turbowarp-kamishibai-app/releases/tag/v4.0.39) · Kamishibai App 4.0.0-rc.12', version),
        `[Kamishibai App ${version}](https://github.com/kubohiroya/turbowarp-kamishibai-app/releases/tag/v${version}) · Kamishibai App ${version}`,
    );
});

test('first story opens the Stage and the four joins reproduce the working example', async () => {
    const readWork = async (name: string) => unzipSync(await readFile(path.join(root, 'docs/work', name)));
    const work = await readWork('first-story.sb3');
    const sample = await readWork('starter-4.0.sb3');
    const stage = (files: Record<string, Uint8Array>) =>
        JSON.parse(strFromU8(files['project.json'])).targets.find((t: any) => t.isStage);
    const workspace = JSON.parse(strFromU8(work['tw-plus/workspace.json'])).slices.workspace;
    assert.equal(workspace.panels[workspace.editingView].stage, true);
    const blocks = stage(work).blocks, expected = stage(sample).blocks;
    const keymap = Object.values(expected).find((block: any) => block.opcode.endsWith('__control')) as any;
    assert.deepEqual(JSON.parse(keymap.inputs.VALUE[1][1]), {ArrowRight: 'navigation.nextAction'});
    const loose = (command: string) => {
        const ids = Object.keys(blocks).filter(id => blocks[id].topLevel && blocks[id].opcode.endsWith('__' + command));
        assert.equal(ids.length, 1);
        return ids[0];
    };
    const join = (parent: string, child: string) => {
        assert.equal(blocks[parent].next, null);
        assert.equal(blocks[child].parent, null);
        blocks[parent].next = child;
        Object.assign(blocks[child], {parent, topLevel: false});
        delete blocks[child].x;
        delete blocks[child].y;
    };
    // The story hat holds only scenes. What is decided before the story sits under the settings hat.
    const settings: string[] = [];
    const hat = Object.values(blocks).find((b: any) => b.opcode.endsWith('__kamishibaiConfig')) as any;
    for (let id = hat.next; id; id = blocks[id].next) settings.push(blocks[id].opcode.split('__').at(-1));
    assert.deepEqual([...new Set(settings)], ['control', 'asset', 'cover', 'titleScreen', 'actor']);
    const greet = blocks.dsl4SourceHat.next;
    assert.equal(blocks[greet].inputs.SCENE[1][1], 'greet');
    const day = blocks[greet].inputs.SUBSTACK[1];
    assert.equal(blocks[day].inputs.BACKDROP[1][1], 'Day');
    const show = loose('show'), speech = loose('sayText'), find = loose('scene'), go = loose('goto');
    join(day, show);
    join(show, speech);
    assert.equal(blocks[speech].inputs.TEXT[1][1], 'ここにセリフを書く');
    blocks[speech].inputs.TEXT = expected[speech].inputs.TEXT;
    join(greet, find);
    join(speech, go);
    assert.equal(blocks[find].inputs.SCENE[1][1], 'find');
    assert.equal(blocks[go].inputs.SCENE[1][1], 'find');
    for (const [id, block] of Object.entries(blocks) as [string, any][]) {
        if (block.topLevel) Object.assign(block, {x: expected[id].x, y: expected[id].y});
    }
    const cover = (all: any) => (Object.values(all) as any[]).find(b => b.opcode.endsWith('__titleScreen')).inputs.VALUE;
    const subtitle = '第1〜6単元　昼と夜の紙芝居を作る';
    assert.deepEqual(JSON.parse(cover(blocks)[1][1]), {title: '練習作品', subtitle});
    assert.deepEqual(JSON.parse(cover(expected)[1][1]), {title: '完成見本', subtitle});
    cover(blocks)[1][1] = cover(expected)[1][1];
    assert.deepEqual(blocks, expected);
    for (const file of ['docs/index.html', 'docs/talk-lessons/index.html', 'docs/work/kamishibai-authoring-index.html']) {
        const page = await readFile(path.join(root, file), 'utf8');
        const prefix = path.relative(path.dirname(file), 'docs/work/first-story.sb3');
        assert.ok(page.includes('data-project="' + prefix + '" href="'));
        assert.ok(page.includes('download href="' + prefix + '"'));
    }
});

test('every local image on the published pages exists', async () => {
    let count = 0;
    for (const folder of ['docs', 'docs/talk-lessons', 'docs/blocks']) for (const name of await readdir(path.join(root, folder))) {
        if (!name.endsWith('.html')) continue;
        const page = await readFile(path.join(root, folder, name), 'utf8');
        for (const [, src] of page.matchAll(/<img\b[^>]*? src="([^":]+)"/g)) {
            count++;
            await assert.doesNotReject(readFile(path.join(root, folder, src!)), `${folder}/${name}: ${src}`);
        }
    }
    assert.ok(count > 100);
});

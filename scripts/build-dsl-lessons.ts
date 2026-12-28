// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import {localizeCourse, readLocale, readLocales} from '@kubohiroya/turbowarp-plus-guides-template/src/i18n.mjs';
import {installPopout} from '@kubohiroya/turbowarp-plus-guides-template/src/popout.mjs';
import {bindRuntime, runtimeReference} from './kamishibai-loader.ts';
import {createHash} from 'node:crypto';
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {strToU8, strFromU8, unzipSync, zipSync} from 'fflate';
import YAML from 'yaml';
import {appBasePath, readAppRelease} from './app-dependency.ts';
import {editorWorkspace} from './editor-workspace.ts';
import {readBlockLessons} from './block-lessons.ts';
import {buildBlockPractice} from './build-block-practice.ts';
import {readBlockLocale} from './block-locale.ts';
import {buildLocale} from './build-locale.ts';
import {drawingSize} from './cast-art.ts';
import {readCourse, combineCourse} from './lesson-dsl.ts';

const root = fileURLToPath(new URL('../', import.meta.url));
const sha = (data: string | Uint8Array, algorithm = 'sha256') => createHash(algorithm).update(data).digest('hex');
const zip = (files: any) => zipSync(files, {mtime: new Date(1980, 0, 1)});

/** One backdrop for every section: the heading text is drawn by Heading.setText from the script. */
function board(hint: string) {
    return strToU8('<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360"><rect width="480" height="360" fill="#eef2fb"/><rect width="480" height="68" fill="#343c78"/><text x="18" y="340" font-family="sans-serif" font-size="12" fill="#343c78">' + hint + '</text></svg>');
}

/** Targets the Editor Guide registers (turbowarp-plus-editor-guide src/host.tsx); other names would show as unavailable. */
// Editor Guide 0.12.0 targets (turbowarp-plus-editor-guide src/targets.ts, plus code.zoom in src/point.ts).
export {guideTargets} from '@kubohiroya/turbowarp-plus-guides-template/src/popout.mjs';

/** Without a locale this builds the Japanese course; with one, units 1-6 and the translated later units from story/locales into docs/<locale>. */
export async function buildDslLessons({locale, draft = false}: {locale?: string; draft?: boolean} = {}) {
    const {course: japanese, lessons: original} = await readCourse(root);
    const translation: any = locale ? await readLocale(root, locale, original, {draft}) : null;
    const lessons: any[] = translation?.lessons ?? original;
    assert.equal(lessons.length, original.length, 'Translate units 1-6 together');
    const course = translation ? {...japanese, ...await localizeCourse(root, locale, japanese)} : japanese;
    const storyRoot = translation?.storyRoot ?? path.join(root, 'story'), output = path.join(root, locale ? `docs/${locale}/work` : 'docs/work');
    const appRoot = process.env.KAMISHIBAI_APP_ROOT ? path.resolve(process.env.KAMISHIBAI_APP_ROOT) :
        path.join(root, 'node_modules/@kubohiroya/turbowarp-kamishibai-app');
    const release = await readAppRelease(root), base = await readFile(appBasePath(release.version, root));
    assert.equal(sha(base), release.artifact.sha256); assert.equal(base.length, release.artifact.size);
    assert.equal(JSON.parse(await readFile(path.join(appRoot, 'package.json'), 'utf8')).version, release.version);
    const runtime = await readFile(path.join(appRoot, 'dist/builder/generated/dsl4-playback-runtime-extension.js'), 'utf8');
    const playback = runtimeReference(release.version, 'playback', sha(runtime));
    assert.ok(runtime.includes('Kamishibai capabilities: direct-story-start-v1'),
        'The pinned Kamishibai App must provide direct-story-start-v1.');
    const {buildDsl4RuntimeComponent, createDsl4ProductionSourceFrontend, dsl4CliDefaultLimits} =
        await import(pathToFileURL(path.join(appRoot, 'dist/builder/index.js')).href);
    const schema = JSON.parse(await readFile(path.join(appRoot, 'schema/dsl-4.schema.json'), 'utf8'));
    const combined = translation ?
        combineCourse(course, lessons, (unit, title, section) => `Unit ${unit}: ${title.split(': ').at(-1)}: ${section}`) : combineCourse(course, lessons);
    const combinedSource = (translation ? '# Units 1-6 in one script, generated from the translated units.\n' :
        '# 各単元の story/lessons/*.k4.yml から生成した通し台本。講座では会話だけを実行します。\n') +
        YAML.stringify(combined.document, {lineWidth: 0, aliasDuplicateObjects: false});
    await writeFile(path.join(storyRoot, course.legacyName + '.k4.yml'), combinedSource);
    await mkdir(output, {recursive: true});
    const jobs = [...lessons.map(lesson => ({name: lesson.entry.id, sourcePath: lesson.entry.source, source: lesson.source,
        document: lesson.document, waits: lesson.presentation.operationWaits, lessons: [lesson]})),
    {name: course.legacyName, sourcePath: course.legacyName + '.k4.yml', source: combinedSource,
        document: combined.document, waits: combined.waits, lessons}];
    const blocks: any[] = translation ? await readBlockLocale(root, locale!, storyRoot, draft) : await readBlockLessons(root);
    const blockOutput = path.join(root, locale ? `docs/${locale}/blocks` : 'docs/blocks');
    const practice = translation ? [] : await buildBlockPractice([...blocks.map(unit => unit.id), 'manual', 'split']);
    const blockJobs = blocks.map(unit => ({...unit, lessons: [unit], waits: {}}));
    const records = [], talks = [];
    const waiting = 'ステージをクリックして進む　Space で一時停止・再生';
    const hint: string = translation ? lessons[0].catalog.text(waiting) : waiting;
    for (const job of [...jobs, ...blockJobs]) {
        const isBlockLesson = 'id' in job;
        const files: Record<string, Uint8Array> = unzipSync(base);
        const project = JSON.parse(strFromU8(files['project.json'])), stage = project.targets[0];
        stage.blocks.titleFlagShow.opcode = 'kubohiroyakamishibai4_kubohiroyakamishibairuntime4__startStory';
        delete stage.blocks.titleStageClick; delete stage.blocks.titleStageClickClose;
        const addAsset = (name: string, data: Uint8Array, format: string, center: number[]) => {
            const assetId = sha(data, 'md5'), md5ext = `${assetId}.${format}`; files[md5ext] = data;
            return {name, assetId, md5ext, dataFormat: format, bitmapResolution: 1, rotationCenterX: center[0], rotationCenterY: center[1]};
        };
        stage.costumes.push(addAsset('board', board(hint), 'svg', [240, 180]));
        stage.currentCostume = stage.costumes.length - 1;
        // A player has no editor controls. The search exercise runs in a separate project.
        assert.deepEqual(job.waits, {}, 'A tutorial cannot wait for controls in another project');
        // Plus Editor's chat takes the speakers' faces and the closing stamp from these costumes.
        const drawing = async (name: string, file: string) => {
            const svg = await readFile(path.join(root, 'story/assets', file));
            return addAsset(name, svg, 'svg', drawingSize(svg).map(n => n / 2));
        };
        for (const [actor, costume, filename] of [['Pura', 'PuraExplain', 'pura-explain.svg'], ['Moko', 'MokoThink', 'moko-think.svg']]) {
            const archive = unzipSync(await readFile(path.join(root, 'docs/talk-lessons/assets', actor.toLowerCase() + '.sprite3')));
            const sprite = JSON.parse(strFromU8(archive['sprite.json']));
            Object.assign(sprite, {name: actor, visible: false, size: 100, costumes: [await drawing(costume, filename)]});
            if (actor === 'Moko') sprite.costumes.push(await drawing('MokoCelebrate', 'moko-celebrate.svg'));
            project.targets.push(sprite);
        }
        // Plus Editor keys saved layouts by each target's first costume. Keep lessons
        // with different embedded documents from restoring the previous unit's tabs.
        const headingCostume = strToU8(`<svg xmlns="http://www.w3.org/2000/svg" width="2" height="2"><title>${isBlockLesson ? job.id : job.name}</title></svg>`);
        const heading = structuredClone(project.targets.at(-1));
        Object.assign(heading, {name: 'Heading', visible: false, blocks: {}, variables: {}, lists: {}, broadcasts: {}, comments: {},
            costumes: [addAsset('Heading', headingCostume, 'svg', [1, 1])], currentCostume: 0, sounds: [],
            layerOrder: project.targets.length, x: 0, y: 146, size: 100, direction: 90, draggable: false});
        project.targets.push(heading);
        // The practice is the Stage, which the popout guide cannot bind. Lines may point at named
        // editor controls only; the guide borrows the unique Heading sprite as its practice binding.
        const guides = new Map<string, {name: string; prefix: string}>();
        for (const lesson of job.lessons) {
            guides.set(isBlockLesson ? job.id : lesson.entry.id, {name: heading.name, prefix: ''});
        }
        project.meta.agent = 'Pura and Moko / editable tutorial DSL';
        files['project.json'] = strToU8(JSON.stringify(project));
        const sourceName = path.basename(job.sourcePath);
        const result = await buildDsl4RuntimeComponent({baseSb3Bytes: zip(files), projectRoot: path.dirname(path.join(storyRoot, job.sourcePath)),
            sourceManifest: {formatVersion: 1, mode: 'external', sourceId: sourceName, path: sourceName},
            sourceFrontend: createDsl4ProductionSourceFrontend(schema, {narrativeControlEnabled: true}),
            controlProfile: 'tutorial', historyNavigationAvailable: true, channel: 'bundled', ...dsl4CliDefaultLimits,
            featureFlags: {dsl4Runtime: true, dsl4AppShell: true, dsl4BroadcastMessageAndWait: true,
                dsl4NarrativeControl: true, dsl4TurboWarpActionSurface: true, dsl4SpeechAdvanceTypewriter: true},
            replaceExisting: true, distributionProfile: 'source', embeddedSourceDocuments: true});
        const built = unzipSync(result.bytes), builtProject = JSON.parse(strFromU8(built['project.json']));
        installPopout(builtProject, job.lessons, guides);
        builtProject.extensionStorage.kubohiroyakamishibai4.components.kubohiroyakamishibairuntime4.application.startup = 'story';
        bindRuntime(builtProject, playback);
        built['project.json'] = strToU8(JSON.stringify(builtProject));
        const hat = Object.values(builtProject.targets[0].blocks).find((b: any) => b.opcode.endsWith('__embeddedYamlRoot')) as any;
        assert.ok(hat, 'Missing editable source root');
        const reference = hat.fields.DOCUMENT[0].split(':');
        assert.equal(reference.length, 4); assert.equal(reference[0], 'tw-embedded-yaml');
        const providerId = decodeURIComponent(reference[2]), documentId = decodeURIComponent(reference[3]);
        const workspace = editorWorkspace(builtProject, {
            'lesson-source': {kind: 'document', providerId, documentId},
            'lesson-practice': {kind: 'sprite', name: 'Stage', stage: true, section: 0,
                pane: {code: {scale: 0.5, x: 0, y: 45}}}
        });
        built['tw-plus/workspace.json'] = strToU8(JSON.stringify(workspace));
        const bytes = zip(built), filename = job.name + '-4.0.sb3';
        if (isBlockLesson) {
            await writeFile(path.join(blockOutput, filename), bytes);
            talks.push({id: job.id, filename, source: job.sourcePath, sourceSha256: sha(job.source), sha256: sha(bytes)});
            continue;
        }
        await writeFile(path.join(output, filename), bytes);
        await writeFile(path.join(output, job.name + '.k4.yml'), job.source);
        records.push({filename, bytes: bytes.length, sha256: sha(bytes), source: translation ? `docs/${locale}/work/${job.name}.k4.yml` : 'story/' + job.sourcePath, sourceSha256: sha(job.source),
            sections: Object.keys(job.document.scenes).length, speeches: job.lessons.reduce((n, l) => n + l.manifest.sections.reduce((n: number, s: any) => n + s.steps.length, 0), 0),
            targets: builtProject.targets.map((t: any) => t.name), operationWaits: Object.keys(job.waits).length});
        console.log(`${course.id}: ${filename} (${bytes.length} bytes)`);
    }
    if (!translation) await writeFile(path.join(blockOutput, 'manifest.json'), JSON.stringify({
        version: 1, app: release.version, practice, talks
    }, null, 2) + '\n');
    const manifest = {version: 1, course: course.id,
        app: {version: release.version, baseSha256: release.artifact.sha256, runtimeSha256: playback.sha256, runtimeUrl: playback.source.url, requiredCapability: 'direct-story-start-v1'},
        artifacts: records};
    await writeFile(path.join(output, 'dsl-build-manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
    if (translation) await buildLocale(root, translation, original, course, blocks);
    else await recordCourseBuild(root, course, manifest);
    return records;
}

/** The Japanese course, then every locale. */
export async function buildAll() {
    await buildDslLessons();
    for (const locale of await readLocales(root)) await buildDslLessons({locale});
}

/** Keep the original release manifest location in sync with the DSL artifacts. */
export async function recordCourseBuild(root: string, course: any, manifest: any) {
    const scripts = ['scripts/build.ts', 'scripts/kamishibai-loader.ts', 'scripts/build-dsl-lessons.ts', 'scripts/lesson-dsl.ts',
        'scripts/editor-workspace.ts', 'scripts/story-base.ts', 'scripts/practice-assets.ts', 'scripts/build-block-practice.ts', 'scripts/cast-art.ts', 'scripts/block-lessons.ts'];
    const sources = Object.fromEntries(await Promise.all([...scripts, 'story/course.json'].map(async file =>
        [file, sha(await readFile(path.join(root, file)))])));
    for (const artifact of manifest.artifacts) sources[artifact.source] = artifact.sourceSha256;
    const record = {formatVersion: 1, title: course.title, issue: 'kubohiroya/turbowarp-plus-guides-editor#5',
        app: await readAppRelease(root), runtime: manifest.app, sources,
        artifact: manifest.artifacts.at(-1), artifacts: manifest.artifacts};
    await writeFile(path.join(root, 'docs/work/build-manifest.json'), JSON.stringify(record, null, 2) + '\n');
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    // --locale=en builds one locale; --draft accepts Japanese figures until they are redrawn.
    const locale = process.argv.find(a => a.startsWith('--locale='))?.slice(9);
    assert.ok(!locale || (await readLocales(root)).includes(locale), 'Unknown locale: ' + locale);
    await buildDslLessons({locale, draft: process.argv.includes('--draft')});
}

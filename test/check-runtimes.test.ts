// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import test from 'node:test';
import {checkDistribution, checkProject} from '../scripts/check-runtimes.ts';
import {runtimeReference} from '../scripts/kamishibai-loader.ts';

const bytes = 'pinned runtime';
const digest = createHash('sha256').update(bytes).digest('hex');
const version = '4.0.113';
const spec = runtimeReference(version, 'authoring', digest);
const project = {extensions: [spec.id], turboWarpPlus: {schemaVersion: 1, extensions: [spec]}};

function catalog(release = version) {
    const primary = runtimeReference(release, 'narrative', 'a'.repeat(64));
    const variant = runtimeReference(release, 'authoring', release === version ? digest : 'b'.repeat(64));
    return {schemaVersion: 1, revoked: [] as string[], extensions: [{
        id: spec.id, package: '@kubohiroya/turbowarp-kamishibai-app', version: release,
        unsandboxed: 'required', url: primary.source.url, sha256: primary.sha256,
        variants: [{url: variant.source.url, sha256: variant.sha256}]
    }]};
}

test('each project has one exact reference for its designated profile', () => {
    checkProject(project, spec);
    assert.throws(() => checkProject({...project, extensionURLs: {[spec.id]: 'data:text/javascript,code'}}, spec));
    assert.throws(() => checkProject({...project, extensions: [spec.id, 'other']}, spec));
    for (const extensions of [[], [spec, spec], [{...spec, execution: 'sandboxed'}],
        [{...spec, sha256: 'f'.repeat(64)}], [runtimeReference(version, 'playback', digest)],
        [{...spec, source: {...spec.source, url: spec.source.url.replace(version, 'latest')}}]]) {
        assert.throws(() => checkProject({...project, turboWarpPlus: {schemaVersion: 1, extensions}}, spec));
    }
});

test('the built-in guide cannot supply executable sources', () => {
    const guide = {extensions: ['kubohiroyaeditorguide']};
    checkProject(guide, null);
    assert.throws(() => checkProject({...guide, turboWarpPlus: project.turboWarpPlus}, null));
    assert.throws(() => checkProject({...guide, extensionURLs: {other: 'data:text/javascript,code'}}, null));
    assert.throws(() => checkProject(guide, spec));
});

test('a catalog update keeps the course pinned to the original bytes and URL', async () => {
    for (const release of [version, '4.0.114']) {
        const requests: string[] = [];
        await checkDistribution(catalog(release), spec, async (url, options) => {
            requests.push(String(url));
            assert.equal(options?.redirect, 'error');
            return new Response(bytes);
        });
        assert.deepEqual(requests, [spec.source.url]);
    }
});

test('missing, ambiguous, unapproved or inconsistent catalog records fail before download', async () => {
    const {extensions: [entry]} = catalog();
    const [variant] = entry.variants;
    let downloads = 0;
    for (const extensions of [[], [entry, entry], [{...entry, package: '@other/app'}],
        [{...entry, id: 'other'}], [{...entry, unsandboxed: 'optional'}], [{...entry, variants: []}],
        [{...entry, variants: [{...variant, url: variant.url + '?other'}]}],
        [{...entry, variants: [{...variant, sha256: 'c'.repeat(64)}]}]]) {
        await assert.rejects(checkDistribution({...catalog(), extensions}, spec, async () => {
            downloads++;
            return new Response(bytes);
        }));
    }
    assert.equal(downloads, 0);
});

test('revoked hashes, changed bytes and unavailable builds block publication after an update', async () => {
    const updated = catalog('4.0.114');
    for (const hash of [digest, updated.extensions[0].variants[0].sha256]) {
        await assert.rejects(checkDistribution({...updated, revoked: [hash]}, spec, async () => new Response(bytes)), /Revoked/);
    }
    await assert.rejects(checkDistribution(updated, spec, async () => new Response('changed')));
    await assert.rejects(checkDistribution(updated, spec, async () => new Response(bytes, {status: 404})), /404/);
    await assert.rejects(checkDistribution(updated, spec, async () => {throw new Error('offline');}), /offline/);
});

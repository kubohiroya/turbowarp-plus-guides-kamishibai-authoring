// SPDX-License-Identifier: MPL-2.0
const {syncAppVersionLabels} = await import('@kubohiroya/turbowarp-plus-guides-template/src/app-version-labels.mjs');
await syncAppVersionLabels();
const {buildIllustrations} = await import('./illustrations.ts');
await buildIllustrations(new URL('../', import.meta.url).pathname);
// The first-story exercise is derived from the starter, including its pinned runtime reference.
await import('./build-starter.ts');
await import('./build-talk-lessons.ts');
const {buildAll} = await import('./build-dsl-lessons.ts');
await buildAll();

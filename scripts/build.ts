// SPDX-License-Identifier: MPL-2.0
const {syncAppVersionLabels} = await import('./app-version-labels.ts');
await syncAppVersionLabels();
const {buildIllustrations} = await import('./illustrations.ts');
await buildIllustrations(new URL('../', import.meta.url).pathname);
// The first-story exercise is derived from the starter, including its pinned runtime reference.
await import('./build-starter.ts');
await import('./build-talk-lessons.ts');
const {buildDslLessons} = await import('./build-dsl-lessons.ts');
await buildDslLessons();

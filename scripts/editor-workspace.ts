// SPDX-License-Identifier: MPL-2.0
/** Learner exercises keep the stage in the drawer, so it stays visible while any sprite's code is open. */
export function editorWorkspace(project: any, panels: Record<string, object>, stage: 'drawer' | 'tab' = 'tab') {
    const views = Object.keys(panels);
    const drawer = stage === 'drawer';
    const signature = JSON.stringify(project.targets.map((target: any) =>
        JSON.stringify([target.isStage, target.isStage ? 'Stage' : target.name, target.costumes[0]?.assetId ?? ''])).sort());
    const lesson = {type: 'leaf', data: {id: 'lesson-group', views, activeView: 'lesson-practice'}, size: drawer ? 1000 : 660};
    const stageTab = {type: 'leaf', data: {id: 'lesson-stage', views: ['tw-plus-stage-display'],
        activeView: 'tw-plus-stage-display'}, size: 340};
    return {version: 1, savedAt: Date.UTC(2026, 11, 13), slices: {workspace: {
        version: 1, project: signature,
        grid: {root: {type: 'branch', data: drawer ? [lesson] : [lesson, stageTab], size: 700},
            width: 1000, height: 700, orientation: 'HORIZONTAL'},
        activeGroup: 'lesson-group', editingView: 'lesson-practice',
        panels: {...panels, ...(!drawer && {'tw-plus-stage-display': {kind: 'stage'}})},
        stageDrawer: drawer ? {open: true, selected: true, pinned: true} :
            {open: false, selected: false, pinned: false, width: 490}
    }}};
}

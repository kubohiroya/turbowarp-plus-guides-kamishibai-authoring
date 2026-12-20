// SPDX-License-Identifier: MPL-2.0
export function editorWorkspace(project: any, panels: Record<string, object>) {
    const views = Object.keys(panels);
    const signature = JSON.stringify(project.targets.map((target: any) =>
        JSON.stringify([target.isStage, target.isStage ? 'Stage' : target.name, target.costumes[0]?.assetId ?? ''])).sort());
    return {version: 1, savedAt: Date.UTC(2026, 11, 13), slices: {workspace: {
        version: 1, project: signature,
        grid: {root: {type: 'branch', data: [{type: 'leaf', data: {
            id: 'lesson-group', views, activeView: 'lesson-practice'
        }, size: 660}, {type: 'leaf', data: {id: 'lesson-stage', views: ['tw-plus-stage-display'],
            activeView: 'tw-plus-stage-display'}, size: 340}], size: 700}, width: 1000, height: 700, orientation: 'HORIZONTAL'},
        activeGroup: 'lesson-group', editingView: 'lesson-practice',
        panels: {...panels,
            'tw-plus-stage-display': {kind: 'stage'}},
        stageDrawer: {open: false, selected: false, pinned: false, width: 490}
    }}};
}

export interface PresetCommand {
  label: string;
  command: string;
  ready: boolean;
}

export interface PresetCategory {
  name: string;
  presets: PresetCommand[];
}

export const AI_PRESET_CATEGORIES: PresetCategory[] = [
  {
    name: 'Add Widgets',
    presets: [
      { label: 'Green Cross', command: 'Add a green cross widget', ready: true },
      { label: 'Produced Units', command: 'Add a produced units widget', ready: true },
      { label: 'Calendar Quality', command: 'Add a calendar quality widget', ready: true },
      { label: 'Calendar Cost', command: 'Add a calendar cost widget', ready: true },
      { label: 'Calendar Delivery', command: 'Add a calendar delivery widget', ready: true },
      { label: 'Calendar People', command: 'Add a calendar people widget', ready: true },
      { label: 'SQCDP Overview', command: 'Add a SQCDP widget', ready: true },
      { label: 'Todo List', command: 'Add a todo widget', ready: true },
      { label: '5S Audit', command: 'Add a 5S audit widget', ready: true },
      { label: 'Attendance', command: 'Add an attendance widget', ready: true },
    ],
  },
  {
    name: 'Move & Arrange',
    presets: [
      { label: 'Move to top right', command: 'Move the last widget to the top right', ready: true },
      { label: 'Move to top left', command: 'Move the last widget to the top left', ready: true },
      { label: 'Move to center', command: 'Move the last widget to the center', ready: true },
      { label: 'Move to bottom', command: 'Move the last widget to the bottom left', ready: true },
    ],
  },
  {
    name: 'Resize',
    presets: [
      { label: 'Make wider', command: 'Make the last widget wider', ready: true },
      { label: 'Make taller', command: 'Make the last widget taller', ready: true },
      { label: 'Make larger', command: 'Make the last widget larger', ready: true },
      { label: 'Make smaller', command: 'Make the last widget smaller', ready: true },
    ],
  },
  {
    name: 'Remove',
    presets: [
      { label: 'Delete last widget', command: 'Delete the last widget', ready: true },
      { label: 'Delete by type...', command: 'Delete the green cross widget', ready: true },
    ],
  },
  {
    name: 'Default Boards',
    presets: [
      { label: 'Standup', command: 'Standup', ready: true },
      { label: 'Weekly Performance Review', command: 'Weekly Performance Review', ready: true },
      { label: 'Improvement Meeting', command: 'Improvement Meeting', ready: true },
      { label: 'Workplace Organization', command: 'Workplace Organization', ready: true },
      { label: 'Shift Planning', command: 'Shift Planning', ready: true },
    ],
  },
];

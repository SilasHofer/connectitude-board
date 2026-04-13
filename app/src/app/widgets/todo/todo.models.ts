export interface TodoBoard {
  id: string;
  name: string;
  columns: Column[];
}

export interface Column {
  id: string;
  name: string;
  order: number;
  tasks: Task[];
}

export interface Task {
  id: string;
  title: string;
  description: string;
  order: number;
  createdAt?: string;
  updatedAt?: string;
  assignees?: User[];
}

export interface User {
  id: string;
  name: string;
  avatarUrl?: string;
}

export const DEFAULT_TODO_USERS: User[] = [
  { id: '1', name: 'Felix Cenusa' },
  { id: '2', name: 'Daniel Mohagheghifard' },
  { id: '3', name: 'Elias Bakhshi' },
  { id: '4', name: 'Adam Larsson' },
  { id: '5', name: 'Alexander Sundvisson' },
  { id: '6', name: 'Silas Hofer' },
  { id: '7', name: 'Marcus Ahlin' },
  { id: '8', name: 'William Stenqvist' },
  { id: '9', name: 'Nasrollah Moahammadi' },
  { id: '10', name: 'Daniel Svensson' },
];

export function createDefaultTodoBoard(): TodoBoard {
  return {
    id: '1',
    name: 'My Todo Board',
    columns: [
      { id: 'col-1', name: 'To Do', order: 0, tasks: [] },
      { id: 'col-2', name: 'Doing', order: 1, tasks: [] },
      { id: 'col-3', name: 'Done', order: 2, tasks: [] },
    ],
  };
}

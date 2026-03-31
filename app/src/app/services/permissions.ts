export const APP_ROLES = {
  kiosk: 'kiosk',
  operator: 'operator',
  teamLeader: 'team_leader',
  admin: 'admin',
} as const;

export const APP_PERMISSIONS = {
  layoutView: 'layout.view',
  layoutEdit: 'layout.edit',
  layoutDelete: 'layout.delete',
  layoutManage: 'layout.manage',
  userManage: 'user.manage',
  facilityEdit: 'facility.edit',
  roomEdit: 'room.edit',
  boardEdit: 'board.edit',
} as const;

export type AppPermission = typeof APP_PERMISSIONS[keyof typeof APP_PERMISSIONS];
export type AppRole = typeof APP_ROLES[keyof typeof APP_ROLES];

export const ROLE_OPTIONS: ReadonlyArray<{ value: AppRole; label: string }> = [
  { value: APP_ROLES.kiosk, label: 'Kiosk' },
  { value: APP_ROLES.operator, label: 'Operator' },
  { value: APP_ROLES.teamLeader, label: 'Team Leader' },
  { value: APP_ROLES.admin, label: 'Admin' },
];

export const ALL_ROLES: readonly AppRole[] = Object.values(APP_ROLES);

export const PERMISSION_ROLE_MAP: Record<AppPermission, readonly AppRole[]> = {
  [APP_PERMISSIONS.layoutView]: [APP_ROLES.kiosk, APP_ROLES.operator, APP_ROLES.teamLeader, APP_ROLES.admin],
  [APP_PERMISSIONS.layoutEdit]: [APP_ROLES.teamLeader, APP_ROLES.admin],
  [APP_PERMISSIONS.layoutDelete]: [APP_ROLES.teamLeader, APP_ROLES.admin],
  [APP_PERMISSIONS.layoutManage]: [APP_ROLES.admin],
  [APP_PERMISSIONS.userManage]: [APP_ROLES.admin],
  [APP_PERMISSIONS.facilityEdit]: [APP_ROLES.teamLeader, APP_ROLES.admin],
  [APP_PERMISSIONS.roomEdit]: [APP_ROLES.teamLeader, APP_ROLES.admin],
  [APP_PERMISSIONS.boardEdit]: [APP_ROLES.teamLeader, APP_ROLES.admin],
};

export const DEFAULT_ROLE: AppRole = APP_ROLES.operator;

export function isAppRole(value: string | null): value is AppRole {
  return value !== null && ALL_ROLES.includes(value as AppRole);
}

export function getPermissionsForRole(role: AppRole): AppPermission[] {
  return (Object.entries(PERMISSION_ROLE_MAP) as [AppPermission, readonly AppRole[]][])
    .filter(([, roles]) => roles.includes(role))
    .map(([permission]) => permission);
}
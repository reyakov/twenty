export type WorkspaceMemberGroupMaps = {
  workspaceMemberGroupIdByWorkspaceMemberId: Record<string, string>;
  workspaceMemberIdsByWorkspaceMemberGroupId: Record<string, string[]>;
};

export type GroupRecordsRestriction =
  | { kind: 'unrestricted' }
  | { kind: 'no-records' }
  | {
      kind: 'created-by-group-members';
      allowedCreatedByWorkspaceMemberIds: string[];
    };

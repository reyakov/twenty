import { type ObjectRecord } from 'twenty-shared/types';

import { isRecordOwnedByWorkspaceMember } from 'src/engine/core-modules/record-ownership/utils/is-record-owned-by-workspace-member.util';

const MEMBER_ID = 'member-id';
const OTHER_MEMBER_ID = 'other-member-id';

const buildRecord = (record: Partial<ObjectRecord>): ObjectRecord => ({
  createdByWorkspaceMemberId: 'creator-id',
  ...record,
  id: 'record-id',
});

describe('isRecordOwnedByWorkspaceMember', () => {
  it('should match any member in the owner set', () => {
    expect(
      isRecordOwnedByWorkspaceMember({
        record: buildRecord({}),
        ownerWorkspaceMemberIds: new Set([OTHER_MEMBER_ID, MEMBER_ID]),
        workspaceMemberId: MEMBER_ID,
      }),
    ).toBe(true);
  });

  it('should not match the creator once another member owns the record', () => {
    expect(
      isRecordOwnedByWorkspaceMember({
        record: buildRecord({ createdByWorkspaceMemberId: MEMBER_ID }),
        ownerWorkspaceMemberIds: new Set([OTHER_MEMBER_ID]),
        workspaceMemberId: MEMBER_ID,
      }),
    ).toBe(false);
  });

  it('should fall back to the creator when no owner is set', () => {
    expect(
      isRecordOwnedByWorkspaceMember({
        record: buildRecord({ createdByWorkspaceMemberId: MEMBER_ID }),
        ownerWorkspaceMemberIds: new Set(),
        workspaceMemberId: MEMBER_ID,
      }),
    ).toBe(true);
  });

  it('should never match a non member caller', () => {
    expect(
      isRecordOwnedByWorkspaceMember({
        record: buildRecord({ createdByWorkspaceMemberId: MEMBER_ID }),
        ownerWorkspaceMemberIds: new Set([MEMBER_ID]),
        workspaceMemberId: undefined,
      }),
    ).toBe(false);
  });
});

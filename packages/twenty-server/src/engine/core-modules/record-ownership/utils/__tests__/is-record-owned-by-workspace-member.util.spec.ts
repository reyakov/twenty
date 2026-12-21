import { type ObjectRecord } from 'twenty-shared/types';

import {
  getRecordOwnerWorkspaceMemberId,
  isRecordOwnedByWorkspaceMember,
} from 'src/engine/core-modules/record-ownership/utils/is-record-owned-by-workspace-member.util';
import { type OrmFlatFieldMetadata } from 'src/engine/metadata-modules/flat-field-metadata/types/orm-flat-field-metadata.type';

const MEMBER_ID = 'member-id';
const RECORD_ID = 'record-id';
const OWNER_FIELD = {
  id: 'owner-field-id',
  name: 'accountOwner',
} as OrmFlatFieldMetadata;

const buildRecord = (record: Partial<ObjectRecord>): ObjectRecord => ({
  createdByWorkspaceMemberId: 'creator-id',
  ...record,
  id: RECORD_ID,
});

describe('isRecordOwnedByWorkspaceMember', () => {
  it('should match the member named by the owner column', () => {
    const record = buildRecord({ accountOwnerId: MEMBER_ID });

    expect(
      isRecordOwnedByWorkspaceMember({
        record,
        ownerFieldMetadata: OWNER_FIELD,
        workspaceMemberId: MEMBER_ID,
      }),
    ).toBe(true);
  });

  it('should match the member held by the loaded owner relation', () => {
    const record = buildRecord({ accountOwner: { id: MEMBER_ID } });

    expect(
      isRecordOwnedByWorkspaceMember({
        record,
        ownerFieldMetadata: OWNER_FIELD,
        workspaceMemberId: MEMBER_ID,
      }),
    ).toBe(true);
  });

  it('should not match the creator once another member owns the record', () => {
    const record = buildRecord({
      accountOwnerId: 'another-member-id',
      createdByWorkspaceMemberId: MEMBER_ID,
    });

    expect(
      isRecordOwnedByWorkspaceMember({
        record,
        ownerFieldMetadata: OWNER_FIELD,
        workspaceMemberId: MEMBER_ID,
      }),
    ).toBe(false);
  });

  it('should fall back to the creator when the owner is empty', () => {
    const record = buildRecord({ createdByWorkspaceMemberId: MEMBER_ID });

    expect(
      getRecordOwnerWorkspaceMemberId({
        record,
        ownerFieldMetadata: OWNER_FIELD,
      }),
    ).toBeNull();
    expect(
      isRecordOwnedByWorkspaceMember({
        record,
        ownerFieldMetadata: OWNER_FIELD,
        workspaceMemberId: MEMBER_ID,
      }),
    ).toBe(true);
  });

  it('should fall back to the creator when the object has no owner field', () => {
    const record = buildRecord({ createdByWorkspaceMemberId: MEMBER_ID });

    expect(
      getRecordOwnerWorkspaceMemberId({
        record,
        ownerFieldMetadata: undefined,
      }),
    ).toBeUndefined();
    expect(
      isRecordOwnedByWorkspaceMember({
        record,
        ownerFieldMetadata: undefined,
        workspaceMemberId: MEMBER_ID,
      }),
    ).toBe(true);
  });

  it('should never match a non member caller', () => {
    const record = buildRecord({
      accountOwnerId: MEMBER_ID,
      createdByWorkspaceMemberId: MEMBER_ID,
    });

    expect(
      isRecordOwnedByWorkspaceMember({
        record,
        ownerFieldMetadata: OWNER_FIELD,
        workspaceMemberId: undefined,
      }),
    ).toBe(false);
  });
});

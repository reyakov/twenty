import { FieldMetadataType, RelationType, RecordFilterOperand } from '@/types';
import { type RecordFilter } from '@/utils';
import {
  type FieldShared,
  turnRecordFilterIntoRecordGqlOperationFilter,
} from '@/utils/filter/turnRecordFilterIntoGqlOperationFilter';

const OWNER_FIELD_ID = 'f-owner';
const JUNCTION_WORKSPACE_MEMBER_FIELD_ID = 'f-junction-workspace-member';
const OWNER_ID = '550e8400-e29b-41d4-a716-446655440000';

const fields: FieldShared[] = [
  {
    id: OWNER_FIELD_ID,
    name: 'accountOwner',
    type: FieldMetadataType.RELATION,
    label: 'Account Owner',
    settings: {
      relationType: RelationType.ONE_TO_MANY,
      junctionTargetFieldId: JUNCTION_WORKSPACE_MEMBER_FIELD_ID,
    },
  },
  {
    id: JUNCTION_WORKSPACE_MEMBER_FIELD_ID,
    name: 'workspaceMember',
    type: FieldMetadataType.RELATION,
    label: 'Workspace Member',
    relation: {
      sourceObjectMetadata: { id: 'o-record-owner' },
      targetObjectMetadata: {
        id: 'o-workspace-member',
        nameSingular: 'workspaceMember',
        namePlural: 'workspaceMembers',
      },
    },
  },
];

const fieldMetadataItemById = new Map(fields.map((field) => [field.id, field]));

const makeFilter = (
  operand: RecordFilterOperand,
  value: string,
  relationTargetFieldMetadataId?: string,
): RecordFilter => ({
  id: 'record-filter-id',
  fieldMetadataId: OWNER_FIELD_ID,
  value,
  operand,
  ...(relationTargetFieldMetadataId ? { relationTargetFieldMetadataId } : {}),
});

describe('turnRecordFilterIntoRecordGqlOperationFilter - owner junction', () => {
  it('filters on any owner through the junction workspace member', () => {
    const result = turnRecordFilterIntoRecordGqlOperationFilter({
      filterValueDependencies: {},
      recordFilter: makeFilter(
        RecordFilterOperand.IS,
        JSON.stringify({ selectedRecordIds: [OWNER_ID] }),
      ),
      fieldMetadataItemById,
    });

    expect(result).toEqual({
      accountOwner: {
        workspaceMemberId: { in: [OWNER_ID] },
      },
    });
  });

  it('compiles IS_NOT to a negated owner match so ownerless records are kept', () => {
    const result = turnRecordFilterIntoRecordGqlOperationFilter({
      filterValueDependencies: {},
      recordFilter: makeFilter(
        RecordFilterOperand.IS_NOT,
        JSON.stringify({ selectedRecordIds: [OWNER_ID] }),
      ),
      fieldMetadataItemById,
    });

    expect(result).toEqual({
      not: {
        accountOwner: {
          workspaceMemberId: { in: [OWNER_ID] },
        },
      },
    });
  });

  it.each([
    [
      RecordFilterOperand.IS_EMPTY,
      { not: { accountOwner: { id: { is: 'NOT_NULL' } } } },
    ],
    [
      RecordFilterOperand.IS_NOT_EMPTY,
      { accountOwner: { id: { is: 'NOT_NULL' } } },
    ],
  ])('compiles %s against the owner junction records', (operand, expected) => {
    const result = turnRecordFilterIntoRecordGqlOperationFilter({
      filterValueDependencies: {},
      recordFilter: makeFilter(operand, ''),
      fieldMetadataItemById,
    });

    expect(result).toEqual(expected);
  });

  it('supports an explicit junction target field to filter through a related record', () => {
    const result = turnRecordFilterIntoRecordGqlOperationFilter({
      filterValueDependencies: {},
      recordFilter: makeFilter(
        RecordFilterOperand.IS,
        JSON.stringify({ selectedRecordIds: [OWNER_ID] }),
        JUNCTION_WORKSPACE_MEMBER_FIELD_ID,
      ),
      fieldMetadataItemById,
    });

    expect(result).toEqual({
      accountOwner: {
        workspaceMemberId: { in: [OWNER_ID] },
      },
    });
  });
});

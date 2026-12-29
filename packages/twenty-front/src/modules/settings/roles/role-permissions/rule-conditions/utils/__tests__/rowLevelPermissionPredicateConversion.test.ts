import { isDefined } from 'twenty-shared/utils';

import {
  convertPredicateToRecordFilter,
  convertRecordFilterToPredicate,
} from '@/settings/roles/role-permissions/rule-conditions/utils/rowLevelPermissionPredicateConversion';
import {
  type RowLevelPermissionPredicate,
  RowLevelPermissionPredicateOperand,
} from '~/generated-metadata/graphql';
import { getMockFieldMetadataItemOrThrow } from '~/testing/utils/getMockFieldMetadataItemOrThrow';
import { getMockObjectMetadataItemOrThrow } from '~/testing/utils/getMockObjectMetadataItemOrThrow';

const COMPANY_ID_FIELD = getMockFieldMetadataItemOrThrow({
  objectMetadataItem: getMockObjectMetadataItemOrThrow('company'),
  fieldName: 'id',
});

const OPPORTUNITY_OWNER_FIELD = getMockFieldMetadataItemOrThrow({
  objectMetadataItem: getMockObjectMetadataItemOrThrow('opportunity'),
  fieldName: 'owner',
});

const WORKSPACE_MEMBER_ID_FIELD = getMockFieldMetadataItemOrThrow({
  objectMetadataItem: getMockObjectMetadataItemOrThrow('workspaceMember'),
  fieldName: 'id',
});

const MEMBERSHIP_PREDICATE: RowLevelPermissionPredicate = {
  __typename: 'RowLevelPermissionPredicate',
  id: 'predicate-id',
  fieldMetadataId: COMPANY_ID_FIELD.id,
  objectMetadataId: 'company-object',
  roleId: 'role-id',
  operand: RowLevelPermissionPredicateOperand.IS,
  value: null,
  workspaceMemberFieldMetadataId: 'membership-company-field',
  workspaceMemberSubFieldName: null,
  workspaceMemberRelationFieldMetadataId: 'member-memberships-field',
  workspaceMemberRelationFilterFieldMetadataId: 'membership-role-field',
  workspaceMemberRelationFilterValues: ['LEAD'],
};

describe('rowLevelPermissionPredicateConversion', () => {
  it('should keep the member relation of a dynamic value through an edit', () => {
    const recordFilter = convertPredicateToRecordFilter(
      MEMBERSHIP_PREDICATE,
      COMPANY_ID_FIELD,
    );

    const predicate = isDefined(recordFilter)
      ? convertRecordFilterToPredicate(
          recordFilter,
          'role-id',
          'company-object',
        )
      : null;

    expect(predicate).toEqual(
      expect.objectContaining({
        workspaceMemberFieldMetadataId: 'membership-company-field',
        workspaceMemberRelationFieldMetadataId: 'member-memberships-field',
        workspaceMemberRelationFilterFieldMetadataId: 'membership-role-field',
        workspaceMemberRelationFilterValues: ['LEAD'],
      }),
    );
  });

  it('should keep a relation traversal through an edit', () => {
    const relationPredicate: RowLevelPermissionPredicate = {
      ...MEMBERSHIP_PREDICATE,
      fieldMetadataId: WORKSPACE_MEMBER_ID_FIELD.id,
      relationFieldMetadataId: OPPORTUNITY_OWNER_FIELD.id,
    };

    const recordFilter = convertPredicateToRecordFilter(
      relationPredicate,
      WORKSPACE_MEMBER_ID_FIELD,
      OPPORTUNITY_OWNER_FIELD,
    );

    expect(recordFilter).toEqual(
      expect.objectContaining({
        fieldMetadataId: OPPORTUNITY_OWNER_FIELD.id,
        relationTargetFieldMetadataId: WORKSPACE_MEMBER_ID_FIELD.id,
        label: `${OPPORTUNITY_OWNER_FIELD.label} → ${WORKSPACE_MEMBER_ID_FIELD.label}`,
      }),
    );

    const predicate = isDefined(recordFilter)
      ? convertRecordFilterToPredicate(
          recordFilter,
          'role-id',
          'opportunity-object',
        )
      : null;

    expect(predicate).toEqual(
      expect.objectContaining({
        fieldMetadataId: WORKSPACE_MEMBER_ID_FIELD.id,
        relationFieldMetadataId: OPPORTUNITY_OWNER_FIELD.id,
        workspaceMemberFieldMetadataId: 'membership-company-field',
      }),
    );
  });
});

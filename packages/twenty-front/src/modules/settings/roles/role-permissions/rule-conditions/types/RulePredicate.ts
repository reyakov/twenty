/* @license Enterprise */

import { type RowLevelPermissionPredicate } from '~/generated-metadata/graphql';

export type RulePredicate = Pick<
  RowLevelPermissionPredicate,
  | 'id'
  | 'fieldMetadataId'
  | 'relationFieldMetadataId'
  | 'operand'
  | 'value'
  | 'subFieldName'
  | 'rowLevelPermissionPredicateGroupId'
  | 'positionInRowLevelPermissionPredicateGroup'
  | 'workspaceMemberFieldMetadataId'
  | 'workspaceMemberSubFieldName'
  | 'workspaceMemberRelationFieldMetadataId'
  | 'workspaceMemberRelationFilterFieldMetadataId'
  | 'workspaceMemberRelationFilterValues'
>;

import { randomBytes } from 'node:crypto';

import { type FlatObjectMetadata } from 'src/engine/metadata-modules/flat-object-metadata/types/flat-object-metadata.type';
import { type PermissionsMetadataMaps } from 'src/engine/permissions/internal/combine/types/permissions-access-request.type';
import { resolveGroupRecordsRestriction } from 'src/engine/permissions/internal/group-records-restriction/utils/resolve-group-records-restriction.util';
import { CREATED_BY_WORKSPACE_MEMBER_ID_COLUMN_NAME } from 'src/engine/permissions/internal/record-permission-repository/constants/created-by-workspace-member-id-column-name.constant';
import { type PermissionsPrincipalsWithRolesContext } from 'src/engine/permissions/principal/types/permissions-principals-with-roles-context.type';
import { type SQLCondition } from 'src/engine/permissions/types/sql-condition.type';
import { type RoleRecordsPermissions } from 'src/engine/permissions/types/role-records-permissions.type';
import { escapeIdentifier } from 'src/engine/workspace-manager/workspace-migration/utils/remove-sql-injection.util';

export const buildGroupRecordsRestrictionSQLCondition = ({
  tableAlias,
  allowedCreatedByWorkspaceMemberIds,
}: {
  tableAlias: string;
  allowedCreatedByWorkspaceMemberIds: string[];
}): SQLCondition => {
  const parameterName = `groupRecordCreatorWorkspaceMemberIds_${randomBytes(5).toString('hex')}`;

  return {
    sql: `${escapeIdentifier(tableAlias)}.${escapeIdentifier(CREATED_BY_WORKSPACE_MEMBER_ID_COLUMN_NAME)} = ANY(CAST(:${parameterName} AS uuid[]))`,
    parameters: { [parameterName]: allowedCreatedByWorkspaceMemberIds },
  };
};

// `true` when the restriction adds no clause, `false` when no record may be returned
export const buildGroupRecordsRestrictionSQLConditionOrTrue = ({
  tableAlias,
  ...request
}: {
  tableAlias?: string;
  principals: Pick<PermissionsPrincipalsWithRolesContext, 'mainPrincipal'>;
  metadataMaps: Pick<PermissionsMetadataMaps, 'workspaceMemberGroupMaps'>;
  computedRecordPermissions: Pick<
    RoleRecordsPermissions,
    'restrictRecordsToGroup'
  >;
  flatObjectMetadata: Pick<
    FlatObjectMetadata,
    'isSystem' | 'universalIdentifier' | 'nameSingular'
  >;
}): SQLCondition | boolean => {
  const restriction = resolveGroupRecordsRestriction(request);

  if (restriction.kind === 'no-records') {
    return false;
  }

  if (restriction.kind === 'unrestricted') {
    return true;
  }

  return buildGroupRecordsRestrictionSQLCondition({
    tableAlias: tableAlias ?? request.flatObjectMetadata.nameSingular,
    allowedCreatedByWorkspaceMemberIds:
      restriction.allowedCreatedByWorkspaceMemberIds,
  });
};

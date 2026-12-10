import { isDefined } from 'twenty-shared/utils';

import { type FlatObjectMetadata } from 'src/engine/metadata-modules/flat-object-metadata/types/flat-object-metadata.type';
import { type GroupRecordsRestriction } from 'src/engine/permissions/internal/group-records-restriction/types/group-records-restriction.type';
import { isObjectSubjectToGroupRecordsRestriction } from 'src/engine/permissions/internal/group-records-restriction/utils/is-object-subject-to-group-records-restriction.util';
import { type PermissionsMetadataMaps } from 'src/engine/permissions/internal/combine/types/permissions-access-request.type';
import { isPermissionMainPrincipalWorkspaceMember } from 'src/engine/permissions/internal/principal/utils/is-permission-main-principal-workspace-member.util';
import { type PermissionsPrincipalsWithRolesContext } from 'src/engine/permissions/principal/types/permissions-principals-with-roles-context.type';
import { type RoleRecordsPermissions } from 'src/engine/permissions/types/role-records-permissions.type';

const UNRESTRICTED: GroupRecordsRestriction = { kind: 'unrestricted' };

export const resolveGroupRecordsRestriction = ({
  principals,
  metadataMaps,
  computedRecordPermissions,
  flatObjectMetadata,
}: {
  principals: Pick<PermissionsPrincipalsWithRolesContext, 'mainPrincipal'>;
  metadataMaps: Pick<PermissionsMetadataMaps, 'workspaceMemberGroupMaps'>;
  computedRecordPermissions: Pick<
    RoleRecordsPermissions,
    'restrictRecordsToGroup'
  >;
  flatObjectMetadata: Pick<
    FlatObjectMetadata,
    'isSystem' | 'universalIdentifier'
  >;
}): GroupRecordsRestriction => {
  if (
    computedRecordPermissions.restrictRecordsToGroup !== true ||
    !isObjectSubjectToGroupRecordsRestriction({ flatObjectMetadata })
  ) {
    return UNRESTRICTED;
  }

  const { mainPrincipal } = principals;

  // API keys, agents and applications have no group, so a role limited to a group leaves them nothing
  if (!isPermissionMainPrincipalWorkspaceMember(mainPrincipal)) {
    return { kind: 'no-records' };
  }

  const workspaceMemberGroupId =
    metadataMaps.workspaceMemberGroupMaps
      ?.workspaceMemberGroupIdByWorkspaceMemberId[
      mainPrincipal.workspaceMemberId
    ];

  if (!isDefined(workspaceMemberGroupId)) {
    return UNRESTRICTED;
  }

  return {
    kind: 'created-by-group-members',
    allowedCreatedByWorkspaceMemberIds: metadataMaps.workspaceMemberGroupMaps
      ?.workspaceMemberIdsByWorkspaceMemberGroupId[workspaceMemberGroupId] ?? [
      mainPrincipal.workspaceMemberId,
    ],
  };
};

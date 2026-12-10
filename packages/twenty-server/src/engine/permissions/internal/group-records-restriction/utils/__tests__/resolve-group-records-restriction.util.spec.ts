import { STANDARD_OBJECTS } from 'twenty-shared/metadata';

import { type WorkspaceMemberGroupMaps } from 'src/engine/core-modules/workspace-member-group/types/workspace-member-group-maps.type';
import { resolveGroupRecordsRestriction } from 'src/engine/permissions/internal/group-records-restriction/utils/resolve-group-records-restriction.util';
import { type PermissionsPrincipalsWithRolesContext } from 'src/engine/permissions/principal/types/permissions-principals-with-roles-context.type';

const GROUP_ID = 'group-1';
const MEMBER_ID = 'member-1';

const workspaceMemberGroupMaps: WorkspaceMemberGroupMaps = {
  workspaceMemberGroupIdByWorkspaceMemberId: { [MEMBER_ID]: GROUP_ID },
  workspaceMemberIdsByWorkspaceMemberGroupId: {
    [GROUP_ID]: [MEMBER_ID, 'member-2'],
  },
};

const company = { isSystem: false, universalIdentifier: 'company' };

const buildPrincipals = ({
  type,
  workspaceMemberId = MEMBER_ID,
}: {
  type: 'workspaceMember' | 'apiKey';
  workspaceMemberId?: string;
}): Pick<PermissionsPrincipalsWithRolesContext, 'mainPrincipal'> =>
  type === 'workspaceMember'
    ? {
        mainPrincipal: {
          type,
          roleIds: ['role-1'],
          workspaceMemberId,
        },
      }
    : { mainPrincipal: { type, roleIds: ['role-1'], apiKeyId: 'api-key-1' } };

describe('resolveGroupRecordsRestriction', () => {
  const resolve = ({
    restrictRecordsToGroup = true,
    flatObjectMetadata = company,
    principals = buildPrincipals({ type: 'workspaceMember' }),
  }: {
    restrictRecordsToGroup?: boolean;
    flatObjectMetadata?: { isSystem: boolean; universalIdentifier: string };
    principals?: Pick<PermissionsPrincipalsWithRolesContext, 'mainPrincipal'>;
  }) =>
    resolveGroupRecordsRestriction({
      principals,
      metadataMaps: { workspaceMemberGroupMaps },
      computedRecordPermissions: { restrictRecordsToGroup },
      flatObjectMetadata,
    });

  it('leaves records unrestricted when the role is not limited to a group', () => {
    expect(resolve({ restrictRecordsToGroup: false })).toEqual({
      kind: 'unrestricted',
    });
  });

  it('gives a principal that cannot be in a group no record', () => {
    expect(
      resolve({ principals: buildPrincipals({ type: 'apiKey' }) }),
    ).toEqual({ kind: 'no-records' });
  });

  it('leaves a member without a group unrestricted', () => {
    expect(
      resolve({
        principals: buildPrincipals({
          type: 'workspaceMember',
          workspaceMemberId: 'member-4',
        }),
      }),
    ).toEqual({ kind: 'unrestricted' });
  });

  it('keeps a member of a group to the records created by its members', () => {
    expect(resolve({})).toEqual({
      kind: 'created-by-group-members',
      allowedCreatedByWorkspaceMemberIds: [MEMBER_ID, 'member-2'],
    });
  });

  it('limits custom objects', () => {
    expect(
      resolve({
        flatObjectMetadata: {
          isSystem: false,
          universalIdentifier: 'custom-object',
        },
      }).kind,
    ).toBe('created-by-group-members');
  });

  it('leaves system objects and dashboards unrestricted', () => {
    expect(
      resolve({
        flatObjectMetadata: {
          isSystem: true,
          universalIdentifier: 'attachment',
        },
      }),
    ).toEqual({ kind: 'unrestricted' });
    expect(
      resolve({
        flatObjectMetadata: {
          isSystem: false,
          universalIdentifier: STANDARD_OBJECTS.dashboard.universalIdentifier,
        },
      }),
    ).toEqual({ kind: 'unrestricted' });
  });
});

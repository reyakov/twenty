import { SettingsWorkspaceMemberGroupRow } from '@/settings/members/components/groups/SettingsWorkspaceMemberGroupRow';
import { TableBody } from '@/ui/layout/table/components/TableBody';
import { Table } from '@/ui/layout/table/components/Table';
import { TableCell } from '@/ui/layout/table/components/TableCell';
import { TableFooter } from '@/ui/layout/table/components/TableFooter';
import { TableHeader } from '@/ui/layout/table/components/TableHeader';
import { TableRow } from '@/ui/layout/table/components/TableRow';
import { useMutation, useQuery } from '@apollo/client/react';
import { styled } from '@linaria/react';
import { useLingui } from '@lingui/react/macro';
import { useToast } from 'twenty-ui/components/feedback';
import { Section } from 'twenty-ui/components/layout';
import { IconPlus } from 'twenty-ui/icon';
import { Button } from 'twenty-ui/primitives/input';
import { themeCssVariables } from 'twenty-ui/theme';
import {
  CreateWorkspaceMemberGroupDocument,
  GetWorkspaceMemberGroupsDocument,
} from '~/generated-metadata/graphql';

const StyledTableRows = styled.div`
  padding-bottom: ${themeCssVariables.spacing[2]};
  padding-top: ${themeCssVariables.spacing[2]};
`;

const buildUnusedGroupName = (
  existingGroupNames: string[],
  baseName: string,
) => {
  if (!existingGroupNames.includes(baseName)) {
    return baseName;
  }

  let suffix = 2;

  while (existingGroupNames.includes(`${baseName} ${suffix}`)) {
    suffix += 1;
  }

  return `${baseName} ${suffix}`;
};

export const SettingsWorkspaceMembersGroupsTab = () => {
  const { t } = useLingui();
  const { enqueueToast } = useToast();
  const { data, loading } = useQuery(GetWorkspaceMemberGroupsDocument);
  const [createWorkspaceMemberGroup] = useMutation(
    CreateWorkspaceMemberGroupDocument,
  );

  const workspaceMemberGroups = data?.workspaceMemberGroups ?? [];

  const handleCreateGroup = async () => {
    try {
      await createWorkspaceMemberGroup({
        variables: {
          input: {
            name: buildUnusedGroupName(
              workspaceMemberGroups.map(({ name }) => name),
              t`Untitled group`,
            ),
            workspaceMemberIds: [],
          },
        },
        refetchQueries: ['GetWorkspaceMemberGroups'],
      });
    } catch (error) {
      enqueueToast({
        status: 'error',
        children:
          error instanceof Error ? error.message : t`Failed to create group`,
      });
    }
  };

  return (
    <Section.Root>
      <Section.Header
        title={t`Groups`}
        description={t`Members of a group see only records created by their group when their role is set to Group only`}
      />
      <Table>
        <TableRow gridAutoColumns="332px 3fr 40px">
          <TableHeader>{t`Name`}</TableHeader>
          <TableHeader>{t`Members`}</TableHeader>
          <TableHeader />
        </TableRow>
        <TableBody>
          <StyledTableRows>
            {!loading && workspaceMemberGroups.length === 0 ? (
              <TableCell color={themeCssVariables.font.color.tertiary}>
                {t`No groups yet`}
              </TableCell>
            ) : (
              workspaceMemberGroups.map((workspaceMemberGroup) => (
                <SettingsWorkspaceMemberGroupRow
                  key={workspaceMemberGroup.id}
                  workspaceMemberGroup={workspaceMemberGroup}
                />
              ))
            )}
          </StyledTableRows>
        </TableBody>
      </Table>
      <TableFooter>
        <Button
          startIcon={<IconPlus />}
          size="sm"
          variant="outline"
          onClick={handleCreateGroup}
        >
          {t`Create group`}
        </Button>
      </TableFooter>
    </Section.Root>
  );
};

import { SettingsWorkspaceMemberGroupRow } from '@/settings/members/components/groups/SettingsWorkspaceMemberGroupRow';
import { NavigationButton } from '@/ui/input/components/NavigationButton';
import { TableBody } from '@/ui/layout/table/components/TableBody';
import { Table } from '@/ui/layout/table/components/Table';
import { TableCell } from '@/ui/layout/table/components/TableCell';
import { TableFooter } from '@/ui/layout/table/components/TableFooter';
import { TableHeader } from '@/ui/layout/table/components/TableHeader';
import { TableRow } from '@/ui/layout/table/components/TableRow';
import { useQuery } from '@apollo/client/react';
import { styled } from '@linaria/react';
import { useLingui } from '@lingui/react/macro';
import { SettingsPath } from 'twenty-shared/types';
import { getSettingsPath } from 'twenty-shared/utils';
import { Section } from 'twenty-ui/components/layout';
import { IconPlus } from 'twenty-ui/icon';
import { themeCssVariables } from 'twenty-ui/theme';
import { GetWorkspaceMemberGroupsDocument } from '~/generated-metadata/graphql';

const StyledTableRows = styled.div`
  padding-bottom: ${themeCssVariables.spacing[2]};
  padding-top: ${themeCssVariables.spacing[2]};
`;

export const SettingsWorkspaceMembersGroupsTab = () => {
  const { t } = useLingui();
  const { data, loading } = useQuery(GetWorkspaceMemberGroupsDocument);

  const workspaceMemberGroups = data?.workspaceMemberGroups ?? [];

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
        <NavigationButton
          startIcon={<IconPlus />}
          size="sm"
          to={getSettingsPath(SettingsPath.GroupCreate)}
          variant="outline"
        >
          {t`Create group`}
        </NavigationButton>
      </TableFooter>
    </Section.Root>
  );
};

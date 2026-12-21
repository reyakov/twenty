import { currentWorkspaceMembersState } from '@/auth/states/currentWorkspaceMembersState';
import { type SelectSizeVariant } from '@/ui/input/types/SelectSizeVariant';
import { MultiSelectControl } from '@/ui/input/components/MultiSelectControl';
import { DropdownContent } from '@/ui/layout/dropdown/components/DropdownContent';
import { DropdownRoot } from '@/ui/layout/dropdown/components/DropdownRoot';
import { GenericDropdownContentWidth } from '@/ui/layout/dropdown/constants/GenericDropdownContentWidth';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { isNonEmptyArray } from '@sniptt/guards';
import { type ReactNode, useState } from 'react';
import { Dropdown } from 'twenty-ui/components/navigation';
import { IconUsers } from 'twenty-ui/icon';
import { Avatar } from 'twenty-ui/primitives/data-display';
import { themeCssVariables } from 'twenty-ui/theme';
import { plural } from '@lingui/core/macro';
import { useLingui } from '@lingui/react/macro';

type SettingsWorkspaceMembersMultiSelectProps = {
  dropdownId: string;
  value: string[];
  onChange: (nextWorkspaceMemberIds: string[]) => void;
  disabled?: boolean;
  selectSizeVariant?: SelectSizeVariant;
  // Replaces the select control that opens the picker, for a place that already shows the selected members
  trigger?: ReactNode;
};

export const SettingsWorkspaceMembersMultiSelect = ({
  dropdownId,
  value,
  onChange,
  disabled = false,
  selectSizeVariant,
  trigger,
}: SettingsWorkspaceMembersMultiSelectProps) => {
  const { t } = useLingui();
  const [searchInputValue, setSearchInputValue] = useState('');
  const currentWorkspaceMembers = useAtomStateValue(
    currentWorkspaceMembersState,
  );

  const selectableWorkspaceMembers = currentWorkspaceMembers.toSorted(
    (memberA, memberB) =>
      memberA.name.firstName.localeCompare(memberB.name.firstName) ||
      memberA.name.lastName.localeCompare(memberB.name.lastName),
  );
  const matchingWorkspaceMembers = selectableWorkspaceMembers.filter(
    ({ name }) =>
      `${name.firstName} ${name.lastName}`
        .toLowerCase()
        .includes(searchInputValue.toLowerCase()),
  );

  const selectControl = (
    <MultiSelectControl
      selectedOptions={[]}
      fixedIcon={IconUsers}
      fixedText={
        value.length === 0
          ? t`No members`
          : plural(value.length, {
              one: '# member',
              other: '# members',
            })
      }
      isDisabled={disabled}
      selectSizeVariant={selectSizeVariant}
    />
  );

  const triggerContent = trigger ?? selectControl;

  if (disabled) {
    return triggerContent;
  }

  return (
    <DropdownRoot
      dropdownId={dropdownId}
      type="picker"
      onOpenChange={(open) => {
        if (!open) {
          setSearchInputValue('');
        }
      }}
    >
      <Dropdown.Trigger
        render={
          <div style={{ borderRadius: themeCssVariables.border.radius.md }} />
        }
        nativeButton={false}
      >
        {triggerContent}
      </Dropdown.Trigger>
      <DropdownContent
        width={GenericDropdownContentWidth.ExtraLarge}
        align="start"
        aria-label={t`Members`}
      >
        <Dropdown.Search
          value={searchInputValue}
          onValueChange={setSearchInputValue}
          placeholder={t`Search members`}
          aria-label={t`Search members`}
        />
        <Dropdown.Separator />
        {isNonEmptyArray(matchingWorkspaceMembers) ? (
          <Dropdown.SelectionGroup
            aria-label={t`Members`}
            multiple
            value={value}
            onValueChange={onChange}
          >
            <Dropdown.Section scrollable>
              {matchingWorkspaceMembers.map((workspaceMember) => {
                const workspaceMemberFullName = `${workspaceMember.name.firstName} ${workspaceMember.name.lastName}`;

                return (
                  <Dropdown.OptionItem
                    key={workspaceMember.id}
                    value={workspaceMember.id}
                    description={workspaceMember.userEmail}
                    startIcon={
                      <Avatar
                        shape="circle"
                        size="md"
                        name={workspaceMemberFullName}
                        colorSeed={workspaceMember.id}
                        src={workspaceMember.avatarUrl}
                      />
                    }
                  >
                    {workspaceMemberFullName}
                  </Dropdown.OptionItem>
                );
              })}
            </Dropdown.Section>
          </Dropdown.SelectionGroup>
        ) : (
          <Dropdown.Empty>{t`No members found`}</Dropdown.Empty>
        )}
      </DropdownContent>
    </DropdownRoot>
  );
};

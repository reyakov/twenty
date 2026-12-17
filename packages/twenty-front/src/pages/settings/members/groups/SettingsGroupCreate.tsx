import { SettingsWorkspaceMembersMultiSelect } from '@/settings/members/components/SettingsWorkspaceMembersMultiSelect';
import { SETTINGS_MEMBERS_PAGE } from '@/settings/members/constants/SettingsMembersPage';
import { SETTINGS_MEMBERS_TABS } from '@/settings/members/constants/SettingsMembersTabs';
import { SaveAndCancelButtons } from '@/settings/components/SaveAndCancelButtons/SaveAndCancelButtons';
import { SettingsPageContainer } from '@/settings/components/SettingsPageContainer';
import { SettingsPageLayout } from '@/settings/components/layout/SettingsPageLayout';
import { SettingsTextInput } from '@/ui/input/components/SettingsTextInput';
import { useMutation } from '@apollo/client/react';
import { useLingui } from '@lingui/react/macro';
import { useState } from 'react';
import { Key } from 'ts-key-enum';
import { SettingsPath } from 'twenty-shared/types';
import { getSettingsPath } from 'twenty-shared/utils';
import {
  CreateWorkspaceMemberGroupDocument,
  GetWorkspaceMemberGroupsDocument,
} from '~/generated-metadata/graphql';
import { useNavigateSettings } from '~/hooks/useNavigateSettings';
import { useToast } from 'twenty-ui/components/feedback';
import { Section } from 'twenty-ui/components/layout';

type GroupFormValues = {
  name: string;
  workspaceMemberIds: string[];
};

export const SettingsGroupCreate = () => {
  const { t } = useLingui();
  const navigateSettings = useNavigateSettings();
  const { enqueueToast } = useToast();

  const [formValues, setFormValues] = useState<GroupFormValues>({
    name: '',
    workspaceMemberIds: [],
  });

  const navigateToGroups = () => {
    navigateSettings(
      SettingsPath.WorkspaceMembersPage,
      undefined,
      undefined,
      undefined,
      SETTINGS_MEMBERS_TABS.TABS_IDS.GROUPS,
    );
  };

  const [createWorkspaceMemberGroup, { loading }] = useMutation(
    CreateWorkspaceMemberGroupDocument,
    {
      refetchQueries: [GetWorkspaceMemberGroupsDocument],
      awaitRefetchQueries: true,
    },
  );

  const handleSave = async () => {
    const name = formValues.name.trim();

    if (name === '') {
      return;
    }

    try {
      await createWorkspaceMemberGroup({
        variables: {
          input: {
            name,
            workspaceMemberIds: formValues.workspaceMemberIds,
          },
        },
      });

      navigateToGroups();
    } catch (error) {
      enqueueToast({
        status: 'error',
        children:
          error instanceof Error ? error.message : t`Failed to create group`,
      });
    }
  };

  return (
    <SettingsPageLayout
      title={t`New group`}
      links={[
        {
          children: t`Workspace`,
          href: getSettingsPath(SettingsPath.General),
        },
        {
          children: t(SETTINGS_MEMBERS_PAGE.label),
          href: getSettingsPath(
            SettingsPath.WorkspaceMembersPage,
            undefined,
            undefined,
            SETTINGS_MEMBERS_TABS.TABS_IDS.GROUPS,
          ),
        },
        { children: t`New group` },
      ]}
      actionButton={
        <SaveAndCancelButtons
          isSaveDisabled={formValues.name.trim() === ''}
          isLoading={loading}
          onCancel={navigateToGroups}
          onSave={handleSave}
        />
      }
    >
      <SettingsPageContainer>
        <Section.Root>
          <Section.Header title={t`Name`} description={t`Name of your group`} />
          <SettingsTextInput
            instanceId="workspace-member-group-new-name"
            placeholder={t`Sales team`}
            value={formValues.name}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing || event.keyCode === 229) {
                return;
              }
              if (event.key === Key.Enter) {
                handleSave();
              }
            }}
            onChange={(name) => {
              setFormValues((previousFormValues) => ({
                ...previousFormValues,
                name,
              }));
            }}
            fullWidth
          />
        </Section.Root>
        <Section.Root>
          <Section.Header
            title={t`Members`}
            description={t`Members of a group see only records created by their group when their role is set to Group only`}
          />
          <SettingsWorkspaceMembersMultiSelect
            dropdownId="workspace-member-group-new-members"
            value={formValues.workspaceMemberIds}
            onChange={(workspaceMemberIds) => {
              setFormValues((previousFormValues) => ({
                ...previousFormValues,
                workspaceMemberIds,
              }));
            }}
          />
        </Section.Root>
      </SettingsPageContainer>
    </SettingsPageLayout>
  );
};

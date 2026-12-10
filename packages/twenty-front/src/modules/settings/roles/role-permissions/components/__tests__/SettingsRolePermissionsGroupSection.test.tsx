import { i18n } from '@lingui/core';
import { I18nProvider } from '@lingui/react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createStore, Provider as JotaiProvider } from 'jotai';
import { SOURCE_LOCALE } from 'twenty-shared/translations';
import { ThemeProvider } from 'twenty-ui/theme';

import { DEFAULT_SETTINGS_DRAFT_ROLE } from '@/settings/roles/constants/DefaultSettingsDraftRole';
import { SettingsRolePermissionsGroupSection } from '@/settings/roles/role-permissions/components/SettingsRolePermissionsGroupSection';
import { settingsDraftRoleFamilyState } from '@/settings/roles/states/settingsDraftRoleFamilyState';
import { dynamicActivate } from '~/utils/i18n/dynamicActivate';

dynamicActivate(SOURCE_LOCALE);

const ROLE_ID = 'role-id';

const renderSection = ({
  restrictRecordsToGroup,
  isEditable = true,
}: {
  restrictRecordsToGroup: boolean | null;
  isEditable?: boolean;
}) => {
  const store = createStore();

  store.set(settingsDraftRoleFamilyState.atomFamily(ROLE_ID), {
    ...DEFAULT_SETTINGS_DRAFT_ROLE,
    id: ROLE_ID,
    restrictRecordsToGroup,
  });

  render(
    <JotaiProvider store={store}>
      <I18nProvider i18n={i18n}>
        <ThemeProvider colorScheme="light">
          <SettingsRolePermissionsGroupSection
            roleId={ROLE_ID}
            isEditable={isEditable}
          />
        </ThemeProvider>
      </I18nProvider>
    </JotaiProvider>,
  );

  return store;
};

const getDraftRoleRestriction = (store: ReturnType<typeof createStore>) =>
  store.get(settingsDraftRoleFamilyState.atomFamily(ROLE_ID))
    .restrictRecordsToGroup;

describe('SettingsRolePermissionsGroupSection', () => {
  beforeAll(() => {
    window.PointerEvent ??= MouseEvent as typeof PointerEvent;
  });

  it('shows the switch on when the role is limited to its group', () => {
    renderSection({ restrictRecordsToGroup: true });

    expect(screen.getByRole('switch', { name: 'Group only' })).toBeChecked();
  });

  it('turns the limit on and off in the draft role', async () => {
    const user = userEvent.setup();
    const store = renderSection({ restrictRecordsToGroup: null });
    const groupOnlySwitch = screen.getByRole('switch', { name: 'Group only' });

    await user.click(groupOnlySwitch);

    expect(getDraftRoleRestriction(store)).toBe(true);

    await user.click(groupOnlySwitch);

    expect(getDraftRoleRestriction(store)).toBeNull();
  });

  it('keeps the switch off for a read-only role', () => {
    renderSection({ restrictRecordsToGroup: null, isEditable: false });

    expect(screen.getByRole('switch', { name: 'Group only' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });
});

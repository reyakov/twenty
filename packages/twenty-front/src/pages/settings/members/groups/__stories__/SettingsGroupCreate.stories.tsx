import { type Meta, type StoryObj } from '@storybook/react-vite';
import { SettingsPath } from 'twenty-shared/types';

import { getSettingsPath } from 'twenty-shared/utils';
import { currentWorkspaceMembersState } from '@/auth/states/currentWorkspaceMembersState';
import { jotaiStore } from '@/ui/utilities/state/jotai/jotaiStore';
import { SettingsGroupCreate } from '~/pages/settings/members/groups/SettingsGroupCreate';
import {
  PageDecorator,
  type PageDecoratorArgs,
} from '~/testing/decorators/PageDecorator';
import { graphqlMocks } from '~/testing/graphqlMocks';
import { mockedWorkspaceMemberData } from '~/testing/mock-data/users';

const meta: Meta<PageDecoratorArgs> = {
  title: 'Pages/Settings/Groups/SettingsGroupCreate',
  component: SettingsGroupCreate,
  decorators: [PageDecorator],
  args: { routePath: getSettingsPath(SettingsPath.GroupCreate) },
  parameters: {
    msw: graphqlMocks,
  },
  beforeEach: () => {
    jotaiStore.set(currentWorkspaceMembersState.atom, [
      mockedWorkspaceMemberData,
      {
        ...mockedWorkspaceMemberData,
        id: '42002020-0687-4c41-b707-ed1bfca972a7',
        name: { firstName: 'Marion', lastName: 'Test' },
        userEmail: 'marion@test.com',
      },
    ]);
  },
};

export default meta;

export type Story = StoryObj<typeof SettingsGroupCreate>;

export const Default: Story = {};

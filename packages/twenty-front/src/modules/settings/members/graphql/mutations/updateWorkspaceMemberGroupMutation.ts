import { WORKSPACE_MEMBER_GROUP_FRAGMENT } from '@/settings/members/graphql/fragments/workspaceMemberGroupFragment';
import { gql } from '@apollo/client';

export const UPDATE_WORKSPACE_MEMBER_GROUP = gql`
  ${WORKSPACE_MEMBER_GROUP_FRAGMENT}
  mutation UpdateWorkspaceMemberGroup(
    $input: UpdateWorkspaceMemberGroupInput!
  ) {
    updateWorkspaceMemberGroup(input: $input) {
      ...WorkspaceMemberGroupFragment
    }
  }
`;

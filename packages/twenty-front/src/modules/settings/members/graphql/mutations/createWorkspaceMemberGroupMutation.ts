import { WORKSPACE_MEMBER_GROUP_FRAGMENT } from '@/settings/members/graphql/fragments/workspaceMemberGroupFragment';
import { gql } from '@apollo/client';

export const CREATE_WORKSPACE_MEMBER_GROUP = gql`
  ${WORKSPACE_MEMBER_GROUP_FRAGMENT}
  mutation CreateWorkspaceMemberGroup(
    $input: CreateWorkspaceMemberGroupInput!
  ) {
    createWorkspaceMemberGroup(input: $input) {
      ...WorkspaceMemberGroupFragment
    }
  }
`;

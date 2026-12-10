import { WORKSPACE_MEMBER_GROUP_FRAGMENT } from '@/settings/members/graphql/fragments/workspaceMemberGroupFragment';
import { gql } from '@apollo/client';

export const GET_WORKSPACE_MEMBER_GROUPS = gql`
  ${WORKSPACE_MEMBER_GROUP_FRAGMENT}
  query GetWorkspaceMemberGroups {
    workspaceMemberGroups {
      ...WorkspaceMemberGroupFragment
    }
  }
`;

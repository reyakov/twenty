import { gql } from '@apollo/client';

export const UPDATE_WORKSPACE_MEMBER_GROUP_MEMBERSHIP = gql`
  mutation UpdateWorkspaceMemberGroupMembership(
    $workspaceMemberId: UUID!
    $workspaceMemberGroupId: UUID
  ) {
    updateWorkspaceMemberGroupMembership(
      workspaceMemberId: $workspaceMemberId
      workspaceMemberGroupId: $workspaceMemberGroupId
    )
  }
`;

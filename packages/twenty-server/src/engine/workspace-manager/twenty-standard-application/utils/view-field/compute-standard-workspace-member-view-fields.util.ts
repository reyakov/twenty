import { type FlatViewField } from 'src/engine/metadata-modules/flat-view-field/types/flat-view-field.type';
import {
  createStandardViewFieldFlatMetadata,
  type CreateStandardViewFieldArgs,
} from 'src/engine/workspace-manager/twenty-standard-application/utils/view-field/create-standard-view-field-flat-metadata.util';

export const computeStandardWorkspaceMemberViewFields = (
  args: Omit<CreateStandardViewFieldArgs<'workspaceMember'>, 'context'>,
): Record<string, FlatViewField> => {
  return {
    workspaceMemberRecordPageFieldsUserEmail:
      createStandardViewFieldFlatMetadata({
        ...args,
        objectName: 'workspaceMember',
        context: {
          viewName: 'workspaceMemberRecordPageFields',
          viewFieldName: 'userEmail',
          fieldName: 'userEmail',
          position: 0,
          isVisible: true,
          size: 150,
          viewFieldGroupName: 'general',
        },
      }),
    workspaceMemberRecordPageFieldsJobTitle:
      createStandardViewFieldFlatMetadata({
        ...args,
        objectName: 'workspaceMember',
        context: {
          viewName: 'workspaceMemberRecordPageFields',
          viewFieldName: 'jobTitle',
          fieldName: 'jobTitle',
          position: 1,
          isVisible: true,
          size: 150,
          viewFieldGroupName: 'general',
        },
      }),
    workspaceMemberRecordPageFieldsCreatedAt:
      createStandardViewFieldFlatMetadata({
        ...args,
        objectName: 'workspaceMember',
        context: {
          viewName: 'workspaceMemberRecordPageFields',
          viewFieldName: 'createdAt',
          fieldName: 'createdAt',
          position: 0,
          isVisible: true,
          size: 150,
          viewFieldGroupName: 'system',
        },
      }),
    workspaceMemberRecordPageFieldsUpdatedAt:
      createStandardViewFieldFlatMetadata({
        ...args,
        objectName: 'workspaceMember',
        context: {
          viewName: 'workspaceMemberRecordPageFields',
          viewFieldName: 'updatedAt',
          fieldName: 'updatedAt',
          position: 1,
          isVisible: true,
          size: 150,
          viewFieldGroupName: 'system',
        },
      }),
    workspaceMemberRecordPageFieldsOwnedRecords:
      createStandardViewFieldFlatMetadata({
        ...args,
        objectName: 'workspaceMember',
        context: {
          viewName: 'workspaceMemberRecordPageFields',
          viewFieldName: 'ownedRecords',
          fieldName: 'ownedRecords',
          position: 0,
          isVisible: true,
          size: 150,
          viewFieldGroupName: 'relations',
        },
      }),
    allWorkspaceMembersName: createStandardViewFieldFlatMetadata({
      ...args,
      objectName: 'workspaceMember',
      context: {
        viewName: 'allWorkspaceMembers',
        viewFieldName: 'name',
        fieldName: 'name',
        position: 0,
        isVisible: true,
        size: 210,
      },
    }),
    allWorkspaceMembersCreatedAt: createStandardViewFieldFlatMetadata({
      ...args,
      objectName: 'workspaceMember',
      context: {
        viewName: 'allWorkspaceMembers',
        viewFieldName: 'createdAt',
        fieldName: 'createdAt',
        position: 1,
        isVisible: true,
        size: 150,
      },
    }),
    allWorkspaceMembersOwnedRecords: createStandardViewFieldFlatMetadata({
      ...args,
      objectName: 'workspaceMember',
      context: {
        viewName: 'allWorkspaceMembers',
        viewFieldName: 'ownedRecords',
        fieldName: 'ownedRecords',
        position: 2,
        isVisible: true,
        size: 150,
      },
    }),
  };
};

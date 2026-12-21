import { type FieldMetadataItem } from '@/object-metadata/types/FieldMetadataItem';
import { type FieldsWidgetGroup } from '@/page-layout/widgets/fields/types/FieldsWidgetGroup';
import { isDefined } from 'twenty-shared/utils';

export type RecordSupportersPlacement = {
  groupId: string;
  // Left out when no owner row is on display: the supporters row then leads the fields
  afterFieldMetadataId?: string;
};

type PlacementGroup = Pick<FieldsWidgetGroup, 'id'> & {
  fields: ReadonlyArray<{
    fieldMetadataItem: Pick<FieldMetadataItem, 'id' | 'name'>;
  }>;
};

// The supporters row sits right under the owner row of the block that shows it
export const getRecordSupportersPlacement = ({
  groups,
  ownerFieldMetadataId,
}: {
  groups: ReadonlyArray<PlacementGroup>;
  ownerFieldMetadataId: string | undefined;
}): RecordSupportersPlacement | undefined => {
  const groupsWithFields = groups.filter(({ fields }) => fields.length > 0);

  if (
    groupsWithFields.some(({ fields }) =>
      fields.some(
        ({ fieldMetadataItem }) => fieldMetadataItem.name === 'supporters',
      ),
    )
  ) {
    return undefined;
  }

  const [firstGroup] = groupsWithFields;

  if (!isDefined(firstGroup)) {
    return undefined;
  }

  if (isDefined(ownerFieldMetadataId)) {
    const ownerGroup = groupsWithFields.find(({ fields }) =>
      fields.some(
        ({ fieldMetadataItem }) =>
          fieldMetadataItem.id === ownerFieldMetadataId,
      ),
    );

    if (isDefined(ownerGroup)) {
      return {
        afterFieldMetadataId: ownerFieldMetadataId,
        groupId: ownerGroup.id,
      };
    }
  }

  return { groupId: firstGroup.id };
};

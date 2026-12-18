import { useObjectMetadataItem } from '@/object-metadata/hooks/useObjectMetadataItem';
import { useObjectMetadataItems } from '@/object-metadata/hooks/useObjectMetadataItems';
import { useObjectPermissions } from '@/object-record/hooks/useObjectPermissions';
import { useIsRecordReadOnly } from '@/object-record/read-only/hooks/useIsRecordReadOnly';
import { recordFieldListHoverPositionComponentState } from '@/object-record/record-field-list/states/recordFieldListHoverPositionComponentState';
import { useRecordShowContainerActions } from '@/object-record/record-show/hooks/useRecordShowContainerActions';
import { useRecordShowContainerData } from '@/object-record/record-show/hooks/useRecordShowContainerData';
import { useRecordRestrictedFieldNames } from '@/object-record/record-store/hooks/useRecordRestrictedFieldNames';
import { FieldsWidgetFieldItem } from '@/page-layout/widgets/fields/components/FieldsWidgetFieldItem';
import { type FieldsWidgetGroupField } from '@/page-layout/widgets/fields/types/FieldsWidgetGroup';
import { type RecordSupportersPlacement } from '@/page-layout/widgets/fields/utils/getRecordSupportersPlacement';
import { RecordSupportersField } from '@/record-ownership/components/RecordSupportersField';
import { useTargetRecord } from '@/ui/layout/contexts/useTargetRecord';
import { useSetAtomComponentState } from '@/ui/utilities/state/jotai/hooks/useSetAtomComponentState';
import { isDefined } from 'twenty-shared/utils';

type FieldsWidgetFieldListProps = {
  fields: FieldsWidgetGroupField[];
  instanceId: string;
  // Only the block that holds the record supporters row gets it
  recordSupportersPlacement?: Pick<
    RecordSupportersPlacement,
    'afterFieldMetadataId'
  >;
};

export const FieldsWidgetFieldList = ({
  fields,
  instanceId,
  recordSupportersPlacement,
}: FieldsWidgetFieldListProps) => {
  const targetRecord = useTargetRecord();

  const { recordLoading } = useRecordShowContainerData({
    objectRecordId: targetRecord.id,
  });

  const { objectMetadataItem } = useObjectMetadataItem({
    objectNameSingular: targetRecord.targetObjectNameSingular,
  });

  const { objectPermissionsByObjectMetadataId } = useObjectPermissions();
  const { objectMetadataItems } = useObjectMetadataItems();

  const { useUpdateOneObjectRecordMutation } = useRecordShowContainerActions({
    objectNameSingular: targetRecord.targetObjectNameSingular,
  });

  const restrictedFieldNames = useRecordRestrictedFieldNames(targetRecord.id);

  const isRecordReadOnly = useIsRecordReadOnly({
    recordId: targetRecord.id,
    objectMetadataId: objectMetadataItem.id,
  });

  const setRecordFieldListHoverPosition = useSetAtomComponentState(
    recordFieldListHoverPositionComponentState,
    instanceId,
  );

  const { afterFieldMetadataId } = recordSupportersPlacement ?? {};
  const recordSupportersField = isDefined(recordSupportersPlacement) ? (
    <RecordSupportersField
      key={targetRecord.id + 'record-supporters'}
      objectMetadataId={objectMetadataItem.id}
      recordId={targetRecord.id}
    />
  ) : null;

  return fields.flatMap(({ fieldMetadataItem, globalIndex }, index) => {
    const fieldItem = (
      <FieldsWidgetFieldItem
        key={targetRecord.id + fieldMetadataItem.id}
        fieldMetadataItem={fieldMetadataItem}
        globalIndex={globalIndex}
        recordId={targetRecord.id}
        restrictedFieldNames={restrictedFieldNames}
        objectMetadataItem={objectMetadataItem}
        objectMetadataItems={objectMetadataItems}
        objectPermissionsByObjectMetadataId={
          objectPermissionsByObjectMetadataId
        }
        isRecordReadOnly={isRecordReadOnly}
        useUpdateRecord={useUpdateOneObjectRecordMutation}
        recordLoading={recordLoading}
        instanceId={instanceId}
        onMouseEnter={() => setRecordFieldListHoverPosition(globalIndex)}
      />
    );

    if (recordSupportersField === null) {
      return [fieldItem];
    }

    return [
      ...(index > 0 || isDefined(afterFieldMetadataId)
        ? []
        : [recordSupportersField]),
      fieldItem,
      ...(afterFieldMetadataId === fieldMetadataItem.id
        ? [recordSupportersField]
        : []),
    ];
  });
};

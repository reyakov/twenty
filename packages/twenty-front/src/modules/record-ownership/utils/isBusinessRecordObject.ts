import { type EnrichedObjectMetadataItem } from '@/object-metadata/types/EnrichedObjectMetadataItem';
import { STANDARD_OBJECTS } from 'twenty-shared/metadata';

// Mirrors the server: business data only, dashboards are not marked as system objects yet hold none
export const isBusinessRecordObject = (
  objectMetadataItem: Pick<
    EnrichedObjectMetadataItem,
    'isSystem' | 'universalIdentifier'
  >,
): boolean =>
  objectMetadataItem.isSystem === false &&
  objectMetadataItem.universalIdentifier !==
    STANDARD_OBJECTS.dashboard.universalIdentifier;

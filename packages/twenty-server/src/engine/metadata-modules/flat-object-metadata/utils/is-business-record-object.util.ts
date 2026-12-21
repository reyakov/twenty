import { STANDARD_OBJECTS } from 'twenty-shared/metadata';

import { type FlatObjectMetadata } from 'src/engine/metadata-modules/flat-object-metadata/types/flat-object-metadata.type';

// Dashboards are not marked as system objects, yet they hold no business data
export const isBusinessRecordObject = ({
  flatObjectMetadata,
}: {
  flatObjectMetadata: Pick<
    FlatObjectMetadata,
    'isSystem' | 'universalIdentifier'
  >;
}): boolean =>
  flatObjectMetadata.isSystem === false &&
  flatObjectMetadata.universalIdentifier !==
    STANDARD_OBJECTS.dashboard.universalIdentifier;

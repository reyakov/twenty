import { useIsLogged } from '@/auth/hooks/useIsLogged';
import { useIsOnAuthOrOnboardingPage } from '@/auth/hooks/useIsOnAuthOrOnboardingPage';
import { recordOwnerFieldMetadataIdByObjectMetadataIdState } from '@/record-ownership/states/recordOwnerFieldMetadataIdByObjectMetadataIdState';
import { useSetAtomState } from '@/ui/utilities/state/jotai/hooks/useSetAtomState';
import { useQuery } from '@apollo/client/react';
import { useEffect } from 'react';
import { isDefined } from 'twenty-shared/utils';
import { RecordOwnerFieldChoicesDocument } from '~/generated-metadata/graphql';

export const RecordOwnershipInitialEffect = () => {
  const isLogged = useIsLogged();
  const isOnAuthOrOnboardingPage = useIsOnAuthOrOnboardingPage();
  const setRecordOwnerFieldMetadataIdByObjectMetadataId = useSetAtomState(
    recordOwnerFieldMetadataIdByObjectMetadataIdState,
  );

  const queryOptions = {
    skip: !isLogged || isOnAuthOrOnboardingPage,
  };

  const { data: recordOwnerFieldChoicesData } = useQuery(
    RecordOwnerFieldChoicesDocument,
    queryOptions,
  );

  useEffect(() => {
    if (!isDefined(recordOwnerFieldChoicesData?.recordOwnerFieldChoices)) {
      return;
    }

    setRecordOwnerFieldMetadataIdByObjectMetadataId(
      Object.fromEntries(
        recordOwnerFieldChoicesData.recordOwnerFieldChoices.map(
          ({ objectMetadataId, fieldMetadataId }) => [
            objectMetadataId,
            fieldMetadataId,
          ],
        ),
      ),
    );
  }, [
    recordOwnerFieldChoicesData,
    setRecordOwnerFieldMetadataIdByObjectMetadataId,
  ]);

  return null;
};

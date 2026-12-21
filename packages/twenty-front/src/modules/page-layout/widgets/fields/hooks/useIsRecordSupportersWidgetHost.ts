import { useCurrentPageLayout } from '@/page-layout/hooks/useCurrentPageLayout';
import { useIsPageLayoutInEditMode } from '@/page-layout/hooks/useIsPageLayoutInEditMode';
import { sortTabsByPosition } from '@/page-layout/utils/sortTabsByPosition';
import { isDefined } from 'twenty-shared/utils';
import { useMemo } from 'react';
import { WidgetConfigurationType } from '~/generated-metadata/graphql';

// The supporters row is shown once per record page, above the first fields widget of the first tab holding one
export const useIsRecordSupportersWidgetHost = (widgetId: string): boolean => {
  const { currentPageLayout } = useCurrentPageLayout();
  const isPageLayoutInEditMode = useIsPageLayoutInEditMode();

  return useMemo(() => {
    if (isPageLayoutInEditMode) {
      return false;
    }

    const firstFieldsWidget = sortTabsByPosition(
      (currentPageLayout?.tabs ?? []).filter(({ isActive }) => isActive),
    )
      .flatMap(({ widgets }) => widgets)
      .find(
        ({ configuration }) =>
          configuration.configurationType === WidgetConfigurationType.FIELDS,
      );

    return isDefined(firstFieldsWidget) && firstFieldsWidget.id === widgetId;
  }, [currentPageLayout, isPageLayoutInEditMode, widgetId]);
};

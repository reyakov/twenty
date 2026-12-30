import { type CommonSelection } from 'src/engine/api/common/types/common-selection.type';
import { type WorkspaceSelectQueryBuilder } from 'src/engine/twenty-orm/query-builder/workspace-select-query-builder';

export const applyReadValidationExemptions = ({
  queryBuilder,
  selection,
}: {
  queryBuilder: WorkspaceSelectQueryBuilder;
  selection: Pick<CommonSelection, 'accessColumns'>;
}): void => {
  const exemptColumnNames = Object.keys(selection.accessColumns ?? {});

  if (exemptColumnNames.length > 0) {
    queryBuilder.addReadValidationExemptColumns(exemptColumnNames);
  }
};

import { type EntityManager } from 'typeorm';

import {
  OPPORTUNITY_AIRBNB_ENTERPRISE_ID,
  OPPORTUNITY_ANTHROPIC_AI_MODEL_ID,
  OPPORTUNITY_FIGMA_DESIGN_ID,
  OPPORTUNITY_NOTION_WORKSPACE_ID,
  OPPORTUNITY_STRIPE_API_INTEGRATION_ID,
  OPPORTUNITY_STRIPE_PLATFORM_MIGRATION_ID,
} from 'src/engine/workspace-manager/standard-objects-prefill-data/utils/prefill-opportunities.util';

export const prefillOpportunitiesOwner = async (
  entityManager: EntityManager,
  schemaName: string,
) => {
  await entityManager.query(
    `INSERT INTO "${schemaName}"."recordOwner" ("workspaceMemberId", "targetOpportunityId", "position", "createdAt", "updatedAt")
     SELECT "owner"."id", "opportunity"."id", 0, now(), now()
     FROM "${schemaName}"."workspaceMember" AS "owner"
     CROSS JOIN (SELECT unnest($1::uuid[]) AS "id") AS "opportunity"
     WHERE "owner"."id" = (
       SELECT "id" FROM "${schemaName}"."workspaceMember" ORDER BY "createdAt" LIMIT 1
     )
     AND EXISTS (
       SELECT 1 FROM "${schemaName}"."opportunity" AS "opportunityRecord"
       WHERE "opportunityRecord"."id" = "opportunity"."id"
     )
     AND NOT EXISTS (
       SELECT 1 FROM "${schemaName}"."recordOwner" AS "existingOwner"
       WHERE "existingOwner"."targetOpportunityId" = "opportunity"."id"
         AND "existingOwner"."deletedAt" IS NULL
     )`,
    [
      [
        OPPORTUNITY_STRIPE_PLATFORM_MIGRATION_ID,
        OPPORTUNITY_ANTHROPIC_AI_MODEL_ID,
        OPPORTUNITY_NOTION_WORKSPACE_ID,
        OPPORTUNITY_STRIPE_API_INTEGRATION_ID,
        OPPORTUNITY_AIRBNB_ENTERPRISE_ID,
        OPPORTUNITY_FIGMA_DESIGN_ID,
      ],
    ],
  );
};

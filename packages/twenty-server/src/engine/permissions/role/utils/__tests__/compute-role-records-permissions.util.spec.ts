import { STANDARD_OBJECTS } from 'twenty-shared/metadata';
import {
  RowLevelPermissionPredicateGroupLogicalOperator,
  RowLevelPermissionPredicateOperand,
} from 'twenty-shared/types';

import { computeRoleRecordsPermissions } from 'src/engine/permissions/role/utils/compute-role-records-permissions.util';

const OBJECT_METADATA_ID = 'object-id';
const RLS_RULE_ID = 'rule-id';
const OTHER_RLS_RULE_ID = 'other-rule-id';
const RULE_WITHOUT_PREDICATES_ID = 'rule-without-predicates-id';
const LABEL_FIELD_ID = 'label-field-id';

type RoleDefinition = Parameters<
  typeof computeRoleRecordsPermissions
>[0]['roleDefinition'];

const buildRule = ({
  id,
  canReadRecords = true,
  canUpdateRecords = false,
}: {
  id: string;
  canReadRecords?: boolean;
  canUpdateRecords?: boolean;
}): RoleDefinition['rowLevelPermissionRules'][number] => ({
  id,
  objectMetadataId: OBJECT_METADATA_ID,
  canCreateRecords: false,
  canReadRecords,
  canUpdateRecords,
  canSoftDeleteRecords: false,
  canDestroyRecords: false,
});

const buildPredicate = ({
  id,
  rowLevelPermissionRuleId,
}: {
  id: string;
  rowLevelPermissionRuleId: string;
}): RoleDefinition['rowLevelPermissionPredicates'][number] => ({
  id,
  roleId: 'role-id',
  objectMetadataId: OBJECT_METADATA_ID,
  fieldMetadataId: 'filtered-field-id',
  operand: RowLevelPermissionPredicateOperand.CONTAINS,
  value: 'value',
  subFieldName: null,
  rowLevelPermissionPredicateGroupId: null,
  workspaceMemberFieldMetadataId: null,
  workspaceMemberSubFieldName: null,
  rowLevelPermissionRuleId,
});

const buildPredicateGroup = ({
  id,
  parentId,
  rowLevelPermissionRuleId,
}: {
  id: string;
  parentId: string | null;
  rowLevelPermissionRuleId: string;
}): RoleDefinition['rowLevelPermissionPredicateGroups'][number] => ({
  id,
  roleId: 'role-id',
  objectMetadataId: OBJECT_METADATA_ID,
  parentRowLevelPermissionPredicateGroupId: parentId,
  logicalOperator: RowLevelPermissionPredicateGroupLogicalOperator.AND,
  positionInRowLevelPermissionPredicateGroup: null,
  canReadRecords: true,
  canUpdateRecords: true,
  canSoftDeleteRecords: true,
  canDestroyRecords: true,
  rowLevelPermissionRuleId,
});

const computeObjectPermissions = ({
  fieldPermissions = [],
  rowLevelPermissionRules = [
    buildRule({ id: RLS_RULE_ID }),
    buildRule({ id: OTHER_RLS_RULE_ID }),
    buildRule({ id: RULE_WITHOUT_PREDICATES_ID }),
  ],
  canReadAllObjectRecords = false,
  resolveMorphRelationPermissionFieldIds = (fieldMetadataId) => [
    fieldMetadataId,
  ],
}: {
  fieldPermissions?: {
    fieldMetadataId: string;
    rowLevelPermissionRuleId: string | null;
    canReadFieldValue?: boolean | null;
    canUpdateFieldValue?: boolean | null;
    restrictFieldValueToOwner?: boolean | null;
    restrictFieldValueToOwnerAndSupporter?: boolean | null;
  }[];
  rowLevelPermissionRules?: RoleDefinition['rowLevelPermissionRules'];
  canReadAllObjectRecords?: boolean;
  resolveMorphRelationPermissionFieldIds?: (
    fieldMetadataId: string,
  ) => string[];
}) =>
  computeRoleRecordsPermissions({
    roleDefinition: {
      canCreateAllObjectRecords: false,
      canReadAllObjectRecords,
      canUpdateAllObjectRecords: false,
      canSoftDeleteAllObjectRecords: false,
      canDestroyAllObjectRecords: false,
      isPermissionFlagGranted: () => true,
      isPrincipalBaseAccessRole: false,
      objectPermissions: [],
      fieldPermissions: fieldPermissions.map((fieldPermission) => ({
        ...fieldPermission,
        objectMetadataId: OBJECT_METADATA_ID,
        sourceFieldMetadataId: null,
      })),
      rowLevelPermissionRules,
      rowLevelPermissionPredicates: [
        buildPredicate({
          id: 'predicate-id',
          rowLevelPermissionRuleId: RLS_RULE_ID,
        }),
        buildPredicate({
          id: 'other-predicate-id',
          rowLevelPermissionRuleId: OTHER_RLS_RULE_ID,
        }),
      ],
      rowLevelPermissionPredicateGroups: [
        buildPredicateGroup({
          id: 'root-group-id',
          parentId: null,
          rowLevelPermissionRuleId: RLS_RULE_ID,
        }),
        buildPredicateGroup({
          id: 'child-group-id',
          parentId: 'root-group-id',
          rowLevelPermissionRuleId: RLS_RULE_ID,
        }),
        buildPredicateGroup({
          id: 'other-root-group-id',
          parentId: null,
          rowLevelPermissionRuleId: OTHER_RLS_RULE_ID,
        }),
      ],
    },
    objectMetadataCollection: [
      {
        id: OBJECT_METADATA_ID,
        isSystem: false,
        universalIdentifier: 'object-universal-identifier',
        labelIdentifierFieldMetadataId: LABEL_FIELD_ID,
      },
    ],
    resolveMorphRelationPermissionFieldIds,
  }).objects[OBJECT_METADATA_ID];

const findRule = ({
  objectPermissions,
  ruleId,
}: {
  objectPermissions: ReturnType<typeof computeObjectPermissions>;
  ruleId: string;
}) =>
  objectPermissions?.rowLevelRecordsPermissions?.find(
    (rule) => rule.ruleId === ruleId,
  );

describe('computeRoleRecordsPermissions', () => {
  it('should make one entry per rule with predicates, carrying its own groups', () => {
    const objectPermissions = computeObjectPermissions({});

    expect(
      objectPermissions?.rowLevelRecordsPermissions?.map(
        ({ ruleId, predicates, predicateGroups }) => [
          ruleId,
          predicates.map(({ id }) => id),
          predicateGroups.map(({ id }) => id),
        ],
      ),
    ).toEqual([
      [RLS_RULE_ID, ['predicate-id'], ['root-group-id', 'child-group-id']],
      [OTHER_RLS_RULE_ID, ['other-predicate-id'], ['other-root-group-id']],
    ]);
  });

  it('should take the operations of each rule from the rule', () => {
    const rule = findRule({
      objectPermissions: computeObjectPermissions({
        rowLevelPermissionRules: [
          buildRule({
            id: RLS_RULE_ID,
            canReadRecords: false,
            canUpdateRecords: true,
          }),
        ],
      }),
      ruleId: RLS_RULE_ID,
    });

    expect(rule).toMatchObject({
      canReadRecords: false,
      canUpdateRecords: true,
    });
  });

  it('should keep the all records access of the object next to its rules', () => {
    const objectPermissions = computeObjectPermissions({
      canReadAllObjectRecords: true,
    });

    expect(objectPermissions?.canReadAllRecords).toBe(true);
    expect(objectPermissions?.rowLevelRecordsPermissions).toHaveLength(2);
  });

  it('should leave out the rules when none has predicates', () => {
    expect(
      computeObjectPermissions({
        rowLevelPermissionRules: [
          buildRule({ id: RULE_WITHOUT_PREDICATES_ID }),
        ],
      })?.rowLevelRecordsPermissions,
    ).toBeUndefined();
  });

  it('should keep RLS rule field permissions out of the object level lists', () => {
    const objectPermissions = computeObjectPermissions({
      fieldPermissions: [
        {
          fieldMetadataId: 'rls-rule-field-id',
          rowLevelPermissionRuleId: RLS_RULE_ID,
          canReadFieldValue: false,
        },
        {
          fieldMetadataId: 'object-field-id',
          rowLevelPermissionRuleId: null,
          canReadFieldValue: false,
        },
      ],
    });

    expect(objectPermissions?.unreadableFields).toEqual(['object-field-id']);
    expect(
      findRule({ objectPermissions, ruleId: RLS_RULE_ID })?.unreadableFields,
    ).toEqual(['rls-rule-field-id']);
  });

  it('should make a field the RLS rule cannot read uneditable too', () => {
    const rule = findRule({
      objectPermissions: computeObjectPermissions({
        fieldPermissions: [
          {
            fieldMetadataId: 'hidden-field-id',
            rowLevelPermissionRuleId: RLS_RULE_ID,
            canReadFieldValue: false,
          },
          {
            fieldMetadataId: 'locked-field-id',
            rowLevelPermissionRuleId: RLS_RULE_ID,
            canUpdateFieldValue: false,
          },
        ],
      }),
      ruleId: RLS_RULE_ID,
    });

    expect(rule?.unreadableFields).toEqual(['hidden-field-id']);
    expect(rule?.uneditableFields).toEqual([
      'hidden-field-id',
      'locked-field-id',
    ]);
  });

  it('should let an RLS rule make the label identifier unreadable', () => {
    expect(
      findRule({
        objectPermissions: computeObjectPermissions({
          fieldPermissions: [
            {
              fieldMetadataId: LABEL_FIELD_ID,
              rowLevelPermissionRuleId: RLS_RULE_ID,
              canReadFieldValue: false,
            },
          ],
        }),
        ruleId: RLS_RULE_ID,
      })?.unreadableFields,
    ).toEqual([LABEL_FIELD_ID]);
  });

  it('should give each rule the field lists of its own field permissions', () => {
    const objectPermissions = computeObjectPermissions({
      fieldPermissions: [
        {
          fieldMetadataId: 'first-rls-rule-field-id',
          rowLevelPermissionRuleId: RLS_RULE_ID,
          canReadFieldValue: false,
        },
        {
          fieldMetadataId: 'other-rls-rule-field-id',
          rowLevelPermissionRuleId: OTHER_RLS_RULE_ID,
          canReadFieldValue: false,
        },
        {
          fieldMetadataId: 'dropped-rule-field-id',
          rowLevelPermissionRuleId: RULE_WITHOUT_PREDICATES_ID,
          canReadFieldValue: false,
        },
      ],
    });

    expect(objectPermissions?.unreadableFields).toEqual([]);
    expect(
      objectPermissions?.rowLevelRecordsPermissions?.map(
        ({ ruleId, unreadableFields }) => [ruleId, unreadableFields],
      ),
    ).toEqual([
      [RLS_RULE_ID, ['first-rls-rule-field-id']],
      [OTHER_RLS_RULE_ID, ['other-rls-rule-field-id']],
    ]);
  });

  it('should list a field restricted to its owner', () => {
    expect(
      computeObjectPermissions({
        fieldPermissions: [
          {
            fieldMetadataId: 'owned-field-id',
            rowLevelPermissionRuleId: null,
            restrictFieldValueToOwner: true,
          },
        ],
      })?.ownerRestrictedFields,
    ).toEqual(['owned-field-id']);
  });

  it('should leave out fields whose owner restriction is false or null', () => {
    expect(
      computeObjectPermissions({
        fieldPermissions: [
          {
            fieldMetadataId: 'not-owned-field-id',
            rowLevelPermissionRuleId: null,
            restrictFieldValueToOwner: false,
          },
          {
            fieldMetadataId: 'null-owned-field-id',
            rowLevelPermissionRuleId: null,
            restrictFieldValueToOwner: null,
          },
        ],
      })?.ownerRestrictedFields,
    ).toEqual([]);
  });

  it('should restrict every morph relation target of an owner restricted field', () => {
    expect(
      computeObjectPermissions({
        fieldPermissions: [
          {
            fieldMetadataId: 'morph-field-id',
            rowLevelPermissionRuleId: null,
            restrictFieldValueToOwner: true,
          },
        ],
        resolveMorphRelationPermissionFieldIds: () => [
          'first-target-field-id',
          'second-target-field-id',
        ],
      })?.ownerRestrictedFields,
    ).toEqual(['first-target-field-id', 'second-target-field-id']);
  });

  it('should never restrict the label identifier to its owner', () => {
    expect(
      computeObjectPermissions({
        fieldPermissions: [
          {
            fieldMetadataId: LABEL_FIELD_ID,
            rowLevelPermissionRuleId: null,
            restrictFieldValueToOwner: true,
          },
        ],
      })?.ownerRestrictedFields,
    ).toEqual([]);
  });

  it('should ignore an owner restriction carried by an RLS rule field permission', () => {
    const objectPermissions = computeObjectPermissions({
      fieldPermissions: [
        {
          fieldMetadataId: 'rls-rule-field-id',
          rowLevelPermissionRuleId: RLS_RULE_ID,
          restrictFieldValueToOwner: true,
        },
      ],
    });

    expect(objectPermissions?.ownerRestrictedFields).toEqual([]);
  });

  it('should list a field restricted to its owner and supporters apart from the owner only ones', () => {
    const objectPermissions = computeObjectPermissions({
      fieldPermissions: [
        {
          fieldMetadataId: 'shared-field-id',
          rowLevelPermissionRuleId: null,
          restrictFieldValueToOwnerAndSupporter: true,
        },
      ],
    });

    expect(objectPermissions?.ownerAndSupporterRestrictedFields).toEqual([
      'shared-field-id',
    ]);
    expect(objectPermissions?.ownerRestrictedFields).toEqual([]);
  });

  it('should keep a field restricted by both options to its owner only', () => {
    const objectPermissions = computeObjectPermissions({
      fieldPermissions: [
        {
          fieldMetadataId: 'twice-restricted-field-id',
          rowLevelPermissionRuleId: null,
          restrictFieldValueToOwner: true,
          restrictFieldValueToOwnerAndSupporter: true,
        },
      ],
    });

    expect(objectPermissions?.ownerRestrictedFields).toEqual([
      'twice-restricted-field-id',
    ]);
    expect(objectPermissions?.ownerAndSupporterRestrictedFields).toEqual([]);
  });

  it('should never restrict the label identifier to its owner and supporters', () => {
    expect(
      computeObjectPermissions({
        fieldPermissions: [
          {
            fieldMetadataId: LABEL_FIELD_ID,
            rowLevelPermissionRuleId: null,
            restrictFieldValueToOwnerAndSupporter: true,
          },
        ],
      })?.ownerAndSupporterRestrictedFields,
    ).toEqual([]);
  });

  it('should ignore an owner and supporter restriction carried by an RLS rule field permission', () => {
    const objectPermissions = computeObjectPermissions({
      fieldPermissions: [
        {
          fieldMetadataId: 'rls-rule-field-id',
          rowLevelPermissionRuleId: RLS_RULE_ID,
          restrictFieldValueToOwnerAndSupporter: true,
        },
      ],
    });

    expect(objectPermissions?.ownerAndSupporterRestrictedFields).toEqual([]);
  });
});

describe('computeRoleRecordsPermissions on a system object', () => {
  const SYSTEM_OBJECT_METADATA_ID = 'system-object-id';

  const computeSystemObjectPermissions = ({
    hasAllObjectsPermissions,
    objectPermissions = [],
    areSystemObjectsReadableByDefault,
  }: {
    hasAllObjectsPermissions: boolean;
    objectPermissions?: RoleDefinition['objectPermissions'];
    areSystemObjectsReadableByDefault?: boolean;
  }) =>
    computeRoleRecordsPermissions({
      roleDefinition: {
        canCreateAllObjectRecords: hasAllObjectsPermissions,
        canReadAllObjectRecords: hasAllObjectsPermissions,
        canUpdateAllObjectRecords: hasAllObjectsPermissions,
        canSoftDeleteAllObjectRecords: hasAllObjectsPermissions,
        canDestroyAllObjectRecords: hasAllObjectsPermissions,
        isPermissionFlagGranted: () => true,
        isPrincipalBaseAccessRole: false,
        areSystemObjectsReadableByDefault,
        objectPermissions,
        fieldPermissions: [],
        rowLevelPermissionRules: [],
        rowLevelPermissionPredicates: [],
        rowLevelPermissionPredicateGroups: [],
      },
      objectMetadataCollection: [
        {
          id: SYSTEM_OBJECT_METADATA_ID,
          isSystem: true,
          universalIdentifier: 'system-object-universal-identifier',
          labelIdentifierFieldMetadataId: null,
        },
      ],
      resolveMorphRelationPermissionFieldIds: (fieldMetadataId) => [
        fieldMetadataId,
      ],
    }).objects[SYSTEM_OBJECT_METADATA_ID];

  it('should follow a deny-all role when no override exists', () => {
    expect(
      computeSystemObjectPermissions({ hasAllObjectsPermissions: false }),
    ).toMatchObject({
      canCreateAllRecords: false,
      canReadAllRecords: false,
      canUpdateAllRecords: false,
      canSoftDeleteAllRecords: false,
      canDestroyAllRecords: false,
    });
  });

  it('should follow a role granting all objects when no override exists', () => {
    expect(
      computeSystemObjectPermissions({ hasAllObjectsPermissions: true }),
    ).toMatchObject({
      canCreateAllRecords: true,
      canReadAllRecords: true,
      canUpdateAllRecords: true,
      canSoftDeleteAllRecords: true,
      canDestroyAllRecords: true,
    });
  });

  it('should take an explicit override over the role defaults', () => {
    expect(
      computeSystemObjectPermissions({
        hasAllObjectsPermissions: true,
        objectPermissions: [
          {
            objectMetadataId: SYSTEM_OBJECT_METADATA_ID,
            canCreateObjectRecords: false,
            canReadObjectRecords: true,
            canUpdateObjectRecords: false,
            canSoftDeleteObjectRecords: false,
            canDestroyObjectRecords: false,
          },
        ],
      }),
    ).toMatchObject({
      canCreateAllRecords: false,
      canReadAllRecords: true,
      canUpdateAllRecords: false,
      canSoftDeleteAllRecords: false,
      canDestroyAllRecords: false,
    });
  });

  it('should only keep reading when system objects are readable by default', () => {
    expect(
      computeSystemObjectPermissions({
        hasAllObjectsPermissions: false,
        areSystemObjectsReadableByDefault: true,
      }),
    ).toMatchObject({
      canCreateAllRecords: false,
      canReadAllRecords: true,
      canUpdateAllRecords: false,
      canSoftDeleteAllRecords: false,
      canDestroyAllRecords: false,
    });
  });
});

describe('computeRoleRecordsPermissions on chat threads', () => {
  const computeChatThreadRuleReadAccess = ({
    isPrincipalBaseAccessRole,
  }: {
    isPrincipalBaseAccessRole: boolean;
  }) =>
    computeRoleRecordsPermissions({
      roleDefinition: {
        canCreateAllObjectRecords: false,
        canReadAllObjectRecords: false,
        canUpdateAllObjectRecords: false,
        canSoftDeleteAllObjectRecords: false,
        canDestroyAllObjectRecords: false,
        isPermissionFlagGranted: () => false,
        isPrincipalBaseAccessRole,
        objectPermissions: [],
        fieldPermissions: [],
        rowLevelPermissionRules: [buildRule({ id: RLS_RULE_ID })],
        rowLevelPermissionPredicates: [
          buildPredicate({
            id: 'predicate-id',
            rowLevelPermissionRuleId: RLS_RULE_ID,
          }),
        ],
        rowLevelPermissionPredicateGroups: [],
      },
      objectMetadataCollection: [
        {
          id: OBJECT_METADATA_ID,
          isSystem: true,
          universalIdentifier:
            STANDARD_OBJECTS.agentChatThread.universalIdentifier,
          labelIdentifierFieldMetadataId: null,
        },
      ],
      resolveMorphRelationPermissionFieldIds: (fieldMetadataId) => [
        fieldMetadataId,
      ],
    }).objects[OBJECT_METADATA_ID]?.rowLevelRecordsPermissions?.[0]
      ?.canReadRecords;

  it('should drop the chat rules of a role without the AI permission', () => {
    expect(
      computeChatThreadRuleReadAccess({
        isPrincipalBaseAccessRole: false,
      }),
    ).toBe(false);
  });

  it('should keep the chat rules of a principal base access role, written only for members granted AI', () => {
    expect(
      computeChatThreadRuleReadAccess({
        isPrincipalBaseAccessRole: true,
      }),
    ).toBe(true);
  });
});

describe('computeRoleRecordsPermissions group restriction', () => {
  const compute = (restrictRecordsToGroup: boolean | null | undefined) =>
    computeRoleRecordsPermissions({
      roleDefinition: {
        canCreateAllObjectRecords: false,
        canReadAllObjectRecords: true,
        canUpdateAllObjectRecords: false,
        canSoftDeleteAllObjectRecords: false,
        canDestroyAllObjectRecords: false,
        restrictRecordsToGroup,
        isPermissionFlagGranted: () => true,
        isPrincipalBaseAccessRole: false,
        objectPermissions: [],
        fieldPermissions: [],
        rowLevelPermissionRules: [],
        rowLevelPermissionPredicates: [],
        rowLevelPermissionPredicateGroups: [],
      },
      objectMetadataCollection: [
        {
          id: OBJECT_METADATA_ID,
          isSystem: false,
          universalIdentifier: 'company',
          labelIdentifierFieldMetadataId: LABEL_FIELD_ID,
        },
      ],
      resolveMorphRelationPermissionFieldIds: (fieldMetadataId) => [
        fieldMetadataId,
      ],
    });

  it('should carry the restriction when the role sets it', () => {
    expect(compute(true).restrictRecordsToGroup).toBe(true);
  });

  it('should mark the permissions of a principal base access role', () => {
    expect(
      computeRoleRecordsPermissions({
        roleDefinition: {
          canCreateAllObjectRecords: false,
          canReadAllObjectRecords: false,
          canUpdateAllObjectRecords: false,
          canSoftDeleteAllObjectRecords: false,
          canDestroyAllObjectRecords: false,
          isPermissionFlagGranted: () => true,
          isPrincipalBaseAccessRole: true,
          objectPermissions: [],
          fieldPermissions: [],
          rowLevelPermissionRules: [],
          rowLevelPermissionPredicates: [],
          rowLevelPermissionPredicateGroups: [],
        },
        objectMetadataCollection: [],
        resolveMorphRelationPermissionFieldIds: (fieldMetadataId) => [
          fieldMetadataId,
        ],
      }),
    ).toMatchObject({ isPrincipalBaseAccessRole: true });
  });

  it('should carry nothing when the role does not set it', () => {
    expect(compute(false).restrictRecordsToGroup).toBeUndefined();
    expect(compute(null).restrictRecordsToGroup).toBeUndefined();
    expect(compute(undefined).restrictRecordsToGroup).toBeUndefined();
  });
});

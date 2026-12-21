import { type ApolloClient } from '@apollo/client';
import { useApolloClient } from '@apollo/client/react';
import { type Meta, type StoryObj } from '@storybook/react-vite';
import { MemoryRouter } from 'react-router-dom';
import { expect, userEvent, waitFor, within } from 'storybook/test';

import { currentWorkspaceMembersState } from '@/auth/states/currentWorkspaceMembersState';
import { MAIN_CONTEXT_STORE_INSTANCE_ID } from '@/context-store/constants/MainContextStoreInstanceId';
import { isMinimalMetadataReadyState } from '@/metadata-store/states/isMinimalMetadataReadyState';
import { ApolloCoreClientContext } from '@/object-metadata/contexts/ApolloCoreClientContext';
import { type EnrichedObjectMetadataItem } from '@/object-metadata/types/EnrichedObjectMetadataItem';
import { type FieldMetadataItem } from '@/object-metadata/types/FieldMetadataItem';
import { recordStoreFamilyState } from '@/object-record/record-store/states/recordStoreFamilyState';
import { type ObjectRecord } from '@/object-record/types/ObjectRecord';
import { PageLayoutContentProvider } from '@/page-layout/contexts/PageLayoutContentContext';
import {
  PAGE_LAYOUT_TEST_INSTANCE_ID,
  PageLayoutTestWrapper,
} from '@/page-layout/hooks/__tests__/PageLayoutTestWrapper';
import { pageLayoutDraftComponentState } from '@/page-layout/states/pageLayoutDraftComponentState';
import { pageLayoutPersistedComponentState } from '@/page-layout/states/pageLayoutPersistedComponentState';
import { type PageLayout } from '@/page-layout/types/PageLayout';
import { type PageLayoutWidget } from '@/page-layout/types/PageLayoutWidget';
import { FieldsWidget } from '@/page-layout/widgets/fields/components/FieldsWidget';
import { WidgetComponentInstanceContext } from '@/page-layout/widgets/states/contexts/WidgetComponentInstanceContext';
import { LayoutRenderingProvider } from '@/ui/layout/contexts/LayoutRenderingContext';
import { WorkspaceSurfaceContext } from '@/ui/layout/contexts/WorkspaceSurfaceContext';
import { jotaiStore } from '@/ui/utilities/state/jotai/jotaiStore';
import { type ViewWithRelations } from '@/views/types/ViewWithRelations';
import { type ReactNode } from 'react';
import {
  RelationOnDeleteAction,
  RelationType,
  StandardObjectNameSingular,
} from 'twenty-shared/types';
import { isDefined } from 'twenty-shared/utils';
import { ComponentDecorator } from 'twenty-ui/testing';
import {
  FieldMetadataType,
  PageLayoutTabLayoutMode,
  PageLayoutType,
  RecordSupportersDocument,
  SetRecordSupportersDocument,
  ViewType,
  WidgetConfigurationType,
  WidgetType,
  PageLayoutWidth,
} from '~/generated-metadata/graphql';
import { ChipGeneratorsDecorator } from '~/testing/decorators/ChipGeneratorsDecorator';
import { FileUploadDecorator } from '~/testing/decorators/FileUploadDecorator';
import { getJestMetadataAndApolloMocksWrapper } from '~/testing/jest/getJestMetadataAndApolloMocksWrapper';
import { mockedWorkspaceMemberData } from '~/testing/mock-data/users';
import { getTestEnrichedObjectMetadataItemsMock } from '~/testing/utils/getTestEnrichedObjectMetadataItemsMock';
import { getMockFieldMetadataItemOrThrow } from '~/testing/utils/getMockFieldMetadataItemOrThrow';
import { getMockObjectMetadataItemOrThrow } from '~/testing/utils/getMockObjectMetadataItemOrThrow';
import { setTestViewsInMetadataStore } from '~/testing/utils/setTestViewsInMetadataStore';
import { setTestObjectMetadataItemsInMetadataStore } from '~/testing/utils/setTestObjectMetadataItemsInMetadataStore';

const companyObjectMetadataItem = getMockObjectMetadataItemOrThrow(
  StandardObjectNameSingular.Company,
);

const nameField = getMockFieldMetadataItemOrThrow({
  objectMetadataItem: companyObjectMetadataItem,
  fieldName: 'name',
});

const addressField = getMockFieldMetadataItemOrThrow({
  objectMetadataItem: companyObjectMetadataItem,
  fieldName: 'address',
});

const employeesField = getMockFieldMetadataItemOrThrow({
  objectMetadataItem: companyObjectMetadataItem,
  fieldName: 'employees',
});

const annualRecurringRevenueField = getMockFieldMetadataItemOrThrow({
  objectMetadataItem: companyObjectMetadataItem,
  fieldName: 'annualRecurringRevenue',
});

const linkedinField = getMockFieldMetadataItemOrThrow({
  objectMetadataItem: companyObjectMetadataItem,
  fieldName: 'linkedinLink',
});

const idealCustomerProfileField = getMockFieldMetadataItemOrThrow({
  objectMetadataItem: companyObjectMetadataItem,
  fieldName: 'idealCustomerProfile',
});

const TEST_RECORD_ID = 'test-fields-widget-record-123';
const FIELDS_VIEW_ID = 'test-fields-view-001';
const TAB_ID_OVERVIEW = 'tab-overview';

const mockCompanyRecord: ObjectRecord = {
  __typename: 'Company',
  id: TEST_RECORD_ID,
  name: 'Acme Corporation',
  address: {
    addressStreet1: '123 Business St',
    addressStreet2: null,
    addressCity: 'San Francisco',
    addressState: 'CA',
    addressPostcode: '94102',
    addressCountry: 'United States',
    addressLat: null,
    addressLng: null,
  },
  employees: 250,
  linkedinLink: {
    primaryLinkUrl: 'https://linkedin.com/company/acme',
    primaryLinkLabel: null,
    secondaryLinks: null,
  },
  idealCustomerProfile: true,
  annualRecurringRevenue: {
    __typename: 'Currency',
    amountMicros: 5000000000000,
    currencyCode: 'USD',
  },
};

const setRecordInStore = (recordId: string, record: ObjectRecord) => {
  jotaiStore.set(recordStoreFamilyState.atomFamily(recordId), record);
};

const JestMetadataAndApolloMocksWrapper = getJestMetadataAndApolloMocksWrapper({
  apolloMocks: [],
});

const CoreClientProviderWrapper = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const apolloClient = useApolloClient() as ApolloClient;

  return (
    <ApolloCoreClientContext.Provider value={apolloClient}>
      {children}
    </ApolloCoreClientContext.Provider>
  );
};

const createPageLayoutWithWidget = (
  widget: PageLayoutWidget,
  objectMetadataId: string,
): PageLayout => ({
  applicationId: 'application-id-mock',
  id: PAGE_LAYOUT_TEST_INSTANCE_ID,
  name: 'Mock Page Layout',
  type: PageLayoutType.RECORD_PAGE,
  isFirstTabPinned: true,
  width: PageLayoutWidth.WIDE,
  isSystemSideEffect: true,
  objectMetadataId,
  universalIdentifier: '20202020-0000-0000-0000-000000000001',
  tabs: [
    {
      isSystemSideEffect: false,
      universalIdentifier: 'universal-identifier-mock',
      __typename: 'PageLayoutTab' as const,
      isActive: true,
      applicationId: '',
      id: TAB_ID_OVERVIEW,
      title: 'Overview',
      position: 0,
      pageLayoutId: PAGE_LAYOUT_TEST_INSTANCE_ID,
      widgets: [widget],
      createdAt: '2024-01-01T00:00:00Z',
      updatedAt: '2024-01-01T00:00:00Z',
      deletedAt: null,
    },
  ],
  createdAt: '2024-01-01T00:00:00Z',
  updatedAt: '2024-01-01T00:00:00Z',
  deletedAt: null,
});

const createFieldsWidget = (viewId: string | null): PageLayoutWidget => ({
  isSystemSideEffect: false,
  universalIdentifier: 'universal-identifier-mock',
  __typename: 'PageLayoutWidget',
  applicationId: '',
  isActive: true,
  id: 'widget-fields',
  pageLayoutTabId: TAB_ID_OVERVIEW,
  type: WidgetType.FIELDS,
  title: 'Fields',
  objectMetadataId: companyObjectMetadataItem.id,
  position: {
    layoutMode: PageLayoutTabLayoutMode.GRID,
    __typename: 'PageLayoutWidgetGridPosition',
    row: 0,
    column: 0,
    rowSpan: 4,
    columnSpan: 4,
  },
  configuration: {
    __typename: 'FieldsConfiguration',
    configurationType: WidgetConfigurationType.FIELDS,
    viewId,
  },
  createdAt: '2024-01-01T00:00:00Z',
  updatedAt: '2024-01-01T00:00:00Z',
  deletedAt: null,
});

const createView = (
  overrides: Partial<ViewWithRelations> = {},
): ViewWithRelations => ({
  id: FIELDS_VIEW_ID,
  name: 'Company Fields',
  objectMetadataId: companyObjectMetadataItem.id,
  type: ViewType.FIELDS_WIDGET,
  icon: 'IconListDetails',
  key: null,
  shouldHideEmptyGroups: false,
  position: 0,
  isCompact: false,
  viewFields: [],
  viewGroups: [],
  viewFilters: [],
  viewSorts: [],
  isPrivate: false,
  createdByUserWorkspaceId: null,
  isActive: true,
  ...overrides,
});

const createViewField = (
  id: string,
  fieldMetadataId: string,
  position: number,
  viewFieldGroupId?: string,
) => ({
  id,
  fieldMetadataId,
  position,
  isVisible: true,
  isActive: true,
  size: 200,
  aggregateOperation: null,
  viewId: FIELDS_VIEW_ID,
  ...(viewFieldGroupId !== undefined && { viewFieldGroupId }),
});

const createViewFieldGroup = (
  id: string,
  name: string,
  position: number,
  viewFields: ReturnType<typeof createViewField>[],
  isVisible = true,
) => ({
  id,
  name,
  position,
  isVisible,
  isCollapsedByDefault: false,
  isActive: true,
  viewId: FIELDS_VIEW_ID,
  viewFields,
});

const SIDE_PANEL_SURFACE_INSTANCE_ID = 'fields-widget-story-side-panel';

const FieldsWidgetStoryRenderer = ({
  view,
  surfaceType = 'main',
  Wrapper = JestMetadataAndApolloMocksWrapper,
  objectMetadataItems = getTestEnrichedObjectMetadataItemsMock(),
}: {
  view: ViewWithRelations;
  surfaceType?: 'main' | 'side-panel';
  Wrapper?: (props: { children: ReactNode }) => ReactNode;
  objectMetadataItems?: EnrichedObjectMetadataItem[];
}) => {
  const widget = createFieldsWidget(FIELDS_VIEW_ID);

  const pageLayoutData = createPageLayoutWithWidget(
    widget,
    companyObjectMetadataItem.id,
  );

  setTestObjectMetadataItemsInMetadataStore(jotaiStore, objectMetadataItems);
  jotaiStore.set(isMinimalMetadataReadyState.atom, true);
  setTestViewsInMetadataStore(jotaiStore, [view]);
  jotaiStore.set(
    pageLayoutPersistedComponentState.atomFamily({
      instanceId: PAGE_LAYOUT_TEST_INSTANCE_ID,
    }),
    pageLayoutData,
  );
  jotaiStore.set(
    pageLayoutDraftComponentState.atomFamily({
      instanceId: PAGE_LAYOUT_TEST_INSTANCE_ID,
    }),
    pageLayoutData,
  );
  setRecordInStore(TEST_RECORD_ID, mockCompanyRecord);

  return (
    <div style={{ width: '400px', padding: '20px' }}>
      <Wrapper>
        <CoreClientProviderWrapper>
          <PageLayoutTestWrapper store={jotaiStore}>
            <LayoutRenderingProvider
              value={{
                layoutType: PageLayoutType.RECORD_PAGE,
                targetRecordIdentifier: {
                  id: TEST_RECORD_ID,
                  targetObjectNameSingular:
                    companyObjectMetadataItem.nameSingular,
                },
              }}
            >
              <PageLayoutContentProvider
                value={{
                  layoutMode: PageLayoutTabLayoutMode.VERTICAL_LIST,
                  presentation: 'stack',
                  tabId: TAB_ID_OVERVIEW,
                }}
              >
                <WidgetComponentInstanceContext.Provider
                  value={{ instanceId: widget.id }}
                >
                  <WorkspaceSurfaceContext.Provider
                    value={{
                      type: surfaceType,
                      instanceId:
                        surfaceType === 'side-panel'
                          ? SIDE_PANEL_SURFACE_INSTANCE_ID
                          : MAIN_CONTEXT_STORE_INSTANCE_ID,
                      ownsRouteLocation: surfaceType === 'main',
                    }}
                  >
                    <FieldsWidget widget={widget} />
                  </WorkspaceSurfaceContext.Provider>
                </WidgetComponentInstanceContext.Provider>
              </PageLayoutContentProvider>
            </LayoutRenderingProvider>
          </PageLayoutTestWrapper>
        </CoreClientProviderWrapper>
      </Wrapper>
    </div>
  );
};

const meta: Meta<typeof FieldsWidget> = {
  title: 'Modules/PageLayout/Widgets/FieldsWidget',
  component: FieldsWidget,
  decorators: [
    ComponentDecorator,
    ChipGeneratorsDecorator,
    FileUploadDecorator,
    (Story) => (
      <MemoryRouter>
        <Story />
      </MemoryRouter>
    ),
  ],
  parameters: {
    layout: 'centered',
  },
};

export default meta;
type Story = StoryObj<typeof FieldsWidget>;

export const WithViewFieldGroups: Story = {
  render: () => {
    const contactInfoFields = [
      createViewField('vf-name', nameField.id, 0, 'group-contact-info'),
      createViewField('vf-address', addressField.id, 1, 'group-contact-info'),
      createViewField('vf-linkedin', linkedinField.id, 2, 'group-contact-info'),
    ];

    const businessFields = [
      createViewField('vf-employees', employeesField.id, 0, 'group-business'),
      createViewField(
        'vf-arr',
        annualRecurringRevenueField.id,
        1,
        'group-business',
      ),
      createViewField(
        'vf-icp',
        idealCustomerProfileField.id,
        2,
        'group-business',
      ),
    ];

    const view = createView({
      viewFields: [...contactInfoFields, ...businessFields],
      viewFieldGroups: [
        createViewFieldGroup(
          'group-contact-info',
          'Contact Info',
          0,
          contactInfoFields,
        ),
        createViewFieldGroup('group-business', 'Business', 1, businessFields),
      ],
    });

    return <FieldsWidgetStoryRenderer view={view} />;
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    const contactInfoHeader = await canvas.findByText('Contact Info');
    expect(contactInfoHeader).toBeVisible();

    const businessHeader = await canvas.findByText('Business');
    expect(businessHeader).toBeVisible();

    const companyName = await canvas.findByText('Acme Corporation');
    expect(companyName).toBeVisible();
  },
};

export const WithSingleViewFieldGroup: Story = {
  render: () => {
    const contactInfoFields = [
      createViewField('vf-name', nameField.id, 0, 'group-contact-info'),
      createViewField('vf-address', addressField.id, 1, 'group-contact-info'),
      createViewField('vf-linkedin', linkedinField.id, 2, 'group-contact-info'),
    ];

    const view = createView({
      viewFields: contactInfoFields,
      viewFieldGroups: [
        createViewFieldGroup(
          'group-contact-info',
          'Contact Info',
          0,
          contactInfoFields,
        ),
      ],
    });

    return <FieldsWidgetStoryRenderer view={view} />;
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    const companyName = await canvas.findByText('Acme Corporation');
    expect(companyName).toBeVisible();

    expect(canvas.queryByText('Contact Info')).not.toBeInTheDocument();
  },
};

export const WithDefaultGroups: Story = {
  render: () => {
    const view = createView();

    return <FieldsWidgetStoryRenderer view={view} />;
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    const creationDateElements = await canvas.findAllByText('Creation date');
    expect(creationDateElements.length).toBeGreaterThan(0);
    expect(creationDateElements[0]).toBeVisible();

    expect(canvas.queryByText('General')).not.toBeInTheDocument();
  },
};

export const Empty: Story = {
  render: () => {
    const view = createView({
      viewFieldGroups: [
        createViewFieldGroup('group-empty', 'Empty Group', 0, [], false),
      ],
    });

    return <FieldsWidgetStoryRenderer view={view} />;
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await waitFor(() => {
      expect(canvas.getByText('No fields to display')).toBeVisible();
    });

    await waitFor(() => {
      expect(
        canvas.getByText('Configure this widget to display fields'),
      ).toBeVisible();
    });
  },
};

// The anchored portal looks up a surface-scoped id; an unscoped anchor id would leave the cell inert.
const openEditModeOnEmployees = async ({
  canvasElement,
}: {
  canvasElement: HTMLElement;
}) => {
  const canvas = within(canvasElement);

  const [employeesValue] = await canvas.findAllByText('250');
  await userEvent.hover(employeesValue);

  const hoveredValues = await canvas.findAllByText('250');
  await userEvent.click(hoveredValues[hoveredValues.length - 1]);

  await waitFor(() => {
    expect(canvasElement.querySelector('input')).not.toBeNull();
  });
};

const singleGroupView = () => {
  const contactInfoFields = [
    createViewField('vf-name', nameField.id, 0, 'group-contact-info'),
    createViewField('vf-employees', employeesField.id, 1, 'group-contact-info'),
  ];

  return createView({
    viewFields: contactInfoFields,
    viewFieldGroups: [
      createViewFieldGroup(
        'group-contact-info',
        'Contact Info',
        0,
        contactInfoFields,
      ),
    ],
  });
};

export const OpensEditModeOnMainSurface: Story = {
  render: () => <FieldsWidgetStoryRenderer view={singleGroupView()} />,
  play: openEditModeOnEmployees,
};

export const OpensEditModeInSidePanel: Story = {
  render: () => (
    <FieldsWidgetStoryRenderer
      view={singleGroupView()}
      surfaceType="side-panel"
    />
  ),
  play: openEditModeOnEmployees,
};

const OWNER_FIELD_METADATA_ID = 'fields-widget-story-owner-field';

// The standard mock has no member relation, which is what names the owner of a record
const getObjectMetadataItemsWithOwnerField =
  (): EnrichedObjectMetadataItem[] => {
    const objectMetadataItems = getTestEnrichedObjectMetadataItemsMock();
    const workspaceMemberObjectMetadataItem = objectMetadataItems.find(
      ({ nameSingular }) => nameSingular === 'workspaceMember',
    );

    if (!isDefined(workspaceMemberObjectMetadataItem)) {
      throw new Error('workspaceMember is missing from the mock metadata');
    }

    const ownerField: FieldMetadataItem = {
      ...employeesField,
      id: OWNER_FIELD_METADATA_ID,
      universalIdentifier: OWNER_FIELD_METADATA_ID,
      type: FieldMetadataType.RELATION,
      name: 'accountOwner',
      label: 'Account Owner',
      icon: 'IconUser',
      settings: {
        onDelete: RelationOnDeleteAction.SET_NULL,
        relationType: RelationType.MANY_TO_ONE,
        joinColumnName: 'accountOwnerId',
      },
      relation: {
        type: RelationType.MANY_TO_ONE,
        sourceFieldMetadata: {
          id: OWNER_FIELD_METADATA_ID,
          name: 'accountOwner',
        },
        targetFieldMetadata: {
          id: `${OWNER_FIELD_METADATA_ID}-target`,
          name: 'ownedCompanies',
        },
        sourceObjectMetadata: {
          id: companyObjectMetadataItem.id,
          nameSingular: companyObjectMetadataItem.nameSingular,
          namePlural: companyObjectMetadataItem.namePlural,
        },
        targetObjectMetadata: {
          id: workspaceMemberObjectMetadataItem.id,
          nameSingular: workspaceMemberObjectMetadataItem.nameSingular,
          namePlural: workspaceMemberObjectMetadataItem.namePlural,
        },
      },
    };

    return objectMetadataItems.map((objectMetadataItem) =>
      objectMetadataItem.id === companyObjectMetadataItem.id
        ? {
            ...objectMetadataItem,
            fields: [...objectMetadataItem.fields, ownerField],
          }
        : objectMetadataItem,
    );
  };

const ownerThenSupportersView = () => {
  const contactInfoFields = [
    createViewField('vf-name', nameField.id, 0, 'group-contact-info'),
    createViewField(
      'vf-owner',
      OWNER_FIELD_METADATA_ID,
      1,
      'group-contact-info',
    ),
    createViewField('vf-employees', employeesField.id, 2, 'group-contact-info'),
  ];

  return createView({
    viewFields: contactInfoFields,
    viewFieldGroups: [
      createViewFieldGroup(
        'group-contact-info',
        'Contact Info',
        0,
        contactInfoFields,
      ),
    ],
  });
};
const RECORD_SUPPORTER_IDS = [
  '20202020-8b1e-4a0f-9d2b-000000000001',
  '20202020-8b1e-4a0f-9d2b-000000000002',
];
const OTHER_WORKSPACE_MEMBER_ID = '20202020-8b1e-4a0f-9d2b-000000000003';

const recordSupportersStoryMembers = [
  {
    ...mockedWorkspaceMemberData,
    id: RECORD_SUPPORTER_IDS[0],
    name: { firstName: 'Jane', lastName: 'Cooper' },
    userEmail: 'jane.cooper@example.com',
  },
  {
    ...mockedWorkspaceMemberData,
    id: RECORD_SUPPORTER_IDS[1],
    name: { firstName: 'John', lastName: 'Reynolds' },
    userEmail: 'john.reynolds@example.com',
  },
  {
    ...mockedWorkspaceMemberData,
    id: OTHER_WORKSPACE_MEMBER_ID,
    name: { firstName: 'Paul', lastName: 'Walker' },
    userEmail: 'paul.walker@example.com',
  },
];

const getRecordSupportersWrapper = ({
  workspaceMemberIds,
  canSet,
}: {
  workspaceMemberIds: string[];
  canSet: boolean;
}) =>
  getJestMetadataAndApolloMocksWrapper({
    apolloMocks: [
      {
        request: {
          query: RecordSupportersDocument,
          variables: {
            objectMetadataId: companyObjectMetadataItem.id,
            recordId: TEST_RECORD_ID,
          },
        },
        result: {
          data: {
            recordSupporters: {
              __typename: 'RecordSupporters',
              workspaceMemberIds,
              canSet,
            },
          },
        },
      },
      {
        request: {
          query: SetRecordSupportersDocument,
          variables: {
            objectMetadataId: companyObjectMetadataItem.id,
            recordId: TEST_RECORD_ID,
            workspaceMemberIds: [
              ...RECORD_SUPPORTER_IDS,
              OTHER_WORKSPACE_MEMBER_ID,
            ],
          },
        },
        result: {
          data: {
            setRecordSupporters: {
              __typename: 'RecordSupporters',
              workspaceMemberIds: [
                ...RECORD_SUPPORTER_IDS,
                OTHER_WORKSPACE_MEMBER_ID,
              ],
              canSet: true,
            },
          },
        },
        delay: 300,
      },
    ],
    onInitializeJotaiStore: (store) => {
      store.set(
        currentWorkspaceMembersState.atom,
        recordSupportersStoryMembers,
      );
    },
  });

export const WithRecordSupportersUnderOwner: Story = {
  render: () => (
    <FieldsWidgetStoryRenderer
      view={ownerThenSupportersView()}
      objectMetadataItems={getObjectMetadataItemsWithOwnerField()}
      Wrapper={getRecordSupportersWrapper({
        workspaceMemberIds: RECORD_SUPPORTER_IDS,
        canSet: true,
      })}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    const ownerLabel = await canvas.findByText('Account Owner');
    const supportersLabel = await canvas.findByText('Supporters');

    expect(
      ownerLabel.compareDocumentPosition(supportersLabel) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      supportersLabel.compareDocumentPosition(canvas.getByText('Employees')) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(await canvas.findByText('Jane Cooper')).toBeVisible();
    expect(canvas.getByText('John Reynolds')).toBeVisible();

    await userEvent.click(canvas.getByText('Jane Cooper'));

    const membersList = await within(document.body).findByRole('listbox', {
      name: 'Members',
    });

    await userEvent.click(
      within(membersList).getByRole('option', { name: /Paul Walker/ }),
    );

    expect(await canvas.findByText('Paul Walker')).toBeVisible();
  },
};

export const WithoutRecordSupporters: Story = {
  render: () => (
    <FieldsWidgetStoryRenderer
      view={singleGroupView()}
      Wrapper={getRecordSupportersWrapper({
        workspaceMemberIds: [],
        canSet: true,
      })}
    />
  ),
};

export const WithoutRecordSupportersAccess: Story = {
  render: () => (
    <FieldsWidgetStoryRenderer
      view={singleGroupView()}
      Wrapper={getRecordSupportersWrapper({
        workspaceMemberIds: RECORD_SUPPORTER_IDS,
        canSet: false,
      })}
    />
  ),
};

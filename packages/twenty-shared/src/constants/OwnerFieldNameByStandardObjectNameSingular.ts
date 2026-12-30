// Standard objects name their owner differently, so it cannot be derived from one convention
export const OWNER_FIELD_NAME_BY_STANDARD_OBJECT_NAME_SINGULAR: Record<
  string,
  string
> = {
  company: 'accountOwner',
  note: 'accountOwner',
  person: 'accountOwner',
  opportunity: 'owner',
  task: 'assignee',
};

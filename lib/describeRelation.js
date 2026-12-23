import { firstName } from '@/lib/firstName';

/** What someone is to the account holder, such as 'Your son', or 'You'. */
export function describeRelation(relation) {
  return relation === 'self' ? 'You' : `Your ${relation}`;
}

/** The start of 'Your report' or 'Aarav's report', for something that belongs to one person. */
export function describeOwner({ name, relation }) {
  return relation === 'self' ? 'Your' : `${firstName(name)}'s`;
}

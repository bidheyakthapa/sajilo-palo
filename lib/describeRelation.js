/** What someone is to the account holder, such as 'Your son', or 'You'. */
export function describeRelation(relation) {
  return relation === 'self' ? 'You' : `Your ${relation}`;
}

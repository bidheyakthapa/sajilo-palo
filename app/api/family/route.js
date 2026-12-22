import { apiRoute } from '@/lib/api/route';
import { addFamilyMember, listFamily } from '@/lib/services/family';
import { familyMemberSchema } from '@/lib/validation/family';

export const GET = apiRoute({
  roles: ['patient'],
  handler: ({ user }) => listFamily(user),
});

export const POST = apiRoute({
  roles: ['patient'],
  schema: familyMemberSchema,
  handler: ({ user, input }) => addFamilyMember(user, input),
});

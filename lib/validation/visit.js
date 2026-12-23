import { z } from 'zod';
import { addressIdSchema } from '@/lib/validation/id';

export const visitSchema = z.object({ id: addressIdSchema('We could not find this visit.') });

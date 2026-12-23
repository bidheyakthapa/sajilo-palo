import { z } from 'zod';
import { addressIdSchema, idSchema } from '@/lib/validation/id';
import { cleanLines } from '@/lib/validation/text';

export const MOST_FILE_BYTES = 5 * 1024 * 1024;
export const FILE_TOO_BIG = 'This file is too big. Choose one of 5 MB or less.';

/** The files that a report can be, and the ending that each gets when it is saved. */
export const REPORT_FILE_TYPES = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
};
export const WRONG_FILE_TYPE = 'Choose a PDF, JPG or PNG file.';

const reportId = 'We could not find this report.';
const expectedOn = z.iso.date('Choose the day when the report is ready.');

/** The day for each test of the patient at the lab. */
export const sampleSchema = z.object({
  stopId: idSchema('There is no patient on the screen.'),
  tests: z
    .array(z.object({ orderId: idSchema(reportId), expectedOn }, reportId), reportId)
    .min(1, reportId),
});

export const reportDaySchema = z.object({ orderId: idSchema(reportId), expectedOn });

/** A report that was attached to the wrong person. */
export const takeBackSchema = z.object({ orderId: idSchema(reportId) });

/** A finished report. A form with a file sends every value as text, so the id is one too. */
export const attachReportSchema = z
  .object({
    orderId: addressIdSchema(reportId),
    result: z
      .string('Type the result again.')
      .overwrite(cleanLines)
      .max(2000, 'This result is too long.')
      .default(''),
    file: z
      .instanceof(File, { message: WRONG_FILE_TYPE })
      .refine(({ type }) => Object.hasOwn(REPORT_FILE_TYPES, type), WRONG_FILE_TYPE)
      .refine(({ size }) => size > 0, 'This file is empty. Choose another one.')
      .refine(({ size }) => size <= MOST_FILE_BYTES, FILE_TOO_BIG)
      .nullish(),
  })
  .refine(({ result, file }) => result || file, {
    message: 'Add the result or a file.',
    path: ['result'],
  });

export const reportSchema = z.object({ id: addressIdSchema(reportId) });

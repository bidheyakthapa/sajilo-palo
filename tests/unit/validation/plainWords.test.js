import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { test } from 'node:test';

const FOLDER = 'lib/validation';
const JUNK = [undefined, null, true, 5, -1.5, 'x', '\u0000', {}, [], [null], [5], [{}]];
const PROGRAMMERS_WORDS = /invalid|expected|received|unrecognized|too (small|big): /i;

/** Every schema of every form, with its name. */
async function findSchemas() {
  const files = readdirSync(FOLDER, { recursive: true }).filter((file) => file.endsWith('.js'));
  const modules = await Promise.all(files.map((file) => import(`@/${FOLDER}/${file}`)));
  return modules.flatMap((module) => Object.entries(module)).filter(([, each]) => each?.shape);
}

test('no schema ever answers in the words of a programmer', async () => {
  const schemas = await findSchemas();
  assert.ok(schemas.length > 30);

  for (const [name, schema] of schemas) {
    for (const junk of JUNK) {
      const values = Object.fromEntries(Object.keys(schema.shape).map((field) => [field, junk]));
      for (const { path, message } of schema.safeParse(values).error?.issues ?? []) {
        assert.doesNotMatch(message, PROGRAMMERS_WORDS, `${name}, ${path.join('.')}`);
      }
    }
  }
});

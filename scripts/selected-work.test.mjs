import { readFile } from 'node:fs/promises';
import { strict as assert } from 'node:assert';
import { test } from 'node:test';

const staged = new URL('../.deploy/public/portfolio/', import.meta.url);
const source = (file) => readFile(new URL(file, staged), 'utf8');
const cases = ['case-workflow-automation', 'research-hotel', 'research-ev'];

for (const suffix of ['', '.vi']) {
  const locale = suffix ? 'vi' : 'en';
  test(`selected work links to the three published cases in ${locale}`, async () => {
    const [home, projects] = await Promise.all([
      source(`index${suffix}.html`), source(`projects${suffix}.html`),
    ]);
    assert.ok(home.includes(`href="projects${suffix}.html#selected-work"`));
    const section = projects.match(/<section\b[^>]*\bid="selected-work"[^>]*>[\s\S]*?<\/section>/g);
    assert.equal(section?.length, 1, 'selected work anchor must be unique');
    const links = [...section[0].matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)].map(match => match[1]);
    assert.deepEqual(links, cases.map(slug => `${slug}${suffix}.html`));
    for (const link of links) {
      assert.match(await source(link), new RegExp(`<html\\b[^>]*lang="${locale}"`));
    }
  });
}

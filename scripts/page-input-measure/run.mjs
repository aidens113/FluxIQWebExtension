import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { mkdir, mkdtemp, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { capturePage, measureCapture } from './index.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const require = createRequire(path.join(root, 'packages/test-runner/package.json'));
const { chromium } = require('@playwright/test');
const targets = [
  ['eldorado', 'https://www.eldorado.gg/osrs-accounts-for-sale/a/10-1-0'],
  ['ikea', 'https://www.ikea.com/us/en/cat/sofas-fu003/'],
  ['nike', 'https://www.nike.com/w/mens-shoes-nik1zy7ok'],
  ['bbc', 'https://www.bbc.com/news'],
  ['remoteok', 'https://remoteok.com/'],
  ['python', 'https://discuss.python.org/latest'],
  ['hackernews', 'https://news.ycombinator.com/'],
  ['lobsters', 'https://lobste.rs/'],
];
const options = process.argv.slice(2);
const argument = (name, fallback) => options.includes(name) ? options[options.indexOf(name) + 1] : fallback;
const runName = argument('--run', `lean-${new Date().toISOString().replace(/[:.]/gu, '-')}`);
if (!/^[\w-]+$/u.test(runName)) throw new Error('Run name must be a safe directory name');
const run = path.resolve(root, 'test-runs', 'page-input-measure', runName);
const selected = argument('--pages', '').split(',').filter(Boolean);
if (selected.some((id) => !targets.some(([slug]) => slug === id))) throw new Error('Unknown page identifier');
await mkdir(run, { recursive: true });
const summary = [];
for (const [slug, url] of targets.filter(([slug]) => !selected.length || selected.includes(slug))) {
  const directory = path.join(run, slug);
  await mkdir(directory, { recursive: true });
  const profile = await mkdtemp(path.join(directory, 'anonymous-profile-'));
  if (!profile.startsWith(`${run}${path.sep}`)) throw new Error('Profile escaped ignored run directory');
  let context;
  const started = Date.now();
  try {
    context = await chromium.launchPersistentContext(profile, { headless: true, viewport: { width: 1534, height: 945 } });
    const page = context.pages()[0] || await context.newPage();
    const navigation = [];
    let response;
    try { response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 }); }
    catch (error) { navigation.push({ stage: 'domcontentloaded', error: error.name }); }
    for (const state of ['load', 'networkidle']) {
      try { await page.waitForLoadState(state, { timeout: 12000 }); }
      catch (error) { navigation.push({ stage: state, error: error.name }); }
    }
    await page.waitForTimeout(4000);
    const captured = await page.evaluate(capturePage);
    const title = await page.title();
    const metadata = { slug, url, finalUrl: new URL(page.url()).origin + new URL(page.url()).pathname, title, status: response?.status() ?? null, navigation, browser: context.browser()?.version() ?? 'Chromium', viewport: { width: 1534, height: 945 }, milliseconds: Date.now() - started, counts: captured.counts, coverage: captured.coverage };
    await writeFile(path.join(directory, 'capture.json'), JSON.stringify({ ...captured, metadata }));
    await page.screenshot({ path: path.join(directory, 'page.png'), fullPage: false });
    const variants = await measureCapture(captured, directory);
    const record = { ...metadata, variants };
    await writeFile(path.join(directory, 'metrics.json'), JSON.stringify(record, null, 2));
    summary.push(record);
    console.log(JSON.stringify({ page: slug, status: metadata.status, milliseconds: metadata.milliseconds, visibleElements: captured.tree ? variants.all.emittedHandles : 0, controls: variants.all.emittedControls, characters: Object.fromEntries(Object.entries(variants).map(([name, value]) => [name, value.characters])), estimatedTokens: Object.fromEntries(Object.entries(variants).map(([name, value]) => [name, value.estimatedTokens])), lists: variants.first5.lists.length, inaccessibleFrames: captured.coverage.inaccessibleFrames }));
  } catch (error) {
    const record = { slug, url, error: error.name, milliseconds: Date.now() - started };
    summary.push(record);
    console.log(JSON.stringify(record));
  } finally {
    if (context) await context.close();
    await writeFile(path.join(run, 'summary.json'), JSON.stringify(summary, null, 2));
    // Windows can retain Chromium's log handle briefly after context.close().
    try { await rm(profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 }); }
    catch (error) { console.log(JSON.stringify({ page: slug, profileCleanup: error.code, ignoredProfileRetained: true })); }
  }
}
// Tokenizer availability is checked locally only; this script never calls a model.
const tokenizerAvailability = {};
for (const name of ['@anthropic-ai/tokenizer', 'tiktoken', 'js-tiktoken', 'gpt-tokenizer']) {
  try { tokenizerAvailability[name] = require.resolve(name); } catch { tokenizerAvailability[name] = 'not installed'; }
}
await writeFile(path.join(run, 'tokenizers.json'), JSON.stringify(tokenizerAvailability, null, 2));
console.log(JSON.stringify({ run: path.relative(root, run), pages: summary.length, tokenMethod: 'characters / 3.5 estimate', modelCalls: 0 }));
if (summary.some((record) => record.error !== undefined)) process.exitCode = 1;

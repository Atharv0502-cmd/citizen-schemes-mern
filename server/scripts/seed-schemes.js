'use strict';
/* Imports the supplied dataset (server/data/tableConvert.com_s8ei9w.json) into MongoDB.
   Idempotent: schemes are upserted by slug, so running it again updates rather than duplicates.
   Usage: npm run seed:schemes [-- path/to/other.json] */
const fs = require('fs');
const path = require('path');
const env = require('../config/env');
const { connectDB, disconnectDB } = require('../config/db');
const Scheme = require('../models/Scheme');
const { deriveScheme, parseRows } = require('../utils/deriveScheme');

async function importSchemes(file) {
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!Array.isArray(raw)) throw new Error('Dataset must be a JSON array');
  const rows = parseRows(raw);
  const seen = new Set(); const docs = []; let skipped = 0, dup = 0;
  for (const [grp, r] of rows) {
    if (!r.slug || !String(r.scheme_name).trim()) { skipped++; continue; }
    if (seen.has(r.slug)) { dup++; continue; }
    seen.add(r.slug); docs.push(deriveScheme(grp, r));
  }
  await Scheme.init();                         // make sure indexes exist
  /* New schemes are bulk-inserted; schemes already in the DB (same slug) are updated in place, never duplicated. */
  const existing = new Set((await Scheme.find({}).select('slug').lean()).map((x) => x.slug));
  const fresh = docs.filter((d) => !existing.has(d.slug)), known = docs.filter((d) => existing.has(d.slug));
  let inserted = 0, updated = 0;
  for (let i = 0; i < fresh.length; i += 200) {
    const r = await Scheme.insertMany(fresh.slice(i, i + 200), { ordered: false, lean: true });
    inserted += r.length;
    if (process.stdout.isTTY || process.env.SEED_VERBOSE) process.stdout.write(`\r  inserted ${inserted}/${fresh.length}`);
  }
  for (let i = 0; i < known.length; i += 200) {
    const r = await Scheme.bulkWrite(known.slice(i, i + 200).map((d) => ({ updateOne: { filter: { slug: d.slug }, update: { $set: d } } })), { ordered: false });
    updated += r.modifiedCount;
  }
  return { rows: rows.length, imported: docs.length, inserted, updated, skipped, duplicateSlugs: dup };
}

module.exports = { importSchemes };

if (require.main === module) {
  (async () => {
    const file = process.argv[2] ? path.resolve(process.argv[2]) : path.join(__dirname, '..', 'data', 'tableConvert.com_s8ei9w.json');
    console.log('Importing', file);
    await connectDB();
    const t = Date.now();
    const r = await importSchemes(file);
    console.log(`Done in ${((Date.now() - t) / 1000).toFixed(1)}s:`, r, '| total in DB:', await Scheme.countDocuments());
    await disconnectDB();
  })().catch((e) => { console.error('Import failed:', e.message); process.exit(1); });
}

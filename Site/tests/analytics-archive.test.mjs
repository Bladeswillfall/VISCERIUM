import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import {
  buildAcquisitionStatsQuery,
  buildInteractionStatsQuery,
  buildPageStatsQuery,
  buildTrafficDimensionStatsQuery,
  countCommentsByCommunity,
  dailyCatchupTasks,
  dateRange,
  londonBoundaryMs,
  monthRange,
  monthlyCatchupTasks,
  nullableSum,
  parseArgs,
} from '../../Infrastructure/analytics/archive.mjs';

const id = '2bef0971-7237-40d5-b247-b7812c0dad55';

test('backfill date ranges are inclusive', () => {
  assert.deepEqual(dateRange('2026-08-30', '2026-09-01'), [
    '2026-08-30',
    '2026-08-31',
    '2026-09-01',
  ]);
});

test('monthly tasks cover the whole calendar month without summing daily uniques', () => {
  assert.deepEqual(monthRange('2026-08'), { start: '2026-08-01', end: '2026-09-01' });
  assert.deepEqual(parseArgs(['--month=2026-08']).tasks, [
    { kind: 'monthly', key: '2026-08-01', start: '2026-08-01', end: '2026-09-01' },
  ]);
});

test('historical ranges do not attach current snapshots by default', () => {
  assert.equal(parseArgs(['--from=2026-08-26', '--to=2026-08-27']).snapshots, false);
  assert.equal(parseArgs(['--date=2026-08-26']).snapshots, false);
  assert.equal(parseArgs(['--date=2026-08-26', '--snapshots']).snapshots, true);
});

test('automatic daily catch-up replays every missing period', () => {
  assert.deepEqual(dailyCatchupTasks('2026-09-10', '2026-09-13'), [
    { kind: 'daily', key: '2026-09-11', start: '2026-09-11', end: '2026-09-12' },
    { kind: 'daily', key: '2026-09-12', start: '2026-09-12', end: '2026-09-13' },
    { kind: 'daily', key: '2026-09-13', start: '2026-09-13', end: '2026-09-14' },
  ]);
  assert.deepEqual(dailyCatchupTasks(null, '2026-09-13'), [
    { kind: 'daily', key: '2026-09-13', start: '2026-09-13', end: '2026-09-14' },
  ]);
  assert.deepEqual(dailyCatchupTasks('2026-09-13', '2026-09-13'), []);
});

test('automatic monthly catch-up archives every missing completed month', () => {
  assert.deepEqual(monthlyCatchupTasks([], '2026-09-14'), [
    { kind: 'monthly', key: '2026-08-01', start: '2026-08-01', end: '2026-09-01' },
  ]);
  assert.deepEqual(monthlyCatchupTasks([], '2026-11-04'), [
    { kind: 'monthly', key: '2026-08-01', start: '2026-08-01', end: '2026-09-01' },
    { kind: 'monthly', key: '2026-09-01', start: '2026-09-01', end: '2026-10-01' },
    { kind: 'monthly', key: '2026-10-01', start: '2026-10-01', end: '2026-11-01' },
  ]);
  assert.deepEqual(monthlyCatchupTasks(['2026-08-01', '2026-10-01'], '2026-11-04'), [
    { kind: 'monthly', key: '2026-09-01', start: '2026-09-01', end: '2026-10-01' },
  ]);
  assert.deepEqual(monthlyCatchupTasks(['2026-08-01'], '2026-09-14'), []);
});

test('site snapshot totals stay null when any page snapshot is unavailable', () => {
  assert.equal(nullableSum([4, 0, 2]), 6);
  assert.equal(nullableSum([4, null, 2]), null);
});

test('Europe/London boundaries follow BST and GMT', () => {
  assert.equal(new Date(londonBoundaryMs('2026-09-14')).toISOString(), '2026-09-13T23:00:00.000Z');
  assert.equal(new Date(londonBoundaryMs('2026-12-14')).toISOString(), '2026-12-14T00:00:00.000Z');
});

test('Remark42 activity is counted by permanent community thread ID and London day', () => {
  const counts = countCommentsByCommunity([
    { time: '2026-09-13T22:59:59Z', locator: { url: `https://www.viscerium.co.uk/community/${id}/` } },
    { time: '2026-09-13T23:00:00Z', locator: { url: `https://www.viscerium.co.uk/community/${id}/` } },
    { time: '2026-09-14T22:59:59Z', locator: { url: `https://www.viscerium.co.uk/community/${id}/` } },
    { time: '2026-09-14T23:00:00Z', locator: { url: `https://www.viscerium.co.uk/community/${id}/` } },
  ], '2026-09-14', '2026-09-15');
  assert.equal(counts.get(id), 2);
});

test('page stats count visitors once across current and historical paths', () => {
  const query = buildPageStatsQuery({
    columns: new Set(['identified_user_id']),
    hostnames: ['www.viscerium.co.uk', 'viscerium.co.uk'],
    start: '2026-09-08',
    end: '2026-09-09',
    pages: [{
      community_id: '11e8b074-d296-478b-8d90-29b11cf24e4b',
      pathname: '/statements/human-authorship-and-ai/',
      pathnames: [
        '/statements/human-authorship-and-ai/',
        '/statements/human-authorship,-ai-&-the-tools-we-use/',
      ],
    }],
  });
  assert.match(query, /uniqExactIf\(s\.effective_user_id/);
  assert.match(query, /anyIf\(identified_user_id/);
  assert.match(query, /\/statements\/human-authorship-and-ai\//);
  assert.match(query, /\/statements\/human-authorship,-ai-&-the-tools-we-use\//);
});

test('Rybbit archive queries preserve interactions, session acquisition and coarse traffic dimensions', () => {
  const columns = new Set([
    'identified_user_id',
    'event_name',
    'props',
    'tag',
    'channel',
    'referrer',
    'url_parameters',
    'device_type',
    'browser',
    'operating_system',
    'country',
    'region',
    'is_datacenter_asn',
  ]);
  const input = {
    columns,
    hostnames: ['www.viscerium.co.uk', 'viscerium.co.uk'],
    start: '2026-09-08',
    end: '2026-09-09',
  };

  const interactions = buildInteractionStatsQuery(input);
  assert.match(interactions, /e\.type != 'pageview'/);
  assert.match(interactions, /toJSONString\(mapFilter/);
  assert.match(interactions, /JSONExtractString\(CAST\(e\.props AS String\), 'placement'\)/);
  assert.doesNotMatch(interactions, /CAST\(e\.props AS String\) AS properties/);
  assert.match(interactions, /uniqExact\(e\.session_id\)/);
  assert.match(interactions, /is_datacenter_asn = 1, 'yes', 'no'/);

  const acquisition = buildAcquisitionStatsQuery(input);
  assert.match(acquisition, /CandidateSessions AS/);
  assert.match(acquisition, /argMin\(url_parameters\['utm_campaign'\], timestamp\) AS utm_campaign/);
  assert.match(acquisition, /f\.first_timestamp >= toDateTime/);
  assert.match(acquisition, /toUInt64\(count\(\)\) AS sessions/);

  const traffic = buildTrafficDimensionStatsQuery(input);
  assert.match(traffic, /e\.type = 'pageview'/);
  assert.match(traffic, /e\.device_type AS device_type/);
  assert.match(traffic, /e\.country AS country/);
  assert.match(traffic, /uniqExact\(e\.session_id\)/);
});

test('an archive insert failure leaves its period eligible for automatic retry', () => {
  const source = readFileSync(new URL('../../Infrastructure/analytics/archive.mjs', import.meta.url), 'utf8');
  const writeRowsSource = source.slice(source.indexOf('function writeRows('), source.indexOf('async function archiveTask('));
  const tables = ['page_periods', 'interaction_periods', 'acquisition_periods', 'traffic_dimension_periods'];
  for (const failedTable of tables) {
    const inserted = new Set();
    let fail = true;
    const writeRows = vm.runInNewContext(`${writeRowsSource}\nwriteRows`, {
      sqlString: JSON.stringify,
      execClickHouse: (sql) => {
        assert.match(sql, /^\s*ALTER TABLE viscerium_metrics\.site_periods DELETE/);
        inserted.clear();
      },
      insertClickHouse: (table) => {
        const name = table.split('.').at(-1);
        if (fail && name === failedTable) throw new Error('injected insert failure');
        inserted.add(name);
      },
    });
    const task = { kind: 'monthly', key: '2026-10-01' };
    const rows = { pageRows: [{}], siteRow: {}, interactionRows: [{}], acquisitionRows: [{}], trafficDimensionRows: [{}] };
    assert.throws(() => writeRows(task, rows), /injected insert failure/);
    assert.equal(inserted.has('site_periods'), false, failedTable);
    assert.ok(monthlyCatchupTasks(['2026-08-01', '2026-09-01'], '2026-11-04').some((item) => item.key === task.key));
    assert.ok(dailyCatchupTasks('2026-09-30', '2026-10-01').some((item) => item.key === task.key));
    fail = false;
    writeRows(task, rows);
    assert.deepEqual([...inserted], [...tables, 'site_periods']);
  }
});

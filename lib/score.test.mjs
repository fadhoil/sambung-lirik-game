import assert from 'node:assert/strict';
import { accuracy, points, rank } from './score.mjs';

assert.equal(accuracy('Hello world', 'hello, world!'), 1);
const typo = accuracy('hello wurld', 'hello world');
assert.ok(typo >= 0.85 && typo < 1);
assert.equal(accuracy('hello', 'hello world'), 0.5);
assert.ok(accuracy('abc def', 'hello world') < 0.5);
assert.equal(accuracy('', 'x'), 0);
assert.equal(points(1, 1), 100);
assert.equal(points(1, 0.5), 50);
assert.equal(points(0.4, 1), 0);
assert.ok(points(0.9, 1) < points(1, 1));

// tercepat dengan 100% tepat = 100; semua yang 100% tepat harus di atas yang typo, walau yang typo lebih cepat
const r = rank([
  { acc: 0.95, t: 1000, pts: 90 },
  { acc: 1, t: 3000, pts: 85 },
  { acc: 1, t: 4000, pts: 80 },
  { acc: 0.6, t: 500, pts: 58 },
]);
assert.deepEqual(r.map(x => x.pts), [79, 100, 80, 58]);
// A typo tercepat, B tepat lebih lambat: B menang
const ab = rank([{ acc: 0.95, t: 500, pts: 93 }, { acc: 1, t: 2000, pts: 85 }]);
assert.ok(ab[1].pts === 100 && ab[0].pts < ab[1].pts);
assert.equal(rank([{ acc: 1, t: 0, pts: 100 }, { acc: 1, t: 50, pts: 100 }])[1].pts, 99);
assert.equal(rank([{ acc: 0.95, t: 0, pts: 95 }])[0].pts, 95); // tidak ada yang 100% tepat: tidak ada 100
console.log('score ok');

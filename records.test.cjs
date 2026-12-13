const test = require('node:test');
const assert = require('node:assert/strict');
const {valid,merge} = require('./dist/model.js');

const record = {done:false,booked:false,note:'',appt:'',at:1};
const state = nt => ({schema:1,due:'2030-01-15',dueAt:0,records:{nt}});

test('independent appointment and note edits survive merging in either order', () => {
  const a = state({...record, appt:'2029-07-02',booked:true,at:4,
    times:{done:1,booked:4,appt:4,note:1}});
  const b = state({...record,note:'准备清单',at:5,
    times:{done:1,booked:1,appt:1,note:5}});
  const result = merge(a,b);
  assert.deepEqual(result,merge(b,a));
  assert.equal(result.records.nt.note,'准备清单');
  assert.equal(result.records.nt.appt,'2029-07-02');
  assert.ok(valid(result));
});

test('legacy records participate in field merges and keep newer completion status', () => {
  const a = state({...record, done:true,at:6});
  const b = state({...record,note:'问题',at:8,times:{done:1,booked:1,appt:1,note:8}});
  assert.ok(valid(a));
  const result = merge(a,b);
  assert.equal(result.records.nt.done,true);
  assert.equal(result.records.nt.note,'问题');
  assert.deepEqual(merge(result,b),result);
});

test('invalid dates and malformed records cannot replace saved visits', () => {
  assert.ok(!valid(state({...record,appt:'2029-02-29'})));
  assert.ok(!valid(state(null)));
  assert.ok(!valid(state({...record,booked:'no'})));
  assert.ok(!valid({...state(record),due:'2030-09-31'}));
});

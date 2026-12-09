import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { doors, windows } from '../schedule.js';

const FIELDS = ['id', 'floor', 'widthM', 'heightM', 'type'];

function recordsHaveFields(records) {
  assert.ok(records.length > 0);
  for (const record of records) {
    for (const key of FIELDS) {
      assert.ok(Object.hasOwn(record, key), `${record.id ?? '(no id)'} missing ${key}`);
      assert.notEqual(record[key], undefined);
      assert.notEqual(record[key], null);
    }
  }
}

describe('schedule', () => {
  test('doors are non-empty and every record has id, floor, widthM, heightM, type', () => {
    recordsHaveFields(doors);
  });

  test('windows are non-empty and every record has id, floor, widthM, heightM, type', () => {
    recordsHaveFields(windows);
  });
});

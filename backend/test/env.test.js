import test from 'node:test';
import assert from 'node:assert/strict';

test('uses the test database', () => {
    assert.ok(process.env.DATABASE_URL);
    assert.match(process.env.DATABASE_URL, /taskflow_test/);
});
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { task, patch, credentials } from '../src/validation.js';

test('task defaults', () => assert.equal(task.parse({ title: 'Demo' }).status, 'todo'));

test('invalid status rejected', () => assert.equal(task.safeParse({ title: 'Demo', status: 'bad' }).success, false));

test('empty patch rejected', () => assert.equal(patch.safeParse({ }).success, false));

test('short password rejected', () => assert.equal(credentials.safeParse({ email: 'a@b.com', password: 'x' }).success, false));

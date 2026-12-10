import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { recoverSettings } from '../dist/runtime/settings-backup.js'

const file = () => join(mkdtempSync(join(tmpdir(), 'rme-backup-')), 'sub', 'settings-backup.json')

test('settings the app hands over are kept as they are and backed up', () => {
	const f = file()
	const s = { host: '127.0.0.1', meterStyle: 'peak-vu' }
	assert.deepEqual(recoverSettings(s, f), { settings: s, restored: false })
	assert.deepEqual(JSON.parse(readFileSync(f, 'utf8')), s)
})

test('empty settings from the app (it could not read its store) come back from the backup', () => {
	const f = file()
	recoverSettings({ meterStyle: 'ring', language: 'ko' }, f)
	for (const empty of [{}, undefined, null])
		assert.deepEqual(recoverSettings(empty, f), { settings: { meterStyle: 'ring', language: 'ko' }, restored: true })
	assert.deepEqual(JSON.parse(readFileSync(f, 'utf8')), { meterStyle: 'ring', language: 'ko' }, 'empty settings never overwrite the backup')
})

test('no backup yet, or an unreadable one: the empty settings stay', () => {
	assert.deepEqual(recoverSettings({}, file()), { settings: {}, restored: false })
	const f = file()
	recoverSettings({ a: 1 }, f)
	writeFileSync(f, '{broken')
	assert.deepEqual(recoverSettings({}, f), { settings: {}, restored: false })
	assert.deepEqual(recoverSettings(undefined, f), { settings: {}, restored: false })
})

test('settings the app hands over only in part (its store unreadable) are merged into the backup', () => {
	const f = file()
	recoverSettings({ meterStyle: 'peak-vu', language: 'ko', host: '127.0.0.1' }, f)
	assert.deepEqual(recoverSettings({ language: 'ja' }, f), { settings: { meterStyle: 'peak-vu', language: 'ja', host: '127.0.0.1' }, restored: true })
	assert.deepEqual(JSON.parse(readFileSync(f, 'utf8')), { meterStyle: 'peak-vu', language: 'ja', host: '127.0.0.1' })
	assert.deepEqual(recoverSettings({ meterStyle: 'ring', language: 'ja', host: '127.0.0.1' }, f).restored, false, 'complete settings need no write-back')
})

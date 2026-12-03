import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { test } from 'node:test'
import { SHARED_DESIGNS } from '../dist/render/meters/index.js'
import { renderButtonFader, renderVuStrip, setMeterStyle } from '../dist/render/meter.js'
import { renderValueKey } from '../dist/render/keys.js'
import { dbToBar } from '../dist/protocol/fader-curve.js'

mkdirSync(new URL('./out/meters/', import.meta.url), { recursive: true })
const save = (name, svg) => (writeFileSync(new URL(`./out/meters/${name}.svg`, import.meta.url), svg), svg)
const input = (o = {}) => ({
	name: 'NoneLive', leftDb: -12, rightDb: -14, fader: { db: 0 }, faderText: '0.0 dB', levelText: '-12.0 dB',
	muted: false, peek: false, overlay: 'none', ...o,
})
const keyInput = (o = {}, m = {}) => ({ title: 'NoneLive', value: '-6.0 dB', meter: { leftDb: -12, rightDb: -14, fader: { db: -6 }, muted: false, ...m }, overlay: 'none', ...o })
const ROLES = ['top', 'bottom', 'left', 'right']
const clean = (svg, label) => {
	assert.ok(!svg.includes('NaN'), `${label}: NaN`)
	assert.ok(!svg.includes('undefined'), `${label}: undefined`)
	assert.ok(svg.startsWith('<svg') && svg.endsWith('</svg>'), `${label}: not one svg`)
}

for (const [id, d] of Object.entries(SHARED_DESIGNS)) {
	test(`${id}: every surface draws the name, the values and no stray NaN or cut text`, () => {
		const strip = save(`${id}-strip`, d.strip(input()))
		clean(strip, 'strip')
		assert.ok(strip.includes('NoneLive') && strip.includes('0.0'), 'strip name and fader')
		assert.ok(!strip.includes('…'), 'strip text cut')
		const key = save(`${id}-key`, d.key(keyInput()))
		clean(key, 'key')
		assert.ok(key.includes('NoneLive') && key.includes('-6.0'), 'key name and value')
		assert.ok(!key.includes('…'), 'key text cut')
		const pair = ROLES.map((r) => save(`${id}-${r}`, d.pair(input(), r)))
		pair.forEach((svg, i) => clean(svg, ROLES[i]))
		assert.ok(pair[0].includes('NoneLive') && pair[2].includes('NoneLive'), 'name on the first key of each pair')
		assert.ok(pair.join('').includes('-12.0'), 'level text somewhere on the pair')
	})

	test(`${id}: muted shows MUTED, a peek shows the fader value instead`, () => {
		const strip = save(`${id}-strip-muted`, d.strip(input({ muted: true })))
		assert.ok(strip.includes('MUTED'), 'strip MUTED')
		assert.ok(d.strip(input({ muted: true, peek: true, faderText: '-3.5 dB' })).includes('-3.5'), 'strip peek')
		assert.ok(d.key(keyInput({}, { muted: true })).includes('MUTED'), 'key MUTED')
		for (const role of ['bottom', 'right']) {
			assert.ok(d.pair(input({ muted: true }), role).includes('MUTED'), `${role} MUTED`)
			assert.ok(d.pair(input({ muted: true, peek: true, faderText: '-3.5 dB' }), role).includes('-3.5'), `${role} peek`)
		}
	})

	test(`${id}: silence, NaN, a gain fader, a badge, an empty name and a long name all draw cleanly`, () => {
		for (const [label, o] of [
			['silence', { leftDb: -Infinity, rightDb: -Infinity, levelText: '' }],
			['nan', { leftDb: NaN, rightDb: NaN }],
			['loud', { leftDb: 6, rightDb: 3, fader: { db: 6 } }],
			['gain', { fader: { linear: 0.5 }, faderText: 'Gain +12.0 dB', badge: { text: '48V', fill: 'rgb(40,140,255)' } }],
			['empty', { name: '', faderText: '', levelText: '', fader: undefined, overlay: 'setup' }],
			['long', { name: 'Streaming Mix Bus Left' }],
			['hangul', { name: '보컬 마이크' }],
		]) {
			clean(save(`${id}-strip-${label}`, d.strip(input(o))), `strip ${label}`)
			for (const r of ROLES) clean(d.pair(input(o), r), `${r} ${label}`)
			clean(d.key(keyInput({ title: o.name ?? 'NoneLive' }, { leftDb: o.leftDb ?? -12, rightDb: o.rightDb ?? -14, fader: o.fader })), `key ${label}`)
		}
		assert.ok(d.strip(input({ badge: { text: '48V', fill: 'rgb(40,140,255)' } })).includes('48V'), 'badge shown')
	})
}

test('the meter style setting routes every surface to the chosen shared design, and back', () => {
	const v = { name: 'Mic', fader: dbToBar(0), left: dbToBar(-12), right: dbToBar(-14), faderDb: '0.0 dB', levelDb: '-12.0 dB', muted: false, peek: false, overlay: 'none' }
	const plain = renderVuStrip(v)
	setMeterStyle('vu')
	assert.ok(renderVuStrip(v).includes('#f2b54a'))
	assert.ok(renderButtonFader(v, 'bottom').includes('#f2b54a'))
	assert.ok(renderValueKey({ title: 'Mic', value: '0.0 dB', meter: { fader: dbToBar(0), left: dbToBar(-12), right: dbToBar(-14), muted: false }, overlay: 'none' }).includes('#f2b54a'))
	setMeterStyle('topping')
	assert.ok(renderVuStrip(v).includes('#1F1F1F'))
	setMeterStyle('abc')
	assert.equal(renderVuStrip(v), plain)
	setMeterStyle('plugin')
})

test('a value key without a meter keeps its own look under a shared design', () => {
	const k = { title: 'Reverb', value: '50 %', bar: 0.5, overlay: 'none' }
	setMeterStyle('plugin')
	const plain = renderValueKey(k)
	setMeterStyle('vu')
	assert.equal(renderValueKey(k), plain)
	setMeterStyle('plugin')
})

test('dials and buttons can use different designs; buttons follow the dials when set to same', async () => {
	const { setMeterStyles } = await import('../dist/render/meter.js')
	const v = { name: 'Mic', fader: dbToBar(0), left: dbToBar(-12), right: dbToBar(-14), faderDb: '0.0 dB', levelDb: '-12.0 dB', muted: false, peek: false, overlay: 'none' }
	const keyView = { title: 'Mic', value: '0.0 dB', meter: { fader: dbToBar(0), left: dbToBar(-12), right: dbToBar(-14), muted: false }, overlay: 'none' }
	setMeterStyles('vu', 'topping')
	assert.ok(renderVuStrip(v).includes('#f2b54a') && !renderVuStrip(v).includes('#1F1F1F'))
	assert.ok(renderButtonFader(v, 'top').includes('#1F1F1F') && !renderButtonFader(v, 'top').includes('#f2b54a'))
	assert.ok(renderValueKey(keyView).includes('#1F1F1F'))
	setMeterStyles('classic', 'same')
	assert.ok(renderButtonFader(v, 'top').includes('rgb(31,41,48)'))
	setMeterStyles('big', undefined)
	assert.ok(renderValueKey(keyView).includes('font-weight="300"'))
	setMeterStyles('plugin', 'vu')
	setMeterStyle('plugin') // the one-value form sets both again
	assert.ok(!renderButtonFader(v, 'top').includes('#f2b54a'))
})

test('the VU needle eases toward a new level per key and asks for more frames until it settles', async () => {
	const { smoothNeedle, needleMoving, forgetNeedle, setNeedleClock } = await import('../dist/render/meters/vu.js')
	const d = SHARED_DESIGNS.vu
	let now = 0
	setNeedleClock(() => now)
	const loud = d.strip(input({ leftDb: -14, rightDb: -14 }))
	const quiet = d.strip(input({ leftDb: -Infinity, rightDb: -Infinity }))
	smoothNeedle('k1')
	assert.equal(d.strip(input({ leftDb: -14, rightDb: -14 })), loud, 'first frame jumps straight to the level')
	needleMoving()
	now = 40
	const falling = d.strip(input({ leftDb: -Infinity, rightDb: -Infinity }))
	assert.ok(falling !== quiet && falling !== loud, 'needle is between the two levels after 40 ms')
	assert.equal(needleMoving(), true, 'still moving, so another frame is wanted')
	assert.equal(needleMoving(), false, 'the flag clears once read')
	now = 3000
	assert.equal(d.strip(input({ leftDb: -Infinity, rightDb: -Infinity })), quiet, 'settled after a long pause')
	assert.equal(needleMoving(), false)
	smoothNeedle('k2')
	assert.equal(d.strip(input({ leftDb: -14, rightDb: -14 })), loud, 'another key keeps its own needle')
	smoothNeedle(undefined)
	forgetNeedle('k1')
	forgetNeedle('k2')
	setNeedleClock(Date.now)
})

test('the VU needle reads the peak minus the user offset against a 0 VU set in dBFS; the key shows TotalMix peak level', async () => {
	const { setVuCalibration } = await import('../dist/render/meters/vu.js')
	const d = SHARED_DESIGNS.vu
	const angle = (svg) => {
		const m = [...svg.matchAll(/<line x1="([\d.]+)" y1="([\d.]+)" x2="([\d.]+)" y2="([\d.]+)" stroke="#111"/g)][0]
		return Math.atan2(+m[3] - +m[1], +m[2] - +m[4])
	}
	const at = (db) => d.strip(input({ leftDb: db, rightDb: db }))
	setVuCalibration(undefined, undefined)
	const zeroVu = angle(at(-13)) // defaults: 5 dB offset, 0 VU = -18 dBFS
	assert.ok(d.pair(input({ leftDb: -13, rightDb: -13, levelText: '-13.0 dB' }), 'bottom').includes('-13.0 dB'), 'the text is TotalMix peak level, not the estimate')
	assert.ok(!at(-13).includes('dBFS'), 'the face carries no calibration text')
	assert.deepEqual([...at(-13).matchAll(/>(\d+)</g)].map((m) => m[1]), ['20', '10', '7', '5', '3', '0', '3'], 'classic VU numbers')
	setVuCalibration(-20, 3)
	assert.ok(Math.abs(angle(at(-17)) - zeroVu) < 1e-6, '-17 peak - 3 = -20 = 0 VU at -20 reference')
	setVuCalibration('abc', '')
	assert.ok(Math.abs(angle(at(-13)) - zeroVu) < 1e-6, 'a bad reference falls back to -18 and an empty offset to 5')
	setVuCalibration(-18, 99)
	assert.ok(Math.abs(angle(at(-3)) - zeroVu) < 1e-6, 'offset clamped to 15')
	setVuCalibration(-18, -4)
	assert.ok(Math.abs(angle(at(-18)) - zeroVu) < 1e-6, 'a negative offset is held at 0')
	setVuCalibration(undefined, undefined)
})

test('the old +4 and +10 dBu VU choices draw the single VU design', () => {
	const v = { name: 'Mic', fader: dbToBar(0), left: dbToBar(-12), right: dbToBar(-14), faderDb: '0.0 dB', levelDb: '-12.0 dB', muted: false, peek: false, overlay: 'none' }
	setMeterStyle('vu')
	const vu = renderVuStrip(v)
	for (const old of ['vu4', 'vu10']) {
		setMeterStyle(old)
		assert.equal(renderVuStrip(v), vu, old)
	}
	setMeterStyle('plugin')
})

test('the VU needle reads an average over about 300 ms, so a short burst stays low and it falls just as slowly', async () => {
	const { smoothNeedle, forgetNeedle, setNeedleClock } = await import('../dist/render/meters/vu.js')
	const d = SHARED_DESIGNS.vu
	const angle = (svg) => {
		const m = [...svg.matchAll(/<line x1="([\d.]+)" y1="([\d.]+)" x2="([\d.]+)" y2="([\d.]+)" stroke="#111"/g)][0]
		return Math.atan2(+m[3] - +m[1], +m[2] - +m[4])
	}
	const steady = (db) => angle(d.strip(input({ leftDb: db, rightDb: db })))
	const [at20, at22] = [steady(-20), steady(-22)] // before naming a key, so these do not feed the average
	let now = 0
	setNeedleClock(() => now)
	smoothNeedle('avg')
	d.strip(input({ leftDb: -Infinity, rightDb: -Infinity }))
	now = 40
	assert.ok(angle(d.strip(input({ leftDb: -6, rightDb: -6 }))) < at20, '40 ms of -6 dBFS still reads below -20 dBFS')
	now = 2000
	d.strip(input({ leftDb: -20, rightDb: -20 }))
	now = 2040
	assert.ok(angle(d.strip(input({ leftDb: -Infinity, rightDb: -Infinity }))) > at22, '40 ms after the sound stops it is still near -20 dBFS')
	smoothNeedle(undefined)
	forgetNeedle('avg')
	setNeedleClock(Date.now)
})

test('the ring design draws on dials only: name, fader value with dB, live level, scale numbers; buttons keep the plugin look', async () => {
	const { DIAL_ONLY } = await import('../dist/render/meters/index.js')
	const { setMeterStyles } = await import('../dist/render/meter.js')
	const strip = (o) => save(`ring-strip-${o.label ?? 'x'}`, DIAL_ONLY.ring.strip(input(o)))
	const s = strip({ label: 'normal', faderText: '-6.0 dB', levelText: '-12.0 dB' })
	clean(s, 'ring')
	assert.ok(s.includes('>NoneLive<') && s.includes('-6.0<tspan') && s.includes('>dB</tspan>'), 'name, fader value + dB')
	assert.ok(!s.includes('>-12.0 dB<'), 'no live level text on the scaled ring (the arc shows it)')
	for (const num of ['60', '50', '40', '30', '20', '10', '0']) assert.ok(s.includes(`>${num}<`), `scale number ${num}`)
	assert.ok(s.includes('#34c759'), 'live level arc is drawn')
	const m = strip({ label: 'muted', muted: true })
	assert.ok(m.includes('MUTED') && !m.includes('#4a9eff') && !m.includes('#34c759'), 'muted: MUTED and grey arcs')
	assert.ok(strip({ muted: true, peek: true, faderText: '-3.5 dB' }).includes('-3.5'), 'peek shows the fader value')
	for (const [label, o] of [['silence', { leftDb: -Infinity, rightDb: -Infinity, levelText: '' }], ['nan', { leftDb: NaN, rightDb: NaN }], ['gain', { fader: { linear: 0.5 }, faderText: 'Gain +12.0 dB', badge: { text: '48V', fill: 'rgb(40,140,255)' } }], ['empty', { name: '', faderText: '', levelText: '', fader: undefined, overlay: 'setup' }], ['long', { name: 'Streaming Mix Bus Left' }], ['hangul', { name: '보컬 마이크' }]])
		clean(strip({ label, ...o }), `ring ${label}`)
	assert.ok(!strip({ leftDb: -Infinity, rightDb: -Infinity }).includes('#34c759'), 'silence lights no level')

	const v = { name: 'Mic', fader: dbToBar(0), left: dbToBar(-12), right: dbToBar(-14), faderDb: '0.0 dB', levelDb: '-12.0 dB', muted: false, peek: false, overlay: 'none' }
	setMeterStyles('plugin', 'plugin')
	const plainPair = renderButtonFader(v, 'top')
	for (const [dial, key] of [['ring', 'same'], ['ring', 'ring'], ['ring-clean', 'same'], ['ring-clean', 'ring-clean']]) {
		setMeterStyles(dial, key)
		assert.ok(renderVuStrip(v).includes('#4a9eff'), `dial draws the ring (${dial}/${key})`)
		assert.equal(renderButtonFader(v, 'top'), plainPair, `buttons stay on the plugin look (${dial}/${key})`)
	}
	setMeterStyle('plugin')
})

test('the clean ring has no scale, a bigger circle, the fader value and no live level text', async () => {
	const { DIAL_ONLY } = await import('../dist/render/meters/index.js')
	const s = save('ring-clean-strip', DIAL_ONLY['ring-clean'].strip(input({ faderText: '-6.0 dB', levelText: '-12.0 dB' })))
	clean(s, 'ring-clean')
	assert.ok(s.includes('>NoneLive<') && s.includes('-6.0<tspan') && s.includes('#34c759'), 'name, fader value, level arc')
	assert.ok(!s.includes('>-12.0 dB<'), 'no live level text (the arc shows it)')
	assert.ok(!s.includes('<line') && !s.includes('>30<'), 'no scale ticks or numbers')
	for (const o of [{ muted: true }, { leftDb: NaN, rightDb: NaN }, { name: '', faderText: '', levelText: '', fader: undefined, overlay: 'setup' }, { name: 'Streaming Mix Bus Left' }])
		clean(DIAL_ONLY['ring-clean'].strip(input(o)), 'ring-clean variant')
})

test('peak-vu: the VU face with its needle on the peak level itself, on a dBFS scale', async () => {
	const { setVuCalibration } = await import('../dist/render/meters/vu.js')
	const d = SHARED_DESIGNS['peak-vu']
	const angle = (svg) => {
		const m = [...svg.matchAll(/<line x1="([\d.]+)" y1="([\d.]+)" x2="([\d.]+)" y2="([\d.]+)" stroke="#111"/g)][0]
		return Math.atan2(+m[3] - +m[1], +m[2] - +m[4])
	}
	const at = (o) => angle(save('peak-vu-strip-x', d.strip(input(o))))
	const lv = (db) => at({ leftDb: db, rightDb: db - 3 })
	assert.ok(lv(-40) < lv(-20) && lv(-20) < lv(-6) && lv(-6) < lv(0), 'needle rises with the level')
	assert.equal(at({ fader: { db: -30 } }), at({ fader: { db: 6 } }), 'the fader does not move it')
	setVuCalibration(-14, 12)
	assert.equal(lv(-12), (setVuCalibration(), lv(-12)), 'VU calibration does not apply')
	assert.equal(at({ muted: true }), lv(-Infinity), 'muted: needle at rest')
	const s = d.strip(input())
	for (const num of ['60', '40', '20', '10', '6', '0']) assert.ok(s.includes(`>${num}<`), `dBFS mark ${num}`)
	assert.ok(!s.includes('>7<') && !s.includes('>5<') && !s.includes('>VU<') && !s.includes('dBFS'), 'no VU marks, no VU or dBFS label')
	assert.ok(!d.pair(input(), 'left').includes('>20<'), 'no number cut by the gap between the keys')
	for (const svg of [s, d.key(keyInput()), d.pair(input(), 'top'), d.pair(input(), 'left')]) assert.ok(svg.includes('>Level Meter<') && !svg.includes('…'), 'Level Meter on every face, uncut')
	const lx = +/<text x="([\d.]+)"[^>]*>Level Meter</.exec(d.pair(input(), 'left'))[1]
	assert.ok(lx + 40 < 144, 'on the wide pair it stays on the first key, off the gap')
	assert.ok(!s.includes('class="mech"'), 'no movement drawing')
	const tall = d.pair(input(), 'top')
	assert.ok(tall.includes('>10<') && !tall.includes('>6<'), 'the tall face leaves out a number that would run into the one before')
})

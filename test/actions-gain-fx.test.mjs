import assert from 'node:assert/strict'
import test from 'node:test'
import { TotalMixConnection } from '../dist/connection.js'
import { FxParamAction, FxParamDialAction, GainAction, GainDialAction, GlobalFxAction } from '../dist/actions/gain-fx.js'

const settings = { host: '127.0.0.1', targetPort: 7001, feedbackPort: 9001, syncTimeoutMs: 50 }
const wait = (ms = 20) => new Promise((resolve) => setTimeout(resolve, ms))

function setup() {
	const sent = []
	const conn = new TotalMixConnection({
		setInterval: () => undefined,
		createTransport: () => ({ start() {}, close() {}, send: async (address, ...args) => void sent.push({ address, args }) }),
	})
	conn.start(settings)
	const msg = (address, ...args) => conn.controller.handleMessage({ address, args })
	return { conn, sent, msg }
}

/** Fake key or dial; images collects what was drawn. */
function fake(dial, s, multi = false) {
	const images = []
	const action = {
		id: 'a1',
		isDial: () => dial,
		isKey: () => !dial,
		isInMultiAction: () => multi,
		setImage: async (image) => void images.push(decodeURIComponent(image)),
		setFeedback: async ({ canvas }) => void images.push(decodeURIComponent(canvas)),
		setFeedbackLayout: async () => {},
		setState: async () => {},
	}
	const ev = (payload = {}) => ({ action, payload: { settings: s, ...payload } })
	return { images, appear: ev(), ev }
}

/** Appears, presses (and releases) a key, returns what it drew and sent. */
async function pressKey(Action, conn, s) {
	const action = new Action(conn)
	const key = fake(false, s)
	await action.onWillAppear(key.appear)
	await wait()
	await action.onKeyDown(key.ev())
	action.onKeyUp?.(key.ev())
	await wait()
	await action.onWillDisappear(key.appear)
	return key.images.at(-1)
}

test('gain key steps the gain by the configured dB', async () => {
	const { conn, sent, msg } = setup()
	msg('/input/2/gain', 10)
	await pressKey(GainAction, conn, { channel: '2', step: '-2' })
	assert.deepEqual(sent.at(-1), { address: '/input/2/gain', args: [8] })
	conn.stop()
})

test('gain key inside a multi-action steps once and does not repeat', async () => {
	const { conn, sent, msg } = setup()
	msg('/input/2/gain', 10)
	const action = new GainAction(conn)
	const key = fake(false, { channel: '2', step: '-2' }, true)
	await action.onWillAppear(key.appear)
	await action.onKeyDown(key.ev())
	await wait(600)
	assert.equal(sent.filter((m) => m.address === '/input/2/gain').length, 1)
	await action.onWillDisappear(key.appear)
	conn.stop()
})

test('gain dial rotate adds ticks times the step', async () => {
	const { conn, sent, msg } = setup()
	msg('/input/0/gain', 20)
	const dial = new GainDialAction(conn)
	const d = fake(true, { channel: '0', step: '0.5' })
	await dial.onWillAppear(d.appear)
	dial.onDialRotate(d.ev({ ticks: 4 }))
	await wait()
	assert.deepEqual(sent.at(-1), { address: '/input/0/gain', args: [22] })
	await dial.onWillDisappear(d.appear)
	conn.stop()
})

test('gain dial moves both sides of a stereo pair', async () => {
	const { conn, sent, msg } = setup()
	msg('/input/2/stereo', 1)
	msg('/input/2/gain', 4)
	msg('/input/3/gain', 4)
	const dial = new GainDialAction(conn)
	for (const channel of ['2', '3']) {
		const d = fake(true, { channel })
		await dial.onWillAppear(d.appear)
		sent.length = 0
		dial.onDialRotate(d.ev({ ticks: 1 }))
		await wait()
		assert.deepEqual(sent.filter((m) => m.address.endsWith('/gain')).map((m) => m.address).sort(), ['/input/2/gain', '/input/3/gain'], `channel ${channel}`)
		await dial.onWillDisappear(d.appear)
	}
	conn.stop()
})

test('gain dial press mutes the input by default and shows MUTED', async () => {
	const { conn, sent, msg } = setup()
	msg('/input/1/mute', 0)
	const dial = new GainDialAction(conn)
	const d = fake(true, { channel: '1' })
	await dial.onWillAppear(d.appear)
	await dial.onDialDown(d.ev())
	assert.deepEqual(sent.at(-1), { address: '/input/1/mute', args: [1] })
	msg('/input/1/mute', 1)
	await wait(60)
	assert.match(d.images.at(-1), />MUTED</)
	await dial.onWillDisappear(d.appear)
	conn.stop()
})

test('gain dial press can switch 48V or do nothing', async () => {
	const { conn, sent, msg } = setup()
	msg('/input/1/48v', 0)
	const dial = new GainDialAction(conn)
	const d = fake(true, { channel: '1', press: 'phantom' })
	await dial.onWillAppear(d.appear)
	await dial.onDialDown(d.ev())
	assert.deepEqual(sent.at(-1), { address: '/input/1/48v', args: [1] })
	await dial.onWillDisappear(d.appear)
	const none = fake(true, { channel: '1', press: 'none' })
	await dial.onWillAppear(none.appear)
	const before = sent.length
	await dial.onDialDown(none.ev())
	assert.equal(sent.length, before)
	await dial.onWillDisappear(none.appear)
	conn.stop()
})

test('gain dial draws the VU strip: level left, gain right, and a 48V badge while on', async () => {
	const { conn, msg } = setup()
	msg('/input/1/gain', 20)
	msg('/level/in/1', -12)
	msg('/input/1/48v', 1)
	const dial = new GainDialAction(conn)
	const d = fake(true, { channel: '1', press: 'phantom' })
	await dial.onWillAppear(d.appear)
	await wait(60)
	const svg = d.images.at(-1)
	assert.match(svg, />Gain 20\.0 dB</)
	assert.match(svg, />-12\.0 dB</)
	assert.match(svg, /fill="rgb\(40,140,255\)">48V</)
	assert.match(svg, /linearGradient/)
	await dial.onWillDisappear(d.appear)
	conn.stop()
})

test('gain dial press toggles autoset', async () => {
	const { conn, sent, msg } = setup()
	msg('/input/1/autoset', 0)
	const dial = new GainDialAction(conn)
	const d = fake(true, { channel: '1', press: 'autoset' })
	await dial.onWillAppear(d.appear)
	await dial.onDialDown(d.ev())
	assert.deepEqual(sent.at(-1), { address: '/input/1/autoset', args: [1] })
	await dial.onWillDisappear(d.appear)
	conn.stop()
})

test('gain dial press without AutoSet sends nothing', async () => {
	const { conn, sent, msg } = setup()
	msg('/input/1/autoset', 0)
	conn.controller.state.getDiscoveredCapabilities = () => ({ inputGainChannels: [1], autosetChannels: [] })
	Object.defineProperty(conn.controller.state, 'hasGlobalDiscoveryData', { get: () => true })
	const dial = new GainDialAction(conn)
	const d = fake(true, { channel: '1', press: 'autoset' })
	await dial.onWillAppear(d.appear)
	await wait()
	assert.doesNotMatch(d.images.at(-1), /AUTOSET/)
	const before = sent.length
	await dial.onDialDown(d.ev())
	assert.equal(sent.length, before)
	await dial.onWillDisappear(d.appear)
	conn.stop()
})

test('gain on input without gain capability renders N/A', async () => {
	const { conn, sent, msg } = setup()
	msg('/input/0/gain', 10)
	conn.controller.state.getDiscoveredCapabilities = () => ({ inputGainChannels: [], autosetChannels: [] })
	Object.defineProperty(conn.controller.state, 'hasGlobalDiscoveryData', { get: () => true })
	const before = sent.length
	const image = await pressKey(GainAction, conn, { channel: 0 })
	assert.match(image, /N\/A/)
	assert.equal(sent.length, before)
	conn.stop()
})

test('global-fx press switches the effect', async () => {
	const { conn, sent, msg } = setup()
	msg('/echo/enable', 0)
	await pressKey(GlobalFxAction, conn, { effect: 'echoEnable', operation: 'toggle' })
	assert.deepEqual(sent.at(-1), { address: '/echo/enable', args: [1] })
	conn.stop()
})

test('fx-param set sends the value', async () => {
	const { conn, sent } = setup()
	await pressKey(FxParamAction, conn, { parameter: 'reverbTime', mode: 'set', value: '1.5' })
	assert.deepEqual(sent.at(-1), { address: '/reverb/time', args: [1.5] })
	conn.stop()
})

test('fx-param step adds to the current value', async () => {
	const { conn, sent, msg } = setup()
	msg('/reverb/volume', -6)
	await pressKey(FxParamAction, conn, { parameter: 'reverbVolume', mode: 'step', value: '2' })
	assert.deepEqual(sent.at(-1), { address: '/reverb/volume', args: [-4] })
	conn.stop()
})

test('fx-param step stops at the range TotalMix has for that parameter', async () => {
	const { conn, sent, msg } = setup()
	for (const [parameter, address, from, step, expected] of [
		['reverbVolume', '/reverb/volume', 5, '3', 6],
		['reverbVolume', '/reverb/volume', -64, '-3', -65],
		['echoVolume', '/echo/volume', 5, '3', 6],
		['echoFeedback', '/echo/feedback', 99, '3', 100],
		['reverbWidth', '/reverb/width', 0.6, '1', 1],
	]) {
		msg(address, from)
		await pressKey(FxParamAction, conn, { parameter, mode: 'step', value: step })
		assert.deepEqual(sent.at(-1), { address, args: [expected] })
	}
	conn.stop()
})

test('fx-param-dial: the volume stops at +6 dB however far it is turned, and reads large', async () => {
	const { conn, sent, msg } = setup()
	msg('/reverb/volume', -3)
	const dial = new FxParamDialAction(conn)
	const d = fake(true, { parameter: 'reverbVolume', step: '1', reset: '50' })
	await dial.onWillAppear(d.appear)
	await wait()
	const size = Number(/font-size="([\d.]+)"[^>]*>-3\.0 dB</.exec(d.images.at(-1))?.[1])
	assert.ok(size >= 36, `value font size ${size}`)
	for (let i = 0; i < 20; i++) {
		dial.onDialRotate(d.ev({ ticks: 1 }))
		await wait(2)
	}
	await wait(60)
	assert.deepEqual(sent.at(-1), { address: '/reverb/volume', args: [6] })
	assert.match(d.images.at(-1), />6\.0 dB</)
	await dial.onDialDown(d.ev())
	assert.deepEqual(sent.at(-1), { address: '/reverb/volume', args: [6] }, 'a reset value is limited too')
	await dial.onWillDisappear(d.appear)
	conn.stop()
})

test('fx-param values carry no float noise', async () => {
	const { conn, sent, msg } = setup()
	msg('/reverb/width', 0.6000000238418579)
	assert.match(await pressKey(FxParamAction, conn, { parameter: 'reverbWidth', mode: 'step', value: '0.1' }), />0\.7</)
	assert.deepEqual(sent.at(-1), { address: '/reverb/width', args: [0.7] })
	conn.stop()
})

test('fx-param step keys show which way they go', async () => {
	const { conn, msg } = setup()
	msg('/reverb/volume', -20)
	const draw = (mode, value) => pressKey(FxParamAction, conn, { parameter: 'reverbVolume', mode, value, value2: '3' })
	const fill = (svg, text) => new RegExp(`fill="(rgb[^"]+)"/><text[^>]*>${text}<`).exec(svg)?.[1]
	const up = fill(await draw('step', '1'), '\\+1')
	const down = fill(await draw('step', '-1'), '−1')
	assert.ok(up, 'the raise key shows +1 on a band')
	assert.ok(down, 'the lower key shows −1 on a band')
	assert.notEqual(up, down)
	assert.ok(fill(await draw('step', '0.5'), '\\+0\\.5'))
	for (const mode of ['set', 'alternate']) assert.doesNotMatch(await draw(mode, '1'), />\+1</)
	conn.stop()
})

test('fx-param step with an unknown current value sends nothing', async () => {
	const { conn, sent } = setup()
	await pressKey(FxParamAction, conn, { parameter: 'reverbVolume', mode: 'step', value: '2' })
	assert.equal(sent.filter((m) => m.address === '/reverb/volume').length, 0)
	conn.stop()
})

test('fx-param-dial rotate steps and press resets', async () => {
	const { conn, sent, msg } = setup()
	msg('/echo/feedback', 10)
	const dial = new FxParamDialAction(conn)
	const d = fake(true, { parameter: 'echoFeedback', step: '3', reset: '0' })
	await dial.onWillAppear(d.appear)
	await wait()
	assert.match(d.images.at(-1), /Echo feedback/)
	dial.onDialRotate(d.ev({ ticks: -2 }))
	await wait()
	assert.deepEqual(sent.at(-1), { address: '/echo/feedback', args: [4] })
	await dial.onDialDown(d.ev())
	assert.deepEqual(sent.at(-1), { address: '/echo/feedback', args: [0] })
	await dial.onWillDisappear(d.appear)
	conn.stop()
})

for (const [name, Action, s, hint] of [
	['gain', GainAction, {}, /CHANNEL/],
	['global-fx', GlobalFxAction, {}, /SETUP/],
	['fx-param', FxParamAction, { parameter: 'reverbVolume' }, /SETUP/],
]) {
	test(`${name} with invalid settings renders setup and sends nothing`, async () => {
		const { conn, sent } = setup()
		const before = sent.length
		assert.match(await pressKey(Action, conn, s), hint)
		assert.equal(sent.length, before)
		conn.stop()
	})
}

test('fx-param alternate switches between the two values', async () => {
	const { conn, sent, msg } = setup()
	msg('/reverb/time', 1.5)
	await pressKey(FxParamAction, conn, { parameter: 'reverbTime', mode: 'alternate', value: '1.5', value2: '3' })
	assert.deepEqual(sent.at(-1), { address: '/reverb/time', args: [3] })
	msg('/reverb/time', 3)
	await pressKey(FxParamAction, conn, { parameter: 'reverbTime', mode: 'alternate', value: '1.5', value2: '3' })
	assert.deepEqual(sent.at(-1), { address: '/reverb/time', args: [1.5] })
	conn.stop()
})

test('fx-param alternate still switches when a value is outside the range', async () => {
	const { conn, sent, msg } = setup()
	const s = { parameter: 'reverbVolume', mode: 'alternate', value: '-20', value2: '10' }
	msg('/reverb/volume', -20)
	await pressKey(FxParamAction, conn, s)
	assert.deepEqual(sent.at(-1), { address: '/reverb/volume', args: [6] })
	await pressKey(FxParamAction, conn, s)
	assert.deepEqual(sent.at(-1), { address: '/reverb/volume', args: [-20] })
	conn.stop()
})

test('alternate with equal values sends that value every time', async () => {
	const { conn, sent, msg } = setup()
	msg('/reverb/time', 2)
	await pressKey(FxParamAction, conn, { parameter: 'reverbTime', mode: 'alternate', value: '2', value2: '2' })
	assert.deepEqual(sent.at(-1), { address: '/reverb/time', args: [2] })
	conn.stop()
})

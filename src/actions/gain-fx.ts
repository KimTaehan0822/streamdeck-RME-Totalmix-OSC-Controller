import { action, type DialDownEvent, type DialRotateEvent, type KeyDownEvent, type WillDisappearEvent } from '@elgato/streamdeck'
import type { JsonObject } from '@elgato/utils'
import type { TotalMixConnection } from '../connection.js'
import { channelName, channelParameter, gainNormalized, gainText, globalParameter, hasCapability, levelBar, levelDb, muted } from '../readers.js'
import { formatDb } from '../protocol/fader-curve.js'
import { renderVuStrip } from '../render/meter.js'
import { FADER_PEEK_MS, faderAdjustedRecently, markFaderAdjusted } from '../state/fader-peek.js'
import { renderValueKey, renderValueStrip } from '../render/keys.js'
import { TotalMixAction, type RenderContext } from '../runtime/base-action.js'
import { BLUE, ToggleAction, type Spec } from './channel-toggles.js'
import { BUS_NAME, alternateNext, int, num, pick } from './common.js'

const ID = 'com.haeunga0822.rme-totalmix.'
const MODES = { set: 1, step: 1, alternate: 1 }
const SETUP_KEY = renderValueKey({ title: '', value: '', overlay: 'setup' })
const CONFIG_KEY = renderValueKey({ title: '', value: '', overlay: 'config' })
const CONFIG_STRIP = renderValueStrip({ title: '', value: '', overlay: 'config' })

const FX_PARAMS = {
	reverbType: 'Reverb type',
	reverbPredelay: 'Reverb pre-delay',
	reverbLowcut: 'Reverb low cut',
	reverbHighcut: 'Reverb high cut',
	reverbRoomscale: 'Reverb room scale',
	reverbAttack: 'Reverb attack',
	reverbHold: 'Reverb hold',
	reverbRelease: 'Reverb release',
	reverbTime: 'Reverb time',
	reverbHighdamp: 'Reverb high damp',
	reverbSmooth: 'Reverb smoothness',
	reverbWidth: 'Reverb width',
	reverbVolume: 'Reverb volume',
	echoType: 'Echo type',
	echoDelaytime: 'Echo delay time',
	echoFeedback: 'Echo feedback',
	echoHighcut: 'Echo high cut',
	echoWidth: 'Echo width',
	echoVolume: 'Echo volume',
}

/** What TotalMix accepts per parameter, in its own units (dB, Hz, ms, s, %); ranges from the oscmix protocol notes. */
const FX_RANGE: Record<keyof typeof FX_PARAMS, [min: number, max: number]> = {
	reverbType: [0, 14],
	reverbPredelay: [0, 999],
	reverbLowcut: [20, 500],
	reverbHighcut: [2000, 20000],
	reverbRoomscale: [0.5, 3],
	reverbAttack: [5, 400],
	reverbHold: [5, 400],
	reverbRelease: [5, 500],
	reverbTime: [0.1, 4.9],
	reverbHighdamp: [2000, 20000],
	reverbSmooth: [0, 100],
	reverbWidth: [0, 1],
	reverbVolume: [-65, 6],
	echoType: [0, 2],
	echoDelaytime: [0, 2],
	echoFeedback: [0, 100],
	echoHighcut: [0, 5],
	echoWidth: [0, 1],
	echoVolume: [-65, 6],
}

/** TotalMix sends 32-bit floats (0.6000000238418579); three decimals cover every parameter. */
const round3 = (v: number) => Math.round(v * 1000) / 1000

function clampFx(parameter: keyof typeof FX_PARAMS, v: number): number {
	const [min, max] = FX_RANGE[parameter]
	return round3(Math.min(max, Math.max(min, v)))
}

function fxText(c: TotalMixConnection, parameter: keyof typeof FX_PARAMS): string {
	const v = globalParameter<number>(c, parameter)
	if (typeof v !== 'number') return ''
	return parameter === 'reverbVolume' || parameter === 'echoVolume' ? formatDb(v) : String(round3(v))
}

/** Step settings are strings from the PI; empty or invalid falls back to the default. */
const stepOf = (v: unknown, fallback: number): number => {
	const n = num(v)
	return Number.isFinite(n) ? n : fallback
}

/** Inputs a gain step moves: Global OSC gives each side of a stereo pair its own gain (pairs are 1/2, 3/4, ...). */
function gainInputs(c: TotalMixConnection, input: number): number[] {
	const left = input - (input % 2)
	return channelParameter<boolean>(c, { bus: 'input', index: left }, 'stereo') === true ? [left, left + 1] : [input]
}

function adjustGain(c: TotalMixConnection, input: number, amount: number): void {
	for (const i of gainInputs(c, input)) if (hasCapability(c, 'gain', i)) void c.run((ctl) => ctl.adjustInputGain(i, amount))
}

const inputName = (c: TotalMixConnection, input: number) => channelName(c, { bus: 'input', index: input }) || `${BUS_NAME.input} ${input + 1}`

@action({ UUID: ID + 'gain' })
export class GainAction extends TotalMixAction<JsonObject> {
	protected render(s: JsonObject, ctx: RenderContext): string {
		const input = int(s.channel, 0)
		if (input === undefined) return SETUP_KEY
		const overlay = hasCapability(this.connection, 'gain', input) ? ctx.overlay : 'unsupported'
		return renderValueKey({ title: inputName(this.connection, input), value: gainText(this.connection, input), bar: gainNormalized(this.connection, input), overlay })
	}

	protected register(s: JsonObject): void {
		const input = int(s.channel, 0)
		if (input === undefined) return
		inputName(this.connection, input)
		gainText(this.connection, input)
		gainInputs(this.connection, input)
	}

	override onKeyDown(ev: KeyDownEvent<JsonObject>): void {
		const s = ev.payload.settings
		const input = int(s.channel, 0)
		if (input === undefined || !hasCapability(this.connection, 'gain', input)) return
		const step = stepOf(s.step, 1)
		this.hold(ev.action, () => adjustGain(this.connection, input, step))
	}
}

// What a Gain Dial press switches; AutoSet exists only on some interfaces, so Mute is the default.
const PRESS = { mute: 'MUTED', phantom: '48V', pad: 'PAD', instrument: 'INST', autoset: 'AUTOSET', none: '' }
type Press = keyof typeof PRESS
const pressOf = (s: JsonObject): Press => pick(s.press ?? 'mute', PRESS) ?? 'mute'
const inputMix = (input: number) => ({ row: 'input' as const, source: input, destination: 0 })

const GAIN_SETUP = renderVuStrip({ name: '', left: 0, right: 0, faderDb: '', levelDb: '', muted: false, peek: false, overlay: 'setup' })

/** Same strip as the VU Dial: input level bars, the gain position as the line, level dB left and gain right. */
@action({ UUID: ID + 'gain-dial' })
export class GainDialAction extends TotalMixAction<JsonObject> {
	/** One pending redraw per action id that brings MUTED back after a gain peek. */
	private readonly peekTimers = new Map<string, NodeJS.Timeout>()

	override onWillDisappear(ev: WillDisappearEvent<JsonObject>): void {
		clearTimeout(this.peekTimers.get(ev.action.id))
		this.peekTimers.delete(ev.action.id)
		super.onWillDisappear(ev)
	}

	protected render(s: JsonObject, ctx: RenderContext): string {
		const input = int(s.channel, 0)
		if (input === undefined) return GAIN_SETUP
		const c = this.connection
		const t = inputMix(input)
		const text = gainText(c, input)
		const press = pressOf(s)
		const isMuted = muted(c, t)
		// Mute shows as MUTED like the VU Dial; another press switch shows as a badge while on.
		const on =
			press !== 'mute' && press !== 'none' && hasCapability(c, press, input) &&
			channelParameter<boolean>(c, { bus: 'input', index: input }, press) === true
		const badge = on ? { text: PRESS[press], fill: 'rgb(40,140,255)' } : undefined
		return renderVuStrip({
			name: inputName(c, input),
			fader: gainNormalized(c, input),
			linearFader: true,
			left: levelBar(c, t, 'left'),
			right: levelBar(c, t, 'right'),
			faderDb: text && `Gain ${text} dB`,
			levelDb: levelDb(c, t),
			muted: isMuted,
			peek: isMuted && faderAdjustedRecently(`gain:${input}`),
			badge,
			overlay: hasCapability(c, 'gain', input) ? ctx.overlay : 'unsupported',
		})
	}

	protected register(s: JsonObject): void {
		const input = int(s.channel, 0)
		if (input === undefined) return
		inputName(this.connection, input)
		gainText(this.connection, input)
		gainInputs(this.connection, input)
		muted(this.connection, inputMix(input))
		levelDb(this.connection, inputMix(input))
	}

	override onDialRotate(ev: DialRotateEvent<JsonObject>): void {
		const input = int(ev.payload.settings.channel, 0)
		if (input === undefined || !ev.payload.ticks || !hasCapability(this.connection, 'gain', input)) return
		const amount = ev.payload.ticks * stepOf(ev.payload.settings.step, 1)
		adjustGain(this.connection, input, amount)
		// While muted, show the gain briefly, then redraw once more so MUTED returns.
		markFaderAdjusted(`gain:${input}`)
		const id = ev.action.id
		clearTimeout(this.peekTimers.get(id))
		const timer = setTimeout(() => this.refresh(id), FADER_PEEK_MS + 20)
		timer.unref()
		this.peekTimers.set(id, timer)
	}

	override async onDialDown(ev: DialDownEvent<JsonObject>): Promise<void> {
		const input = int(ev.payload.settings.channel, 0)
		const press = pressOf(ev.payload.settings)
		if (input === undefined || press === 'none') return
		const t = { bus: 'input' as const, index: input }
		if (press === 'mute') return this.connection.run((c) => c.setMute(t, 'toggle'))
		if (!hasCapability(this.connection, press, input)) return
		await this.connection.run((c) => c.setChannelOption(t, press, 'toggle'))
	}
}

const EFFECTS = { reverbEnable: 'REVERB', echoEnable: 'ECHO' }
@action({ UUID: ID + 'global-fx' })
export class GlobalFxAction extends ToggleAction {
	protected override readonly setupOverlay = 'config'
	protected spec(s: JsonObject): Spec | undefined {
		const effect = pick(s.effect, EFFECTS)
		if (!effect) return undefined
		return {
			title: () => EFFECTS[effect],
			label: 'FX',
			color: BLUE,
			read: () => globalParameter<boolean>(this.connection, effect) === true,
			press: (ctl, op) => ctl.setGlobalFxOption(effect, op),
			supported: () => hasCapability(this.connection, 'globalFx'),
		}
	}
}

@action({ UUID: ID + 'fx-param' })
export class FxParamAction extends TotalMixAction<JsonObject> {
	private valid(s: JsonObject) {
		const parameter = pick(s.parameter, FX_PARAMS)
		const mode = pick(s.mode, MODES)
		const value = num(s.value)
		const value2 = num(s.value2)
		if (mode === 'alternate' && !Number.isFinite(value2)) return undefined
		if (!parameter || !mode || !Number.isFinite(value)) return undefined
		// A step is an amount; the other modes hold target values, limited here so Alternate recognises them when TotalMix reports back.
		return mode === 'step' ? { parameter, mode, value, value2 } : { parameter, mode, value: clampFx(parameter, value), value2: clampFx(parameter, value2) }
	}

	private alternate(v: { parameter: string; value: number; value2: number }) {
		const current = globalParameter<number>(this.connection, v.parameter)
		const tolerance = Math.max(Math.abs(v.value2) * 0.01, 0.01)
		return alternateNext(typeof current === 'number' ? current : undefined, v.value, v.value2, tolerance)
	}

	/** Alternate keys show their second state while at value 2; every other case is the first state. */
	protected override keyState(s: JsonObject): 0 | 1 | undefined {
		const v = this.valid(s)
		return v?.mode === 'alternate' && this.alternate(v).atValue2 ? 1 : 0
	}

	protected render(s: JsonObject, ctx: RenderContext): string {
		const v = this.valid(s)
		if (!v) return CONFIG_KEY
		const overlay = hasCapability(this.connection, 'globalFx') ? ctx.overlay : 'unsupported'
		// A title set in the Stream Deck app (per state) is drawn by the app, so the parameter name steps aside.
		return renderValueKey({ title: ctx.userTitle ? '' : FX_PARAMS[v.parameter], value: fxText(this.connection, v.parameter), step: v.mode === 'step' ? v.value : undefined, overlay })
	}

	protected register(s: JsonObject): void {
		const v = this.valid(s)
		if (v) globalParameter(this.connection, v.parameter)
	}

	override onKeyDown(ev: KeyDownEvent<JsonObject>): void {
		const v = this.valid(ev.payload.settings)
		if (!v || !hasCapability(this.connection, 'globalFx')) return
		const send = () => {
			let target = v.mode === 'alternate' ? this.alternate(v).target : v.value
			if (v.mode === 'step') {
				const current = globalParameter<number>(this.connection, v.parameter)
				// Without a known current value there is nothing to add to.
				if (typeof current !== 'number') return
				target = current + v.value
			}
			void this.connection.run((c) => c.setGlobalFxParameter(v.parameter, clampFx(v.parameter, target)))
		}
		if (v.mode !== 'step') send()
		else this.hold(ev.action, send)
	}
}

@action({ UUID: ID + 'fx-param-dial' })
export class FxParamDialAction extends TotalMixAction<JsonObject> {
	protected render(s: JsonObject, ctx: RenderContext): string {
		const parameter = pick(s.parameter, FX_PARAMS)
		if (!parameter) return CONFIG_STRIP
		const overlay = hasCapability(this.connection, 'globalFx') ? ctx.overlay : 'unsupported'
		return renderValueStrip({ title: FX_PARAMS[parameter], value: fxText(this.connection, parameter), overlay })
	}

	protected register(s: JsonObject): void {
		const parameter = pick(s.parameter, FX_PARAMS)
		if (parameter) globalParameter(this.connection, parameter)
	}

	override onDialRotate(ev: DialRotateEvent<JsonObject>): void {
		const s = ev.payload.settings
		const parameter = pick(s.parameter, FX_PARAMS)
		if (!parameter || !ev.payload.ticks || !hasCapability(this.connection, 'globalFx')) return
		const current = globalParameter<number>(this.connection, parameter)
		if (typeof current !== 'number') return
		const target = clampFx(parameter, current + ev.payload.ticks * stepOf(s.step, 1))
		void this.connection.run((c) => c.setGlobalFxParameter(parameter, target))
	}

	override async onDialDown(ev: DialDownEvent<JsonObject>): Promise<void> {
		const s = ev.payload.settings
		const parameter = pick(s.parameter, FX_PARAMS)
		const reset = num(s.reset)
		if (!parameter || !Number.isFinite(reset) || !hasCapability(this.connection, 'globalFx')) return
		await this.connection.run((c) => c.setGlobalFxParameter(parameter, clampFx(parameter, reset)))
	}
}

export const gainFxActions = (connection: TotalMixConnection) =>
	[GainAction, GainDialAction, GlobalFxAction, FxParamAction, FxParamDialAction].map((Action) => new Action(connection))

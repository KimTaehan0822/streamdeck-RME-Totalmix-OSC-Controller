import { barToDb, forKeys, renderKeyMeter, sharedDesign, type MeterBars } from './meter.js'
import { KEY, NAME_WIDTH, fitSize, fitText, frame, plainText, textBlock, wrapFit, type Overlay } from './svg.js'

const WHITE = '#fff'

export interface ToggleKeyView {
	title: string
	label?: string
	on: boolean
	onColor: string
	overlay: Overlay
}

export function renderToggleKey(v: ToggleKeyView): string {
	let body = `<rect width="${KEY}" height="${KEY}" fill="${v.on ? v.onColor : '#000'}"/>`
	// Long text shrinks to fit the key, and splits onto two lines when one line would get too small.
	const title = wrapFit(v.title, 26, NAME_WIDTH, 10)
	const label = v.label ? wrapFit(v.label, 26, NAME_WIDTH, 10) : undefined
	if (title.lines.length === 1 && (!label || label.lines.length === 1)) {
		body += plainText(72, label ? 62 : 82, fitText(v.title, title.size), { size: title.size, fill: WHITE })
		if (label && v.label) body += plainText(72, 104, fitText(v.label, label.size), { size: label.size, fill: WHITE })
	} else if (!label) body += textBlock(title, 73, WHITE)
	else body += textBlock(wrapFit(v.title, 22, NAME_WIDTH, 10), 30, WHITE) + textBlock(label, 99, WHITE)
	return frame(KEY, KEY, body, v.overlay)
}

export interface ValueKeyView {
	title: string
	value: string
	bar?: number
	/** Level meter drawn in place of the plain bar. */
	meter?: MeterBars
	/** Amount a press adds: a coloured band tells a raise key from a lower key. */
	step?: number
	overlay: Overlay
}

export function renderValueKey(v: ValueKeyView): string {
	return v.meter ? forKeys(() => drawValueKey(v)) : drawValueKey(v)
}

/** The amount on blue (raise) or orange (lower), along the bottom edge. */
function stepBand(v: ValueKeyView, height: number): string {
	const step = v.step ?? 0
	const up = step > 0
	const text = (up ? '+' : '−') + Math.abs(step)
	// shortcut: no drawn title means the app draws the user's, at the bottom by default; read titleAlignment if users move it to the top.
	const y = v.title ? KEY - height : 0
	const size = fitSize(text, 28, NAME_WIDTH, 10)
	return `<rect y="${y}" width="${KEY}" height="${height}" fill="${up ? 'rgb(0,110,220)' : 'rgb(190,75,0)'}"/>` + plainText(72, y + height / 2 + 10, fitText(text, size), { size, fill: WHITE })
}

/** w is wider than a key only for a key that is then scaled down above a step band. */
function drawValueKey(v: ValueKeyView, w = KEY): string {
	if (v.step && v.meter) {
		// A meter design fills the whole key, so it shrinks to make room for the band; drawn wider first, it still fills the width.
		const band = 30
		const k = (KEY - band) / KEY
		const key = drawValueKey({ ...v, step: undefined, overlay: 'none' }, KEY / k).replace(/^<svg[^>]*>|<\/svg>$/g, '')
		return frame(KEY, KEY, `<g transform="translate(0 ${v.title ? 0 : band}) scale(${k.toFixed(5)})">${key}</g>` + stepBand(v, band), v.overlay)
	}
	// A shared meter design draws the whole key, not only the meter strip.
	const design = v.meter && sharedDesign()
	if (design && v.meter) {
		const m = v.meter
		const fader = m.fader === undefined ? undefined : { db: barToDb(m.fader) }
		return design.key({ title: v.title, value: v.value, meter: { leftDb: barToDb(m.left), rightDb: barToDb(m.right), fader, muted: m.muted }, width: w, overlay: v.overlay })
	}
	const room = w - KEY + NAME_WIDTH
	const title = wrapFit(v.title, 26, room, 10)
	let body =
		title.lines.length === 1
			? plainText(w / 2, 40, fitText(v.title, title.size, w - 8), { size: title.size, fill: WHITE })
			: textBlock(wrapFit(v.title, 24, room, 10), 31, WHITE, w / 2)
	// A value too wide at 34 px (e.g. "-12.5 dB") steps down to 26 px, then shrinks further rather than being cut.
	// A meter key keeps one size: its dB value changes length as the fader moves, and the size would jump with it.
	const size = v.meter ? 26 : fitText(v.value, 34, room) === v.value ? 34 : fitSize(v.value, 26, room, 10)
	body += plainText(w / 2, 90, fitText(v.value, size, w - 8), { size, fill: WHITE })
	if (v.meter) body += renderKeyMeter(v.meter, w)
	else if (v.bar !== undefined) {
		const filled = Math.round(Math.min(1, Math.max(0, v.bar)) * 124)
		body += `<rect x="10" y="108" width="124" height="14" fill="#333"/><rect x="10" y="108" width="${filled}" height="14" fill="rgb(40,140,255)"/>`
	}
	if (v.step) body += stepBand(v, 38)
	return frame(w, KEY, body, v.overlay)
}

export interface SnapshotKeyView {
	number: number | undefined
	active: boolean
	mode: 'recall' | 'show'
	overlay: Overlay
}

export function renderSnapshotKey(v: SnapshotKeyView): string {
	const n = v.number === undefined ? '?' : String(v.number)
	let body = `<rect width="${KEY}" height="${KEY}" fill="${v.active ? 'rgb(0,65,72)' : '#000'}"/>`
	body += plainText(72, 40, v.mode === 'show' ? 'SNAPSHOT' : 'RECALL', { size: 22, fill: WHITE })
	body += plainText(72, 104, n, { size: 56, fill: v.active ? 'rgb(0,205,215)' : WHITE })
	return frame(KEY, KEY, body, v.overlay)
}

export interface ValueStripView {
	title: string
	value: string
	bar?: number
	/** Small text at the bottom right, e.g. a missing feature. */
	note?: string
	overlay: Overlay
}

/** Dial strip (200x100): title, bar growing from the left, value. */
export function renderValueStrip(v: ValueStripView): string {
	let body = plainText(100, 28, fitText(v.title, 21, 192), { size: 21, fill: WHITE })
	if (v.bar !== undefined) {
		const w = Math.round(Math.min(1, Math.max(0, v.bar)) * 180)
		body += `<rect x="10" y="50" width="180" height="14" fill="#333"/><rect x="10" y="50" width="${w}" height="14" fill="rgb(40,140,255)"/>`
	}
	if (v.bar === undefined) {
		// Nothing else on the strip, so the value takes the room.
		const size = fitSize(v.value, 40, 184, 16)
		body += plainText(100, 76, fitText(v.value, size, 184), { size, fill: WHITE })
	} else body += plainText(100, 92, fitText(v.value, 19, 120), { size: 19, fill: WHITE })
	if (v.note) body += plainText(192, 92, v.note, { size: 13, fill: 'rgb(150,150,150)', anchor: 'end' })
	return frame(200, 100, body, v.overlay)
}

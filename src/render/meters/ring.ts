// "Level arc": a round gauge for dials only (mockup approved 2026-12-04, after a sound level meter screen).
// A half circle (bigger on the small dial screen, 2026-12-04): fixed scale ticks outside, the live level as one continuous coloured arc inside them,
// the fader as a blue arc with a dot inside that, the fader value and live level in the middle, the name under it.
import { fitSize, fitText, frame, plainText } from '../svg.js'
import { MUTED_RED, clamp01, n, safeDb, type MeterInput } from './types.js'

const BG = '#0b0f14'
const TRACK = '#1c232c'
const GREY = '#666'
const BLUE = '#4a9eff'
const SWEEP = 180
const CX = 100
const CY = 76
const R = 58
// Live level scale -60..0 dBFS, coloured by zone; the fader follows TotalMix's -65..+6 dB (or a plain 0..1 gain).
const levelFrac = (db: number) => clamp01((safeDb(db) + 60) / 60)
const faderFrac = (f: MeterInput['fader']) => (f === undefined ? undefined : 'db' in f ? clamp01((safeDb(f.db) + 65) / 71) : clamp01(f.linear))
const ZONES: [number, number, string][] = [
	[0, levelFrac(-18), '#34c759'],
	[levelFrac(-18), levelFrac(-6), '#ffcc00'],
	[levelFrac(-6), 1, '#ff3b30'],
]

const ang = (f: number) => ((-SWEEP / 2 + SWEEP * f) * Math.PI) / 180
const pt = (r: number, f: number): [number, number] => [CX + r * Math.sin(ang(f)), CY - r * Math.cos(ang(f))]
function arc(r: number, f0: number, f1: number, color: string, width: number, cap: 'butt' | 'round' = 'butt'): string {
	const [x0, y0] = pt(r, f0)
	const [x1, y1] = pt(r, f1)
	const large = (f1 - f0) * SWEEP > 180 ? 1 : 0
	return `<path d="M${n(x0)} ${n(y0)} A${r} ${r} 0 ${large} 1 ${n(x1)} ${n(y1)}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="${cap}"/>`
}

function strip(v: MeterInput): string {
	let b = `<rect width="200" height="100" fill="${BG}"/>`
	// Fixed scale: a tick every 5 dB (longer every 10 dB, red from -5 dB up), a small number every 10 dB.
	for (let db = -60; db <= 0; db += 5) {
		const f = levelFrac(db)
		const [x1, y1] = pt(R + (db % 10 === 0 ? 0 : 2.5), f)
		const [x2, y2] = pt(R + 6, f)
		b += `<line x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}" stroke="${db >= -6 ? '#a33' : '#6b7480'}" stroke-width="1.8"/>`
		if (db % 10 === 0) {
			const [lx, ly] = pt(R + 12.5, f)
			b += plainText(n(lx), n(ly + 3.5), String(-db), { size: 10, fill: db >= -6 ? '#d55' : '#8b95a1' })
		}
	}
	// Live level: one unbroken arc from the start, split only where its colour changes.
	const lit = levelFrac(Math.max(safeDb(v.leftDb), safeDb(v.rightDb)))
	b += arc(R - 4, 0, 1, TRACK, 5)
	for (const [a, z, color] of ZONES) if (lit > a) b += arc(R - 4, a, Math.min(lit, z), v.muted ? GREY : color, 5)
	// Fader: blue arc and a white dot.
	const ff = faderFrac(v.fader)
	b += arc(R - 13, 0, 1, TRACK, 4, 'round')
	if (ff !== undefined) {
		if (ff > 0.002) b += arc(R - 13, 0, ff, v.muted ? GREY : BLUE, 4, 'round')
		const [dx, dy] = pt(R - 13, ff)
		b += `<circle cx="${n(dx)}" cy="${n(dy)}" r="5" fill="#fff"/>`
	}
	// Middle: the fader value large with a small dB (MUTED while muted, unless just adjusted), the live level under it.
	const mutedNow = v.muted && !v.peek
	const big = mutedNow ? 'MUTED' : v.faderText.replace(/\s*dB$/, '')
	if (big) {
		const size = fitSize(big, mutedNow ? 22 : 28, mutedNow ? 64 : 54, 11)
		const unit = !mutedNow && /dB$/.test(v.faderText) ? `<tspan font-size="11" fill="#9aa4b2" dx="2">dB</tspan>` : ''
		b += plainText(CX, CY - 12, fitText(big, size, 80), { size, fill: mutedNow ? MUTED_RED : '#fff' }).replace('</text>', `${unit}</text>`)
	}
	if (v.levelText) b += plainText(CX, CY + 4, v.levelText, { size: 12, fill: '#7ed99a' })
	// Badge (48V etc.) at the top right; the name at the bottom, between the ends of the scale.
	if (v.badge) b += plainText(196, 12, fitText(v.badge.text, 12, 40), { size: 12, fill: v.badge.fill, anchor: 'end' })
	if (v.name) {
		const size = fitSize(v.name, 16, 184, 10)
		b += plainText(CX, 96, fitText(v.name, size, 188), { size, fill: '#c8d0da' })
	}
	return frame(200, 100, b, v.overlay)
}

/** Dial-only: buttons that would follow it draw the plugin's own look instead (see ../meter.ts). */
export const ring = { strip }

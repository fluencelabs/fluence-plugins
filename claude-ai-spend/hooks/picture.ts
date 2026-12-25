import type { AiSpendDay } from '../types/index.d.ts'
import { dayColor } from './palette'

const SVG_CELL = 10
const SVG_GAP = 2

const escape = (text: string) => text.replace(/[&<>"]/g, mark => `&#${mark.charCodeAt(0)};`)

/** Daily activity where a surface draws pictures: the squares follow the app's light or dark mode and name their day. */
export function activitySvg(days: readonly AiSpendDay[]): string {
  const step = SVG_CELL + SVG_GAP
  const classes = new Map<string, string>()
  const squares = days.map((day, at) => {
    const name = `d${day.level > 0 ? (day.family ?? 'Other') + day.level : 0}`
    classes.set(name, `.${name}{fill:${dayColor(day.family, day.level, false)}}`)
    classes.set(`${name} dark`, `@media (prefers-color-scheme:dark){.${name}{fill:${dayColor(day.family, day.level, true)}}}`)
    return `<rect class="${name}" x="${Math.floor(at / 7) * step}" y="${(at % 7) * step}" width="${SVG_CELL}" height="${SVG_CELL}" rx="2"><title>${escape(day.text)}</title></rect>`
  })
  const size = `${Math.ceil(days.length / 7) * step - SVG_GAP} ${7 * step - SVG_GAP}`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size}"><style>${[...classes.values()].join('')}</style>${squares.join('')}</svg>`
}

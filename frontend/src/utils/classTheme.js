export const DEFAULT_THEME_COLOR = '#1A9D87'
export const HEX_COLOR_RE = /^#([0-9a-fA-F]{6})$/

export const PRESET_THEME_COLORS = [
  '#C8930A',
  '#3D5250',
  '#1A9D87',
  '#3D5250',
  '#C8930A',
  '#C8930A',
  '#1A9D87',
  '#3D5250',
]

export const normalizeThemeColor = (value, fallback = DEFAULT_THEME_COLOR) => {
  const color = String(value || '').trim()
  return HEX_COLOR_RE.test(color) ? color.toUpperCase() : fallback
}

const hexToRgb = (hex) => {
  const safeHex = normalizeThemeColor(hex)
  return {
    r: Number.parseInt(safeHex.slice(1, 3), 16),
    g: Number.parseInt(safeHex.slice(3, 5), 16),
    b: Number.parseInt(safeHex.slice(5, 7), 16),
  }
}

export const toRgba = (hex, alpha = 1) => {
  const { r, g, b } = hexToRgb(hex)
  const safeAlpha = Math.min(1, Math.max(0, Number(alpha) || 0))
  return `rgba(${r}, ${g}, ${b}, ${safeAlpha})`
}

export const getContrastTextColor = (hex) => {
  const { r, g, b } = hexToRgb(hex)
  const luminance = (0.299 * r) + (0.587 * g) + (0.114 * b)
  return luminance > 160 ? '#1C2B2A' : '#FAFEFE'
}


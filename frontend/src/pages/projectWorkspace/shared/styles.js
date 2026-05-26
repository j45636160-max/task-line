export function card(bg = '#FFFFFF') {
  return { background: bg, border: '1px solid #E2E8F0', borderRadius: 14, padding: 14 }
}
export function box() {
  return { border: '1px solid #CBD5E1', borderRadius: 12, background: '#F8FAFC', padding: 10 }
}
export function btn(active = false) {
  return {
    background: active ? '#1A9D87' : '#FFFFFF',
    color: active ? '#FFFFFF' : '#334155',
    border: `1px solid ${active ? '#1A9D87' : '#CBD5E1'}`,
    borderRadius: 10,
    padding: '8px 12px',
    cursor: 'pointer',
  }
}
export function input() {
  return { width: '100%', background: '#FFFFFF', color: '#334155', border: '1px solid #CBD5E1', borderRadius: 8, padding: '6px 8px', boxSizing: 'border-box' }
}
export function grid2() {
  return { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 8 }
}
export function help() {
  return { color: '#64748B', margin: '6px 0 0' }
}

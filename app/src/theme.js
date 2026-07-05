// app/src/theme.js
// Tokens de docs/design-komikan.md — fuente única de verdad de color/tipografía.
export const theme = {
  canvas: '#0a0a0b',
  surface: '#161616',
  surfaceSoft: '#1f1f21',
  hairline: '#2b2b2e',
  hairlineSoft: '#232325',

  ink: '#f4f4f3',
  inkStrong: '#ffffff',
  slate: '#a8a29e',
  steel: '#78716c',
  muted: '#57534e',

  predator: '#ff6b4a',
  predatorDim: '#8a3d29',
  prey: '#22d3ee',
  preyDim: '#155e75',

  success: '#4ade80',
  danger: '#f87171',
}

export function factionColor(faction) {
  return faction === 'predator' ? theme.predator : theme.prey
}

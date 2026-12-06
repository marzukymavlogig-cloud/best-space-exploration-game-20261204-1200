// names.js — original syllable-based names for stars, worlds and finds.

const START = ['Vel', 'Ash', 'Cor', 'Ny', 'Thal', 'Or', 'Ise', 'Mar', 'Quen', 'Sol', 'Bry', 'Ka', 'Lum', 'Eth', 'Ruo', 'Zeph', 'Ivo', 'Dra', 'Pell', 'Ostr', 'Ves', 'Hal'];
const MID = ['a', 'e', 'i', 'o', 'u', 'ae', 'ia', 'or', 'en', 'yl', 'ar', 'ue'];
const END = ['th', 'ra', 'nis', 'mar', 'vex', 'lin', 'dor', 'sa', 'kel', 'ion', 'ume', 'ett', 'wyn', 'quis'];
const NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI'];

export function starName(rng) {
  const parts = [rng.pick(START), rng.pick(MID), rng.pick(END)];
  return parts.join('');
}

export function planetName(star, index) {
  return `${star} ${NUMERALS[index] || index + 1}`;
}

export const PLANET_KINDS = {
  rock:   { label: 'Barren rock',  colors: ['#8a7f74', '#5b524a', '#b8a998'], data: 6 },
  ocean:  { label: 'Ocean world',  colors: ['#1d5f9e', '#2f86c7', '#7fd0e8'], data: 10 },
  desert: { label: 'Dune world',   colors: ['#c98a45', '#a8642f', '#ecc07d'], data: 8 },
  ice:    { label: 'Ice shell',    colors: ['#cfe8f5', '#8fb8d6', '#ffffff'], data: 9 },
  lava:   { label: 'Molten world', colors: ['#3a1b14', '#c2401a', '#ffb347'], data: 12 },
  jungle: { label: 'Verdant world', colors: ['#2b6e35', '#4f9c3c', '#a4d36a'], data: 14 },
  gas:    { label: 'Gas giant',    colors: ['#b27fc9', '#6f4aa0', '#e8c7f0'], data: 7 },
};

export const SITE_KINDS = {
  ruin:    { label: 'Ruined spire',      icon: 'R', color: '#ffd27a', data: 18 },
  crystal: { label: 'Singing crystals',  icon: 'C', color: '#9ff3ff', data: 12 },
  fossil:  { label: 'Fossil bed',        icon: 'F', color: '#d7ffb0', data: 10 },
  wreck:   { label: 'Derelict lander',   icon: 'W', color: '#ff9a7a', data: 8 },
  cache:   { label: 'Fuel cache',        icon: 'U', color: '#ffe066', data: 4 },
  shard:   { label: 'Resonance Shard',   icon: 'S', color: '#ff7cf5', data: 40 },
};

const FLAVOR = {
  ruin: ['glyphs that point toward', 'a carved star-map naming', 'a broken lens aimed at'],
  crystal: ['a chord that rises near', 'a hum tuned to', 'resonance echoing from'],
  fossil: ['coiled shells, older than', 'tracks of a grazer that once crossed', 'ribs of a giant beside'],
  wreck: ['a log ending at', 'a cracked nav-core listing', 'a survey crew\'s last stop:'],
};

export function siteFlavor(rng, kind, hint) {
  const list = FLAVOR[kind];
  if (!list) return '';
  return `${rng.pick(list)} ${hint}`;
}

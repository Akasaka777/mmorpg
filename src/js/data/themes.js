// Visual themes per floor. Ground colours are intentionally desaturated so characters, attacks and drops stand out.
export const THEMES = {
  meadow: {
    label: '草原', ground: ['#97b67a', '#a7c08a', '#8aab70'], path: '#d8cba6', cliff: '#8f8476', cliffDark: '#6f655a', grass: '#8fb86e', tree: 'round',
    leaves: ['#5f9e4c', '#74b35a', '#4f8f45'], trunk: '#7a5a40', rock: '#aaa59c', flowers: ['#ffffff', '#ffd85a', '#ff9ab0'],
    skyTop: '#4d8ed8', skyHorizon: '#cfe7f6', skyBottom: '#f2f7fb', fog: '#d3e8f6', fogNear: 80, fogFar: 460, hemiSky: '#e6f1ff', hemiGround: '#8f8a6a', hemiInt: 1.2, sunLight: '#fff3dc', sunInt: 1.85,
    roofs: ['#c8553d', '#3d6fa8', '#d98b3a', '#5a8a4a'], wall: '#f2e8d5', beam: '#6b4a35', stone: '#c2baa9', particles: 'pollen', cloud: '#ffffff', sea: '#ffffff',
    dungeon: { floor: '#6a7068', wall: '#8a9282', fog: '#1d2420', light: '#ffd9a0', crystal: '#7fe08a', ambient: '#6a7a70' },
  },
  canyon: {
    label: '峡谷', ground: ['#c7ab8a', '#bfa080', '#cdb394'], path: '#e6d3ae', cliff: '#b2734f', cliffDark: '#8a5238', grass: '#b8a46a', tree: 'dry',
    leaves: ['#9aa04a', '#b0a855', '#868e40'], trunk: '#6e4a32', rock: '#c0805a', flowers: ['#ffb347', '#ffffff', '#ff7a5a'],
    skyTop: '#5c8fd0', skyHorizon: '#f5d9b5', skyBottom: '#f8eadb', fog: '#f0d8bd', fogNear: 70, fogFar: 420, hemiSky: '#fff0dc', hemiGround: '#a07a5a', hemiInt: 1.15, sunLight: '#ffe2b8', sunInt: 2.0,
    roofs: ['#b5503a', '#8a6a4a', '#c88a3a'], wall: '#e8d4b4', beam: '#5a3a28', stone: '#c9a27c', particles: 'dust', cloud: '#fff4e6', sea: '#fff0dc',
    dungeon: { floor: '#7a6050', wall: '#a07a5a', fog: '#2a1e18', light: '#ffc080', crystal: '#ffb347', ambient: '#8a6a58' },
  },
  mistwood: {
    label: '霧の森', ground: ['#74867a', '#6b7f73', '#7c8d80'], path: '#a2a294', cliff: '#666a74', cliffDark: '#4a4e58', grass: '#6f8a72', tree: 'dark',
    leaves: ['#3f6a5a', '#4a7a66', '#365a50'], trunk: '#4a3a3a', rock: '#7a7f8a', flowers: ['#bfe8ff', '#d9b8ff', '#ffffff'],
    skyTop: '#3e4a72', skyHorizon: '#9eb0cc', skyBottom: '#c2cce0', fog: '#a3b3c8', fogNear: 25, fogFar: 210, hemiSky: '#c8d4f0', hemiGround: '#5a6070', hemiInt: 1.1, sunLight: '#d8e0ff', sunInt: 1.3,
    roofs: ['#4a5a8a', '#6a4a7a', '#3a6a6a'], wall: '#d8d8e0', beam: '#3a3040', stone: '#9a9aa8', particles: 'firefly', cloud: '#dfe6f5', sea: '#c9d3e6',
    dungeon: { floor: '#4a4658', wall: '#6a6480', fog: '#120e1c', light: '#c8a0ff', crystal: '#c77dff', ambient: '#5a5070' },
  },
  snow: {
    label: '雪原', ground: ['#e3e8ee', '#d8dfe8', '#eef1f5'], path: '#c9c1b4', cliff: '#8a96a8', cliffDark: '#6a7486', grass: '#c8d4dc', tree: 'pine',
    leaves: ['#4a7a6a', '#3f6a60', '#5a8a78'], trunk: '#5a4234', rock: '#a8b2c0', flowers: ['#bfe0ff', '#ffffff', '#ffd0e0'],
    skyTop: '#5a86c8', skyHorizon: '#dce8f5', skyBottom: '#f0f5fb', fog: '#dfe8f2', fogNear: 60, fogFar: 380, hemiSky: '#eef4ff', hemiGround: '#9aa4b4', hemiInt: 1.2, sunLight: '#f4f8ff', sunInt: 1.7,
    roofs: ['#3d6fa8', '#8a3a3a', '#4a6a5a'], wall: '#efe6d8', beam: '#4a3a30', stone: '#b8bec8', particles: 'snow', cloud: '#ffffff', sea: '#f4f8ff',
    dungeon: { floor: '#6a7888', wall: '#8a9cb0', fog: '#18202c', light: '#bfe0ff', crystal: '#9fe0ff', ambient: '#6a7a8a' },
  },
  volcano: {
    label: '火山', ground: ['#6a5e5a', '#5e5450', '#74665e'], path: '#9a8a7a', cliff: '#4a3a36', cliffDark: '#2e2422', grass: '#7a6a50', tree: 'dead',
    leaves: ['#6a4a3a', '#7a5a40', '#5a3a30'], trunk: '#3a2a26', rock: '#5a4a48', flowers: ['#ff7a3a', '#ffb347', '#ff5a3a'],
    skyTop: '#3a2440', skyHorizon: '#d07a5a', skyBottom: '#e8a07a', fog: '#b8786a', fogNear: 50, fogFar: 340, hemiSky: '#ffd0b0', hemiGround: '#6a4a40', hemiInt: 1.1, sunLight: '#ffc89a', sunInt: 1.7,
    roofs: ['#4a3a3a', '#8a3a2a', '#5a4a3a'], wall: '#c8b8a8', beam: '#3a2a22', stone: '#8a7a70', particles: 'ember', cloud: '#e8c8b8', sea: '#d8a090',
    dungeon: { floor: '#4a3a38', wall: '#6a4a40', fog: '#200c08', light: '#ff9a5a', crystal: '#ff6a3a', ambient: '#6a4a40' },
  },
  sakura: {
    label: '花園', ground: ['#a8bc8e', '#b4c69a', '#9fb486'], path: '#e8dcc8', cliff: '#9a8a8a', cliffDark: '#7a6a6a', grass: '#a0c080', tree: 'blossom',
    leaves: ['#f5b8cc', '#f8c8d8', '#eea8c0'], trunk: '#6a4a44', rock: '#b8aeb0', flowers: ['#ffffff', '#ffb8d0', '#fff0a0'],
    skyTop: '#6a9ee0', skyHorizon: '#f5e0ec', skyBottom: '#faf0f5', fog: '#f0e0ea', fogNear: 80, fogFar: 450, hemiSky: '#fff0f6', hemiGround: '#9a8a7a', hemiInt: 1.2, sunLight: '#fff0e8', sunInt: 1.8,
    roofs: ['#c84a6a', '#4a6aa8', '#8a5a8a'], wall: '#f6ece2', beam: '#5a3a3a', stone: '#c8bcb8', particles: 'petal', cloud: '#ffffff', sea: '#fff4f8',
    dungeon: { floor: '#6a5a68', wall: '#9a8098', fog: '#1c1220', light: '#ffc0e0', crystal: '#ff9ad0', ambient: '#7a6078' },
  },
};
export const THEME_CYCLE = ['meadow', 'canyon', 'mistwood', 'snow', 'sakura', 'volcano'];

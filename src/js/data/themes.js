// Visual themes per floor: clear, light colours as in the background art of an anime. The ground stays a tone paler than figures, attacks and drops, so those stand out.
export const THEMES = {
  meadow: {
    label: '草原', ground: ['#9fcb70', '#b1d782', '#8cbf68'], path: '#eddab0', cliff: '#b5a593', cliffDark: '#90818a', grass: '#95ce68', tree: 'round',
    leaves: ['#8ccb52', '#a2da60', '#76bd54'], trunk: '#94694a', rock: '#c0b9b6', flowers: ['#ffffff', '#ffd85a', '#ff9ab0'],
    skyTop: '#2f86e6', skyHorizon: '#bfe6fc', skyBottom: '#eef9ff', fog: '#c8e8fb', fogNear: 80, fogFar: 460, hemiSky: '#dfeeff', hemiGround: '#a9ae8c', hemiInt: 1.2, sunLight: '#fff3da', sunInt: 1.85,
    roofs: ['#e06a4a', '#4a86cc', '#eda244', '#6fa956'], wall: '#f8eedb', beam: '#8a5c3e', stone: '#d3c9b7', particles: 'pollen', cloud: '#ffffff', sea: '#ffffff',
    dungeon: { floor: '#98a2a0', wall: '#bdc0b2', fog: '#26332f', light: '#ffdfa8', crystal: '#86f0a0', ambient: '#7c9088' },
  },
  ranch: { // floor 2 (v0.15); not in the cycle of the generated floors
    label: '牧草地', ground: ['#a9cc68', '#bdd97c', '#95bd5e'], path: '#e6d0a4', cliff: '#b8a084', cliffDark: '#92806f', grass: '#a6d060', tree: 'round',
    leaves: ['#84c04c', '#9ccc5a', '#6cae4e'], trunk: '#8e6646', rock: '#bdb4a8', flowers: ['#ffffff', '#d7a4f0', '#ffe066'],
    skyTop: '#2c84e4', skyHorizon: '#cbe9fa', skyBottom: '#f6faee', fog: '#d0eaf4', fogNear: 85, fogFar: 470, hemiSky: '#e4f0ff', hemiGround: '#b2ac84', hemiInt: 1.2, sunLight: '#fff1d2', sunInt: 1.9,
    roofs: ['#8a5a44', '#6d7c94', '#a8523e'], wall: '#f6ead2', beam: '#7e5638', stone: '#cdc2b0', particles: 'pollen', cloud: '#ffffff', sea: '#ffffff',
    dungeon: { floor: '#a2937c', wall: '#c4b192', fog: '#2f2a22', light: '#ffd890', crystal: '#ffd05e', ambient: '#94866e' },
  },
  grove: { // floor 3 (v0.18); not in the cycle of the generated floors either: a broad-leaved forest in calm, warm light
    label: '広葉樹の森', ground: ['#84b65a', '#98c468', '#6fa24e'], path: '#d8c698', cliff: '#a89880', cliffDark: '#857767', grass: '#8ac65c', tree: 'broad',
    leaves: ['#74b64a', '#90cb58', '#5ea246'], trunk: '#86634a', rock: '#aeb2a2', flowers: ['#ffffff', '#ffe27a', '#b8a4f4'],
    skyTop: '#3388de', skyHorizon: '#cdebe6', skyBottom: '#f2faea', fog: '#c4e2be', fogNear: 30, fogFar: 270, hemiSky: '#e6f6e4', hemiGround: '#9aa676', hemiInt: 1.2, sunLight: '#fff0c4', sunInt: 1.9,
    roofs: ['#6f9450', '#8a7048', '#5d8a5e'], wall: '#f0e6ca', beam: '#6e4e36', stone: '#c3c0ac', particles: 'pollen', cloud: '#ffffff', sea: '#fbfff6',
    dungeon: { floor: '#94907a', wall: '#b3a888', fog: '#26301f', light: '#ffe6a0', crystal: '#ffcf5a', ambient: '#829070' },
  },
  canyon: {
    label: '峡谷', ground: ['#e8cfac', '#dfc3a0', '#f0dcba'], path: '#f5e4bc', cliff: '#d08a60', cliffDark: '#a86455', grass: '#d0bd68', tree: 'dry',
    leaves: ['#b6c058', '#cacd68', '#9cb052'], trunk: '#8e6244', rock: '#dda686', flowers: ['#ffb347', '#ffffff', '#ff7a5a'],
    skyTop: '#3a8ee2', skyHorizon: '#e4eef0', skyBottom: '#fdf2e0', fog: '#f6e6d0', fogNear: 70, fogFar: 420, hemiSky: '#f8f0ec', hemiGround: '#b8926e', hemiInt: 1.15, sunLight: '#fff0da', sunInt: 2.0,
    roofs: ['#d0644a', '#a8825a', '#e0a24a'], wall: '#f2dfbe', beam: '#7a5038', stone: '#dfc2a4', particles: 'dust', cloud: '#fff4e6', sea: '#fff0dc',
    dungeon: { floor: '#94786a', wall: '#bc9070', fog: '#33252a', light: '#ffc98c', crystal: '#ffc05a', ambient: '#a08070' },
  },
  mistwood: {
    label: '霧の森', ground: ['#82ae92', '#78a48a', '#90ba9e'], path: '#b8b8b0', cliff: '#7e86a6', cliffDark: '#5e648c', grass: '#74b496', tree: 'dark',
    leaves: ['#46988a', '#58ac96', '#3a8580'], trunk: '#66525e', rock: '#929ab8', flowers: ['#bfe8ff', '#d9b8ff', '#ffffff'],
    skyTop: '#3b5098', skyHorizon: '#a6c0e8', skyBottom: '#cadaf4', fog: '#aac0e0', fogNear: 25, fogFar: 210, hemiSky: '#d8e2f6', hemiGround: '#6e7892', hemiInt: 1.2, sunLight: '#eef0ff', sunInt: 1.55,
    roofs: ['#5a70b4', '#8a60a4', '#488c8c'], wall: '#dedef0', beam: '#54486a', stone: '#babcc8', particles: 'firefly', cloud: '#dfe6f5', sea: '#d0d5de',
    dungeon: { floor: '#716e8c', wall: '#9a96b8', fog: '#1a1630', light: '#d2b0ff', crystal: '#d08cff', ambient: '#706890' },
  },
  snow: {
    label: '雪原', ground: ['#eff5fc', '#e4edf9', '#f8fbff'], path: '#dcd2ca', cliff: '#9eb2d4', cliffDark: '#7c8eb8', grass: '#d2e2f0', tree: 'pine',
    leaves: ['#569f90', '#4a8e84', '#6ab4a0'], trunk: '#76584a', rock: '#bac8e0', flowers: ['#bfe0ff', '#ffffff', '#ffd0e0'],
    skyTop: '#3b86e2', skyHorizon: '#d2eafd', skyBottom: '#eff8ff', fog: '#dcecfc', fogNear: 60, fogFar: 380, hemiSky: '#ecf4ff', hemiGround: '#aab8d8', hemiInt: 1.2, sunLight: '#fff8ea', sunInt: 1.7,
    roofs: ['#4a86cc', '#b04a4a', '#5a8c74'], wall: '#f6ecdc', beam: '#6e5040', stone: '#c9d3e6', particles: 'snow', cloud: '#ffffff', sea: '#f4f8ff',
    dungeon: { floor: '#7c90ac', wall: '#a2b8d4', fog: '#1e2a40', light: '#cce8ff', crystal: '#a4e8ff', ambient: '#8094b4' },
  },
  volcano: {
    label: '火山', ground: ['#8e7676', '#80686c', '#9a807c'], path: '#b49e90', cliff: '#644a56', cliffDark: '#483444', grass: '#a0865e', tree: 'dead',
    leaves: ['#80584a', '#926a50', '#6c4640'], trunk: '#584240', rock: '#745c66', flowers: ['#ff7a3a', '#ffb347', '#ff5a3a'],
    skyTop: '#472f6e', skyHorizon: '#f48a5e', skyBottom: '#ffbc88', fog: '#d08a7c', fogNear: 50, fogFar: 340, hemiSky: '#ffd8c0', hemiGround: '#7e5a5c', hemiInt: 1.3, sunLight: '#ffd0a4', sunInt: 2.0,
    roofs: ['#6a5058', '#b04a38', '#7a624e'], wall: '#d8c6b6', beam: '#54403c', stone: '#ab9692', particles: 'ember', cloud: '#e8c8b8', sea: '#d8a090',
    dungeon: { floor: '#745a62', wall: '#9c7270', fog: '#2c1218', light: '#ffa868', crystal: '#ff7a48', ambient: '#845c58' },
  },
  sakura: {
    label: '花園', ground: ['#b0d48a', '#c0de9a', '#a2c980'], path: '#f5e8d4', cliff: '#bca4ae', cliffDark: '#968292', grass: '#acd686', tree: 'blossom',
    leaves: ['#ffb6d2', '#ffcadf', '#f8a4c8'], trunk: '#8a6258', rock: '#cec2ca', flowers: ['#ffffff', '#ffb8d0', '#fff0a0'],
    skyTop: '#559cee', skyHorizon: '#fbe3f1', skyBottom: '#fff4fa', fog: '#f6e4f0', fogNear: 80, fogFar: 450, hemiSky: '#fff0fa', hemiGround: '#aca094', hemiInt: 1.2, sunLight: '#fff2e6', sunInt: 1.8,
    roofs: ['#e06088', '#5a84cc', '#a870a8'], wall: '#fbf1e6', beam: '#7c5050', stone: '#dacdcd', particles: 'petal', cloud: '#ffffff', sea: '#fff4f8',
    dungeon: { floor: '#82708a', wall: '#b496b4', fog: '#241a30', light: '#ffcce8', crystal: '#ffa4da', ambient: '#947898' },
  },
};
export const THEME_CYCLE = ['meadow', 'canyon', 'mistwood', 'snow', 'sakura', 'volcano'];

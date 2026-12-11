// v2.11: the chronicle kept in the adventurers' guild archive (read at the lectern upstairs). Original text.
// The fourth page describes the buildings of the floor's town (see world/styles.js).
export function chroniclePages(floor, style) {
  return [
    ['其の一　塔について', 'アルス・スパイアは百の層を貫いて空へ伸びている。層ごとに一つの島が浮かび、島の奥には迷宮塔が隠れている。迷宮塔の最上階に待つ守護者を討てば、天輪門が次の層への道を開く。'],
    ['其の二　剣の技', 'この世界で頼れるのは、剣に宿る技《アルス》だけだ。技は振るうほどに体に馴染む。焦らず、まずは一つの技を確実に当てること。熟練の冒険者は、息をするように技をつないでいく。'],
    ['其の三　安息の結晶', '迷宮塔のところどころに、淡く光る結晶がある。触れれば傷が癒え、その場所が記録される。結晶の光を見つけたら、迷わず手を伸ばせ。'],
    [`其の四　${floor.town.split(' ').pop()}の街並み`, style.chronicle(floor.town)], // the short name keeps the title on one line
    ['其の五　冒険者の心得', '一人で塔に挑むのは勇気ではなく無謀だ。仲間を頼り、引き際を見極め、生きて帰ること。それがこのギルドに残された、ただ一つの掟である。'],
  ];
}

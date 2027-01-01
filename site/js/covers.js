// Drawn covers, one scene per category. The event id picks the colours and the details,
// so an event always keeps the same picture and neighbours look different.
// To use a photo instead one day, return an <img> from cover() when the event has one.

const SETS = { // [back, middle, light, spark, dark]
  bar:    [['#3b2233','#5a3044','#f0c9a0','#d9704f','#21131f'], ['#1f3a3d','#2f5554','#e8d9a8','#c98b4a','#122425'], ['#2b2a4c','#45406f','#f2d6c4','#d4667c','#191830']],
  music:  [['#1d2f5c','#34509a','#cfe0ff','#f07f62','#0f1a36'], ['#4a2338','#7d3550','#ffd8c9','#f2a65e','#26111d'], ['#17403f','#2a6b66','#d3f0e4','#f0c05a','#0c2423']],
  party:  [['#2e1f55','#5a379a','#e6d8ff','#ff7fa8','#170f2e'], ['#15304f','#1f5b8f','#cdeaff','#ffcf6b','#0b1a2c'], ['#4b1f47','#8a3480','#ffd9f2','#7fd6e8','#260f24']],
  fest:   [['#1c3a5e','#2f6390','#fbe7bd','#e8715a','#0f2138'], ['#3d2a52','#6a4687','#fbdccb','#f0b04f','#20152d']],
  comedy: [['#5b2b2b','#743939','#ffe4c2','#f2b25c','#2c1414'], ['#2c3b52','#3b4e6b','#fff0cf','#e98363','#161e2b']],
  market: [['#24466b','#3a6796','#fff1d6','#d9604a','#132840'], ['#3c4a35','#5a6e4d','#fff3d8','#dd8d3e','#1f281b']],
  season: [['#22406b','#4a6f9e','#f1f6ff','#ffcf70','#16294a'], ['#37335f','#665f97','#f4f0ff','#ffbe7a','#211e40'], ['#1f4a57','#4a818c','#eefaf9','#ffca78','#12303a']],
  film:   [['#1d2330','#39435a','#e9f0ff','#d8574c','#0e121a'], ['#2f1f33','#57395d','#ffeede','#e3a04c','#190f1c']],
  sport:  [['#1f5a68','#2f7d8c','#f2fbff','#f4a94e','#123841'], ['#7a3f2c','#a0553b','#fff2e4','#f2d25e','#45221a'], ['#2a4a86','#3d64ad','#f1f6ff','#f08a5d','#182c54']],
  food:   [['#6a3a2a','#8b4f39','#fff4e6','#7fa36a','#3a1e15'], ['#26454f','#386270','#fbf5e8','#e07a55','#14282e'], ['#4c4a34','#6b6849','#fdf7e6','#cf5f45','#28271a']],
  art:    [['#8d97a6','#a5aebb','#f3f5f8','#c9553d','#3a424f'], ['#4b5a72','#61718b','#eef2f8','#e3a83f','#28323f'], ['#6d5a5c','#867174','#f7f1ee','#3f6f9e','#382d2f']],
  talk:   [['#2a4470','#3c5d94','#eef4ff','#f0a35c','#182a48'], ['#3f4654','#596273','#f2f4f8','#7fb4d8','#23272f'], ['#4b3560','#694c85','#f6eeff','#efb35f','#291c36']],
  theatre:[['#6b1f2c','#8f2f3d','#ffe3c4','#d9a04a','#2c0c13'], ['#1f3566','#2f4d8d','#dfe9ff','#d9a85c','#0e1a35'], ['#4a2456','#6b3a7a','#f7e2ff','#e0a35c','#220f29']],
  family: [['#3a78a8','#62a0cb','#fff6e2','#ef7f58','#1f4666'], ['#4f7f78','#78a89f','#fff5de','#f0b24e','#2a4a45'], ['#6b5c9e','#9284c4','#fdf3ff','#f29a6b','#3b3260']],
  other:  [['#26344f','#3a4d72','#e6edfa','#9db9e8','#161f31'], ['#3b3f48','#555b68','#eef0f4','#a9c1e6','#202329']]
};

function seeded(s){
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => { h = Math.imul(h ^ h >>> 15, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
}
const each = (n, f) => Array.from({length: n}, (_, i) => f(i)).join('');
const R = (x, y, w, h, f, o = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" ${o}/>`;
const O = (x, y, r, f, o = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${o}/>`;
const P = (d, f, o = '') => `<path d="${d}" fill="${f}" ${o}/>`;
const L = (d, c, w = 3, o = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${o}/>`;

const SCENES = {
  bar(c, r){
    const glass = [
      P('M128 62h64l-32 42z', c[2], 'opacity=".28"') + P('M138 75h44l-22 29z', c[3]) + L('M126 60h68l-34 45zM160 105v48M140 154h40', c[2], 4) + O(178, 60, 7, '#8fae5d') + L('M190 44l-26 36', c[2], 2.5),
      P('M136 58h48q4 46-24 50q-28-4-24-50z', c[2], 'opacity=".25"') + P('M136 76h48q0 30-24 32q-24-2-24-32z', c[3]) + L('M136 56h48q5 48-24 52q-29-4-24-52zM160 108v46M140 155h40', c[2], 4),
      R(130, 72, 52, 82, '#e2a13f', 'rx="6"') + P('M126 76q-4-18 12-18q6-12 20-6q14-8 20 6q14 2 8 18z', c[2]) + L('M182 88h12q8 0 8 10v18q0 10-8 10h-12', c[2], 6) + each(3, i => R(140 + i*13, 90, 4, 48, c[2], 'opacity=".35" rx="2"'))
    ][r() * 3 | 0];
    const shelf = y => each(11, i => { const h = 26 + r()*20, w = 13, x = 8 + i*29 + r()*5, f = [c[1], c[3], c[2], c[4]][r()*4|0];
      return `<g opacity=".55">${R(x, y-h, w, h, f, 'rx="3"')}${R(x+4, y-h-10, 5, 12, f)}</g>`; }) + R(0, y, 320, 4, c[4]);
    return shelf(62) + shelf(122) + O(160, 100, 78, c[2], 'opacity=".10"') + O(160, 100, 56, c[2], 'opacity=".10"') + R(0, 154, 320, 46, c[4]) + R(0, 154, 320, 5, c[1]) + glass;
  },
  music(c, r){
    if (r() < .42){ // a record on the player
      const x = 105 + r()*40;
      return O(x, 104, 84, c[4]) + each(5, i => O(x, 104, 76 - i*9, 'none', `stroke="${c[1]}" stroke-width="1.5" opacity=".7"`)) + O(x, 104, 29, c[3]) + O(x, 104, 5, c[2]) + P(`M${x} 104L${x-62} 47A84 84 0 0 1 ${x-34} 27z`, c[2], 'opacity=".13"') + O(268, 42, 17, c[1]) + O(268, 42, 8, c[2]) + L(`M268 42l4 74l-42 34`, c[2], 6) + R(219, 142, 20, 13, c[2], 'rx="3" transform="rotate(-38 229 148)"');
    }
    const beam = (x, a, f, o) => P(`M${x} -4L${x+a-34} 170h68z`, f, `opacity="${o}"`);
    return beam(60, 40 + r()*50, c[2], .16) + beam(160, r()*50 - 25, c[3], .30) + beam(260, -40 - r()*50, c[2], .16) + each(6, i => R(30 + i*50, 0, 18, 9, c[4], 'rx="2"'))
      + R(0, 142, 320, 58, c[4]) + O(160, 73, 11, c[4]) + P('M146 88q14-8 28 0l4 56h-12l-6-32l-6 32h-12z', c[4]) + P('M132 110l34-9q12-2 12 8t-11 9l-24 3z', c[3]) + L('M172 106l40-15', c[2], 4) + L('M146 92l-10 20M174 92l14 8', c[4], 7)
      + each(13, i => { const x = i*27 + r()*10 - 4, y = 176 + r()*14; return O(x, y, 13, i%4 ? c[1] : c[0]) + (r() > .55 ? L(`M${x+10} ${y+8}l${4+r()*6} -40`, i%4 ? c[1] : c[0], 7) : ''); }) + R(0, 190, 320, 12, c[1]);
  },
  party(c, r){
    const x = 110 + r()*100, id = 'b' + (r()*1e9|0);
    return each(9, i => { const a = r()*6.28, d = 90 + r()*110; return `<ellipse cx="${x + Math.cos(a)*d}" cy="${90 + Math.sin(a)*d*.6}" rx="${8+r()*9}" ry="${5+r()*5}" fill="${[c[2],c[3],c[1]][i%3]}" opacity=".6"/>`; })
      + P(`M${x} 78L-40 210h100z`, c[1], 'opacity=".5"') + P(`M${x} 78L380 210h-110z`, c[3], 'opacity=".25"') + L(`M${x} -2v24`, c[2], 3)
      + `<clipPath id="${id}">${O(x, 78, 56, '#000')}</clipPath><g clip-path="url(#${id})">${R(x-56, 22, 112, 112, c[1])}${each(9, j => each(9, i => r() > .3 ? R(x-56+i*12.6, 22+j*12.6, 11, 11, [c[2],c[3],c[0],c[2]][r()*4|0], `opacity="${(.25+r()*.7).toFixed(2)}"`) : ''))}</g>`
      + R(0, 186, 320, 14, c[4]) + each(11, i => O(12 + i*30 + r()*8, 186 + r()*6, 12, c[4]));
  },
  fest(c, r){
    const burst = (x, y, s, f) => each(12, i => { const a = i*Math.PI/6; return L(`M${x+Math.cos(a)*s*.35} ${y+Math.sin(a)*s*.35}L${x+Math.cos(a)*s} ${y+Math.sin(a)*s}`, f, 3); });
    const tent = (x, w, f) => P(`M${x} 176v-38L${x+w/2} 88L${x+w} 138v38z`, f) + P(`M${x+w*.36} 176v-38L${x+w/2} 88L${x+w*.64} 138v38z`, c[2]) + P(`M${x-6} 138h${w+12}l-6 10h${-w}z`, c[4]) + L(`M${x+w/2} 88v-18`, c[2], 3) + P(`M${x+w/2} 70l16 5l-16 6z`, c[3]);
    return burst(60 + r()*30, 46, 27, c[3]) + burst(236 + r()*40, 40 + r()*14, 32, c[2]) + burst(158, 34, 18, c[1]) + tent(24, 104, c[3]) + tent(196, 104, c[1]) + tent(106, 118, c[3])
      + L('M-4 92Q80 128 160 96T324 92', c[4], 2) + each(12, i => O(8 + i*28, 100 + Math.sin(i*1.15)*9, 4.5, c[2])) + R(0, 174, 320, 26, c[4]);
  },
  comedy(c, r){
    const x = 128 + r()*64;
    return each(10, j => each(9, i => R(i*42 - (j%2)*21, j*17, 39, 14, r() > .8 ? c[3] : c[1], `opacity="${r() > .8 ? .22 : .75}"`))) + P(`M${x} -10L${x-88} 170h176z`, c[2], 'opacity=".20"')
      + R(0, 160, 320, 40, c[4]) + `<ellipse cx="${x}" cy="171" rx="86" ry="13" fill="${c[2]}" opacity=".85"/>` + L(`M${x} 74v96M${x-20} 171h40`, c[4], 5) + `<g transform="rotate(-28 ${x} 70)">${R(x-8, 56, 16, 40, c[4], 'rx="5"')}${O(x, 46, 17, c[3])}${L(`M${x-15} 40h30M${x-16} 48h32M${x} 30v32`, c[4], 1.5)}</g>`
      + L(`M${x+52} 126l-8 46M${x+76} 126l8 46M${x+50} 148h28`, c[4], 4) + R(x+44, 118, 40, 9, c[3], 'rx="4"');
  },
  market(c, r){
    const stall = (x, w, f) => { const n = 6, s = w/n; return R(x+6, 84, w-12, 84, c[4]) + R(x+12, 90, w-24, 44, c[2], 'opacity=".9"') + O(x+w/2, 100, 6, c[3])
      + each(n, i => P(`M${x+i*s} 48h${s}v32a${s/2} ${s/2} 0 0 1 ${-s} 0z`, i%2 ? c[2] : f)) + R(x+2, 128, w-4, 42, c[1]) + each(Math.floor(w/17), i => O(x+11+i*17, 126, 8, [c[3], '#8fae5d', '#e8b44f', c[2]][r()*4|0])) + R(x+2, 130, w-4, 5, c[0]); };
    return O(274, 36, 18, c[2], 'opacity=".85"') + stall(-26, 112, c[1]) + stall(100, 128, c[3]) + stall(242, 112, c[1]) + L('M-4 24Q80 52 160 26T324 24', c[4], 2) + each(10, i => O(14 + i*32, 32 + Math.sin(i*1.3)*8, 4, '#ffd98a')) + R(0, 168, 320, 32, c[4]);
  },
  season(c, r){
    const fir = (x, y, s, f) => `<g transform="translate(${x} ${y}) scale(${s})">${R(-4, -8, 8, 14, c[4])}${P('M0-86L22-50H12L30-26H16L36-4H-36L-16-26H-30L-12-50H-22z', f)}${P('M0-86L10-69Q0-74-10-69zM-22-50h10l3-6q9 5 18 0l3 6h10l-8-13H-14z', c[2], 'opacity=".9"')}</g>`;
    const m = 40 + r()*60, h = 176 + r()*46;
    return O(m, 44, 20, c[2]) + O(m+8, 38, 18, c[0]) + P('M0 132Q60 96 140 124T320 104V200H0z', c[1]) + fir(28 + r()*20, 152, .9, c[4]) + fir(106, 160, 1.15, c[4]) + fir(292, 158, 1.2, c[4])
      + R(h, 112, 66, 48, c[4]) + P(`M${h-10} 114l43-36l43 36z`, c[2]) + R(h+12, 124, 14, 16, c[3]) + R(h+40, 124, 14, 16, c[3]) + R(h+50, 78, 9, 20, c[4]) + P('M0 160Q80 140 170 158T320 150V200H0z', c[2]) + each(26, () => O(r()*320, r()*140, 1.2 + r()*1.8, c[2], 'opacity=".8"'));
  },
  film(c, r){
    const s = r() < .5;
    return R(48, 20, 224, 104, c[2]) + (s ? P('M48 124V96l46-34l40 30l42-46l96 62v16z', c[1]) + O(96, 46, 12, c[3]) : O(160, 72, 38, c[3]) + P('M112 124q4-34 48-34t48 34z', c[4]) + O(160, 74, 19, c[4]))
      + P('M48 124L0 200h320l-48-76z', c[2], 'opacity=".12"') + each(3, j => each(8, i => { const w = 34 + j*5, x = (i-4)*(w+7) + 160 + (j%2)*18, y = 138 + j*20; return R(x, y, w, 40, [c[3], c[1], c[4]][j], 'rx="9"') + (r() > .5 ? O(x + w/2, y-3, 10, c[4]) : ''); }));
  },
  sport(c, r){
    const x = 90 + r()*140, y = 56 + r()*24;
    return P('M70 40H250L340 210H-20z', c[1]) + L('M70 40H250L340 210M70 40L-20 210M160 40V200M34 108H286', c[2], 4) + `<ellipse cx="160" cy="112" rx="50" ry="22" fill="none" stroke="${c[2]}" stroke-width="4"/>`
      + `<ellipse cx="${x+10}" cy="${y+84}" rx="30" ry="8" fill="${c[4]}" opacity=".5"/>` + O(x, y, 33, c[3]) + L(`M${x-33} ${y}q33-20 66 0M${x-10} ${y-31}q-14 32 6 63M${x+14} ${y-29}q12 28-2 60`, c[4], 3);
  },
  food(c, r){
    const g = r()*360|0, pick = r()*3|0;
    const dish = [
      each(6, i => `<g transform="rotate(${g+i*60} 160 100)">${P('M160 100L142 58Q160 48 178 58z', i%2 ? c[3] : '#e6b055')}${O(160, 68, 4, c[4])}</g>`),
      O(160, 100, 40, '#d99a4c') + each(9, i => O(160 + Math.cos(g+i)*(10+i*2.4), 100 + Math.sin(g+i*1.7)*(10+i*2), 6.5, [c[3], c[0], '#8fae5d'][i%3])),
      each(5, i => `<g transform="rotate(${g+i*72} 160 100)">${R(150, 60, 20, 26, c[2], `rx="9" stroke="${c[4]}" stroke-width="5"`)}${O(160, 73, 5, c[3])}</g>`) + O(160, 100, 9, '#8fae5d')
    ][pick];
    return each(9, i => R(i*40-10, 0, 20, 200, c[1], 'opacity=".45"')) + `<ellipse cx="164" cy="107" rx="76" ry="75" fill="${c[4]}" opacity=".5"/>` + O(160, 100, 74, c[2]) + O(160, 100, 56, c[1], 'opacity=".22"') + dish
      + L('M52 44v34q0 10 8 10t8-10V44M60 44v112', c[2], 5) + P('M258 42q18 14 12 62h-12z', c[2]) + L('M260 100v56', c[2], 6) + O(290, 24, 26, c[3], 'opacity=".9"') + O(290, 24, 18, c[4], 'opacity=".5"');
  },
  art(c, r){
    const pic = (x, y, w, h) => { const k = r()*4|0, bg = [c[2], c[3], c[4], c[1]][r()*4|0], a = bg === c[3] ? c[2] : c[3], b = bg === c[4] ? c[2] : c[4], id = 'a' + (r()*1e9|0);
      return P(`M${x+w/2} -6L${x-14} ${y+h+16}h${w+28}z`, '#fff', 'opacity=".10"') + R(x-5, y-5, w+10, h+10, c[4]) + `<clipPath id="${id}">${R(x, y, w, h, '#000')}</clipPath><g clip-path="url(#${id})">` + R(x, y, w, h, bg)
        + [O(x+w*.4, y+h*.45, w*.28, a) + R(x+w*.5, y+h*.3, w*.32, h*.7, b), P(`M${x} ${y+h}V${y+h*.6}q${w*.3} ${-h*.3} ${w*.55} 0t${w*.45} ${-h*.1}V${y+h}z`, b) + O(x+w*.7, y+h*.28, w*.13, a), each(4, i => R(x+w*(.1+i*.22), y+h*(.15+r()*.4), w*.14, h, i%2 ? a : b)), P(`M${x} ${y}h${w}L${x} ${y+h}z`, a) + O(x+w*.62, y+h*.62, w*.2, b)][k] + '</g>'; };
    return R(0, 158, 320, 42, c[4]) + R(0, 154, 320, 5, c[2], 'opacity=".5"') + (r() < .5 ? pic(34, 42, 70, 88) + pic(134, 30, 152, 100) : pic(30, 34, 122, 96) + pic(180, 46, 50, 72) + pic(252, 46, 50, 72)) + R(104, 166, 112, 9, c[1], 'rx="3"') + R(116, 175, 7, 16, c[1]) + R(197, 175, 7, 16, c[1]);
  },
  talk(c, r){
    const f = r() < .5 ? '' : 'transform="translate(320 0) scale(-1 1)"';
    return `<g ${f}>` + each(5, i => O(40 + i*62, 196, 40, c[4])) + each(5, i => O(40 + i*62, 146 + (i%2)*8, 19, i%2 ? c[4] : c[1])) + P('M44 26h132q14 0 14 14v48q0 14-14 14H92l-24 24v-24H44q-14 0-14-14V40q0-14 14-14z', c[2]) + P('M212 46h66q14 0 14 14v34q0 14-14 14h-6v20l-22-20h-38q-14 0-14-14V60q0-14 14-14z', c[3])
      + '</g>' + `<g ${f}>` + L(`M52 ${48}h${84+r()*34}M52 64h${60+r()*50}M52 80h${40+r()*40}`, c[0], 6) + O(224, 77, 6, c[4]) + O(245, 77, 6, c[4]) + O(266, 77, 6, c[4]) + '</g>';
  },
  theatre(c, r){
    const fold = (x, w, d) => P(`M${x} 0h${w}v${d}q${-w/2} 10 ${-w} 0z`, x/ w % 2 ? c[0] : c[1]);
    const prop = [ // a chair, a mask, a moon, a dancer
      L('M140 92v76M140 128h38v40M140 92q0-6 6-6M140 108h2', c[4], 7),
      P('M126 84q34 14 68 0q6 58-34 72q-40-14-34-72z', c[2]) + P('M138 104q10-8 18 0q-9 8-18 0zM164 104q10-8 18 0q-9 8-18 0z', c[4]) + L('M144 128q16 14 32 0', c[4], 4),
      O(160, 88, 32, c[3]) + L('M160 0v56', c[2], 2) + P('M112 168q12-24 30-14q10-20 30-4q22-6 28 18z', c[4]),
      O(160, 74, 9, c[4]) + P('M154 84h12l6 30l24 24q-36 14-72 0l24-24z', c[4]) + L('M155 90q-22-8-24-30M165 90q22-8 26-32M156 138l-6 30M166 138l14 24', c[4], 5)][r()*4|0];
    return R(0, 0, 320, 200, c[4]) + P('M160 -20L74 172h172z', c[2], 'opacity=".25"') + P('M0 158h320v42H0z', c[3], 'opacity=".55"') + `<ellipse cx="160" cy="168" rx="82" ry="13" fill="${c[2]}" opacity=".8"/>` + prop
      + each(4, i => fold(i*19, 19, 176 - i*3)) + `<g transform="translate(320 0) scale(-1 1)">${each(4, i => fold(i*19, 19, 176 - i*3))}</g>` + each(8, i => P(`M${i*40} 0h40v16q-20 22-40 0z`, i%2 ? c[1] : c[0])) + each(8, i => O(i*40, 17, 3.5, c[3]));
  },
  family(c, r){
    const cloud = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})" fill="${c[2]}" opacity=".9">${O(0,0,14,c[2])}${O(18,-8,18,c[2])}${O(38,0,14,c[2])}${R(0,0,38,14,c[2])}</g>`;
    const balloon = (x, y, s, a, b) => `<g transform="translate(${x} ${y}) scale(${s})">${P('M0-52a44 44 0 0 1 44 44q0 28-32 52h-24q-32-24-32-52a44 44 0 0 1 44-44z', a)}${P('M0-52q22 14 22 44q0 30-14 52h-16q-14-22-14-52q0-30 22-44z', b)}${L('M-10 46l3 14M10 46l-3 14', c[4], 2)}${R(-9, 60, 18, 13, c[4], 'rx="3"')}</g>`;
    return cloud(20 + r()*30, 44, 1) + cloud(236, 78 + r()*20, 1.1) + balloon(118 + r()*40, 78, 1.05, c[3], c[2]) + balloon(242 + r()*24, 52, .5, c[1], c[2]) + balloon(48, 112, .42, c[2], c[3]) + P('M0 172Q70 138 160 166T320 152V200H0z', c[1]) + P('M0 188Q120 160 320 184V200H0z', c[4]);
  },
  other(c, r){
    const a = r()*6.28, b = r()*6.28;
    return each(4, i => O(160, 100, 170 - i*34, i%2 ? c[0] : c[1], 'opacity=".55"')) + O(160, 100, 62, c[2]) + each(12, i => { const t = i*Math.PI/6; return L(`M${160+Math.cos(t)*50} ${100+Math.sin(t)*50}L${160+Math.cos(t)*55} ${100+Math.sin(t)*55}`, c[0], 3); }) + L(`M160 100L${160+Math.cos(a)*42} ${100+Math.sin(a)*42}`, c[4], 4) + L(`M160 100L${160+Math.cos(b)*27} ${100+Math.sin(b)*27}`, c[4], 6) + O(160, 100, 5, c[3]);
  }
};

export function cover(e, cat){
  const r = seeded(e.id); r();
  const sets = SETS[cat] || SETS.other, c = sets[r() * sets.length | 0];
  // clip ids must differ between two copies of one cover on a page
  const n = cover.n = (cover.n || 0) + 1;
  const art = (SCENES[cat] || SCENES.other)(c, r).replace(/(id="|url\(#)([ab]\d+)/g, `$1$2-${n}`).replace(/\d+\.\d{2,}/g, x => (+x).toFixed(1));
  return `<svg class="cover" viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${R(0, 0, 320, 200, c[0])}${art}</svg>`;
}

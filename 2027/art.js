// Рисованный мир: горы сфер, хребет года, четыре стража кварталов.
const ART = (() => {
  // Плавная кривая через все точки (Катмулл — Ром)
  const curve = pts => `M${pts[0].map(r1)}` + pts.slice(1).map((c, i) => { const a = pts[i], z = pts[i - 1] || a, n = pts[i + 2] || c; return `C${[a[0] + (c[0] - z[0]) / 6, a[1] + (c[1] - z[1]) / 6, c[0] - (n[0] - a[0]) / 6, c[1] - (n[1] - a[1]) / 6, c[0], c[1]].map(r1)}`; }).join('');
  const r1 = n => Math.round(n * 10) / 10;

  // Дерево: l от 1 до 10, корень в (0,0)
  const tree = (l, c = 'var(--c3)') => {
    const s = .5 + l * .075;
    return `<g transform="scale(${r1(s * 10) / 10})"><path d="M0 0v-22" stroke="#141414" stroke-width="3.5" stroke-linecap="round"/><path d="M0-70c7 0 10 6 11 12 9 4 14 12 13 22-1 13-11 21-24 21s-23-8-24-21c-1-10 4-18 13-22 1-6 4-12 11-12z" fill="${c}"/><path d="M0-70c7 0 10 6 11 12 9 4 14 12 13 22-1 13-11 21-24 21 14-14 14-40 0-55z" fill="#000" opacity=".16"/><path d="M-13-38q0-9 10-11 1 9-10 11z" fill="#fff" opacity=".45"/>${l >= 4 ? '<path d="M5-26q0-7 9-8 0 7-9 8z" fill="#fff" opacity=".28"/>' : ''}${l >= 7 ? '<circle cx="-9" cy="-27" r="3.4" fill="var(--sand)"/><circle cx="9" cy="-46" r="3.4" fill="var(--sand)"/>' : ''}${l >= 10 ? '<path d="M0-88l3 7 7 .6-5.400 4.600 1.700 7-6.300-3.800-6.300 3.800 1.700-7-5.400-4.600 7-.6z" fill="var(--sand)"/>' : ''}</g>`;
  };
  const bird = (x, y, s, o) => `<g transform="translate(${x} ${y}) scale(${s})" opacity="${o}"><g class="fly"><path d="M0 7c6-3 12-1 15 4 2-9 8-15 18-18 0 11-4 19-11 23-8 4-14-6-22-9z" fill="var(--sand)"/></g></g>`;
  const cloud = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 60C-8 22 26-2 56 12 70-20 124-22 138 14c30-10 56 14 50 46z" fill="url(#cl)"/></g>`;
  const climber = `<g class="bob"><circle r="15" cy="-13" fill="var(--c1)" opacity=".22"/><path d="M8-15L12 2" stroke="var(--sand)" stroke-width="1.800" stroke-linecap="round"/><rect x="-9" y="-19" width="7" height="12" rx="3" fill="var(--c2)"/><path d="M-3 0l1-8M4 0L2-8" stroke="#fff" stroke-width="3" stroke-linecap="round"/><path d="M-4-8q0-12 5-12t5 12z" fill="var(--c1)"/><circle cx="1.500" cy="-24" r="4.500" fill="var(--sand)"/><path d="M-3.500-25q1-5 5-5t5 5z" fill="var(--c5)"/></g>`;

  // Силуэты гор: левый и правый склон, x от -0.5 до 0.5, y от вершины 0 до подножия 1
  const SHAPES = [
    [[[-.5, 1], [-.33, .78], [-.24, .6], [-.17, .46], [-.1, .26], [-.05, .12], [0, 0]], [[0, 0], [.06, .13], [.11, .27], [.2, .44], [.28, .63], [.38, .82], [.5, 1]]],
    [[[-.5, 1], [-.37, .86], [-.27, .66], [-.21, .5], [-.11, .32], [-.06, .14], [.02, 0]], [[.02, 0], [.09, .1], [.12, .3], [.2, .47], [.26, .68], [.37, .86], [.5, 1]]],
    [[[-.5, 1], [-.4, .74], [-.31, .53], [-.23, .45], [-.14, .28], [-.06, .1], [0, 0]], [[0, 0], [.07, .15], [.14, .24], [.21, .42], [.32, .57], [.42, .8], [.5, 1]]],
  ];
  const edge = (a, y) => { const p = a[0][1] > a.at(-1)[1] ? a.slice().reverse() : a, i = Math.max(1, p.findIndex(q => q[1] >= y)), [u, v] = [p[i - 1], p[i]]; return u[0] + (v[0] - u[0]) * (y - u[1]) / (v[1] - u[1]); };
  const mix = (c, n, z = '#1b1b1b') => `color-mix(in srgb,${c} ${n}%,${z})`;
  // Гора целиком. Цвет заливает её снизу до места, куда дошёл альпинист (это делает climb)
  function mount(o) {
    const { x: cx, y: by, w, h, v = 0, c, id, big } = o, [L, R] = SHAPES[v % 3], X = p => cx + p * w, Y = q => by - h + q * h, P = a => a.map(([p, q]) => [X(p), Y(q)]);
    const body = curve(P(L)) + curve(P(R)).replace(/^M[^C]*/, '') + 'z', tx = L.at(-1)[0];
    const shade = curve(P([[tx, 0], [tx + .025, .2], [tx - .015, .38], [tx + .05, .56], [tx + .015, .76], [tx + .1, 1]])) + `H${X(.6)}V${Y(-.1)}H${X(tx)}z`;
    const zig = [[-.3, .2], [tx - .09, .24], [tx - .05, .17], [tx - .01, .27], [tx + .03, .19], [tx + .07, .27], [tx + .12, .2], [.3, .22]];
    const ys = big ? [.96, .87, .76, .65, .53, .42, .31, .21, .11, 0] : [.94, .8, .64, .48, .33, .18, 0], n = ys.length - 1;
    const route = curve(P(ys.map((q, i) => i === n ? [tx, 0] : [i ? (i % 2 ? edge(R, q) : edge(L, q)) * .6 + tx * .4 : edge(L, q) * .85, q])));
    return `<g id="${id}" data-r="${[X(-.62), Y(-.05), w * 1.24, by].map(r1)}"><defs><clipPath id="${id}c"><path d="${body}"/></clipPath><linearGradient id="${id}g" x2="0" y2="1"><stop stop-color="#626262"/><stop offset="1" stop-color="#343434"/></linearGradient><linearGradient id="${id}f" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${r1(by - h)}" y2="${by}"><stop style="stop-color:${mix(c, 78, '#fff')}"/><stop offset=".55" style="stop-color:${c}"/><stop offset="1" style="stop-color:${mix(c, 58)}"/></linearGradient></defs>
    <g clip-path="url(#${id}c)"><path d="${body}" fill="url(#${id}g)"/><path class="lit" d="" fill="url(#${id}f)"/><path d="${shade}" fill="#000" opacity=".22"/><path d="M${X(-.6)} ${Y(-.1)}H${X(.6)}V${Y(.2)}${zig.slice().reverse().map(([p, q]) => `L${r1(X(p))} ${r1(Y(q))}`).join('')}H${X(-.6)}z" fill="#f3eee4"/><path d="${shade}" fill="#000" opacity=".1"/></g>
    <path class="route" d="${route}" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="${big ? 2.4 : 1.4}" stroke-linecap="round" stroke-dasharray="${big ? '1 7' : '.5 4.5'}"/><path class="walked" d="${route}" fill="none" stroke="#fff" stroke-width="${big ? 4 : 2.4}" stroke-linecap="round"/>
    <g transform="translate(${r1(X(tx))} ${r1(Y(0))}) scale(${big ? 1.5 : .8})"><path d="M0 1v-25" stroke="#fff" stroke-width="2" stroke-linecap="round"/><path class="flag" d="M1-24q8-4 18 1-8 3-7 9-6-2-11 1z" fill="var(--sand)"/></g><g class="nodes"></g><g class="me">${climber}</g></g>`;
  }
  // Поставить альпиниста на долю пути p
  function climb(g, p, k = 1) {
    const r = g.querySelector('.route'), L = r.getTotalLength(), m = r.getPointAtLength(L * p), [x, , w, by] = g.dataset.r.split(',').map(Number), y = p >= 1 ? -50 : m.y, a = k * 3;
    g.querySelector('.walked').setAttribute('stroke-dasharray', `${p > .002 ? L * p : 0} ${L * 2}`); g.querySelector('.walked').style.opacity = p > .002 ? 1 : 0;
    g.querySelector('.lit').setAttribute('d', `M${x} ${y}` + Array.from({ length: 8 }, (_, i) => `q${w / 16} ${i % 2 ? a : -a} ${w / 8} 0`).join('') + `V${by + 4}H${x}z`);
    g.querySelector('.me').setAttribute('transform', `translate(${r1(m.x)} ${r1(m.y)}) scale(${k})`);
  }
  const at = (g, p) => { const r = g.querySelector('.route'); return r.getPointAtLength(r.getTotalLength() * p); };
  // Лагеря 2–9 и белая точка календаря на большой горе
  function camps(g, lvl, plan, c, names, k) {
    g.querySelector('.nodes').innerHTML = [2, 3, 4, 5, 6, 7, 8, 9].map(l => { const p = at(g, (l - 1) / 9), on = lvl >= l; return `<g transform="translate(${r1(p.x)} ${r1(p.y)}) scale(${k})" data-tip="${l}-й уровень: ${names[l - 1]}"><circle r="13" fill="${on ? '#fff' : '#2a2a2a'}" stroke="${on ? c : '#8d8d8d'}" stroke-width="2.500"/><text y="4.700" text-anchor="middle" fill="${on ? '#1b1b1b' : '#d2d2d2'}">${l}</text></g>`; }).join('') + (plan > .01 ? (p => `<g transform="translate(${r1(p.x)} ${r1(p.y)}) scale(${k})" data-tip="Здесь ты по календарю года"><circle r="13" fill="transparent"/><path d="M0-3l7-13H-7z" fill="var(--sand)" stroke="#1b1b1b" stroke-width="1.500"/></g>`)(at(g, plan)) : '');
  }
  const rnd = (i, k) => { const v = Math.sin((i + 1) * k) * 43758.5453; return v - Math.floor(v); };
  const stars = (W, H, n) => Array.from({ length: n }, (_, i) => `<circle cx="${rnd(i, 12.9898) * W | 0}" cy="${rnd(i, 78.233) * H | 0}" r="${i % 4 ? .9 : 1.5}" fill="#fff" opacity="${.25 + i % 3 * .15}"/>`).join('');
  const defs = `<defs><linearGradient id="cl" x2="0" y2="1"><stop stop-color="#343434"/><stop offset="1" stop-color="#232323"/></linearGradient></defs>`;
  const moon = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r * 1.7}" fill="var(--sand)" opacity=".07"/><circle cx="${x}" cy="${y}" r="${r * 1.3}" fill="var(--sand)" opacity=".1"/><circle cx="${x}" cy="${y}" r="${r}" fill="var(--sand)"/><circle cx="${x - r * .3}" cy="${y - r * .2}" r="${r * .2}" fill="#000" opacity=".08"/><circle cx="${x + r * .3}" cy="${y + r * .3}" r="${r * .28}" fill="#000" opacity=".07"/>`;
  const hill = (W, y, H, f, s) => `<path d="${curve(Array.from({ length: 7 }, (_, i) => [W * i / 6, y + Math.sin(i * 1.9 + s) * 7]))}V${H}H0z" fill="${f}"/>`;

  // Главный экран: хребет из всех сфер. cols гор в ряду, дальние ряды рисуются первыми
  function range({ W, H, cols, peaks }) {
    const rows = Math.ceil(peaks.length / cols), top = cols === 6 ? 90 : 62, ph = (H - top) / rows, cw = W / cols, pos = [];
    let out = `${defs}${stars(W, H * .4, W / 14)}${moon(W * (cols === 6 ? .9 : .84), cols === 6 ? 74 : 42, cols === 6 ? 34 : 20)}${cloud(W * .04, 40, .8)}${cols === 6 ? cloud(W * .42, 34, 1.1) : ''}${bird(W * .2, 46, .7, 1)}${bird(W * .32, 26, .5, .5)}`;
    for (let r = 0; r < rows; r++) {
      const by = top + ph * (r + 1) - 46, row = peaks.slice(r * cols, (r + 1) * cols), off = (W - row.length * cw) / 2;
      out += row.map((p, i) => { const n = r * cols + i, h = ph - (cols === 6 ? 52 : 74) + (cols === 6 ? [-60, 0, -36, -8, -70, -20][n % 6] : [0, -14, 4][n % 3]), x = off + cw * (i + .5); pos.push({ id: p.id, l: (off + cw * i) / W, t: (by - ph + 46) / H, w: cw / W, h: ph / H }); return mount({ x, y: by + 10, w: cw * (cols === 6 ? 1.22 : 1.14), h, v: n, c: p.c, id: 'pk' + n }); }).join('') + hill(W, by, H, ['#212121', '#242424', '#262626'][r + 3 - rows], r * 2);
    }
    return { pos, svg: `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Горы всех сфер жизни">${out}</svg>` };
  }

  // Предметы у подножия: у каждой сферы свой мир. Точка (0,0) на земле
  const win = (x, y) => `<rect x="${x}" y="${y}" width="5" height="6" rx="1" fill="var(--sand)"/>`;
  const PROPS = {
    city: c => `<rect x="-46" y="-52" width="28" height="52" rx="3" fill="#4b4b4b"/><rect x="-14" y="-78" width="30" height="78" rx="3" fill="${mix(c, 62)}"/><path d="M1-78v-14" stroke="#8a8a8a" stroke-width="2"/><rect x="20" y="-42" width="30" height="42" rx="3" fill="#585858"/>${win(-40, -44)}${win(-29, -30)}${win(-40, -18)}${win(-8, -68)}${win(4, -54)}${win(-8, -40)}${win(4, -26)}${win(26, -34)}${win(38, -20)}`,
    sport: c => `<path d="M-46 0v-58M46 0v-58" stroke="#d8d8d8" stroke-width="5" stroke-linecap="round"/><rect x="-52" y="-70" width="104" height="24" rx="6" fill="${c}"/>${Array.from({ length: 10 }, (_, i) => `<rect x="${-46 + i * 9.4}" y="${i % 2 ? -58 : -66}" width="9.4" height="8" fill="#fff" opacity=".85"/>`).join('')}<circle cx="16" cy="-9" r="9" fill="#d9ec55"/><path d="M9-15q7 5 3 14M24-13q-6 4-3 11" stroke="#fff" stroke-width="1.600" fill="none"/>`,
    camp: c => `<path d="M-50 0L-14-54 22 0z" fill="${c}"/><path d="M-14-54L22 0H-4z" fill="#000" opacity=".2"/><path d="M-26 0l12-26L-2 0z" fill="var(--sand)"/><path d="M34 0h28M38-5l20 6" stroke="#6b4a33" stroke-width="5" stroke-linecap="round"/><path class="fire" d="M48-6q-14-8-4-22 1 6 5 7 0-10 6-14 8 20 1 26-3 4-8 3z" fill="var(--c4)"/><path d="M48-6q-6-5-1-12 7 6 5 10-1 3-4 2z" fill="#fff" opacity=".7"/>`,
    gold: c => `<path d="M-40 0l-8-30 12-22 14 20-4 32z" fill="${mix(c, 80)}"/><path d="M-36-52l14 20-4 32h-8z" fill="#000" opacity=".18"/><path d="M-14 0l-8-48L-2-78l20 28L10 0z" fill="${c}"/><path d="M-2-78l20 28L10 0H-2z" fill="#000" opacity=".16"/><path d="M-14-44l12-24-4 26z" fill="#fff" opacity=".5"/><path d="M20 0l-2-26 12-16 14 18-6 24z" fill="${mix(c, 88, '#fff')}"/><path d="M30-42l14 18-6 24h-8z" fill="#000" opacity=".16"/>`,
    stage: c => `<path d="M-44-74L-20 0h46z" fill="var(--sand)" opacity=".22"/><path d="M44-74L-26 0h46z" fill="${c}" opacity=".3"/><rect x="-52" y="-10" width="104" height="10" rx="3" fill="#6a6a6a"/><path d="M0-10v-32" stroke="#e8e8e8" stroke-width="3.500"/><rect x="-6" y="-60" width="12" height="20" rx="6" fill="${c}"/><rect x="-54" y="-82" width="18" height="12" rx="3" fill="#8a8a8a" transform="rotate(20 -45 -76)"/><rect x="36" y="-82" width="18" height="12" rx="3" fill="#8a8a8a" transform="rotate(-20 45 -76)"/>`,
    torii: c => `<path d="M-34 0l4-62h9l-2 62zM34 0l-4-62h-9l2 62z" fill="${c}"/><path d="M-30-48h60v8h-60z" fill="${mix(c, 80)}"/><path d="M-5-62h10v14H-5z" fill="${mix(c, 80)}"/><path d="M-52-78q52 14 104 0l-4 16h-96z" fill="${c}"/><path d="M-52-78q52 14 104 0l-1.500 6q-51 13-101 0z" fill="#141414"/><path d="M-40 0h16v-6h-16zM24 0h16v-6H24z" fill="#6a6a6a"/>`,
    uni: c => `<path d="M-54 0v-34h108V0z" fill="#d9cfbf"/><path d="M-60-34h120l-8-12H-52z" fill="${c}"/><path d="M-14 0v-84h28V0z" fill="#e9e4da"/><path d="M0-84h14V0H0z" fill="#000" opacity=".12"/><path d="M-18-84h36L0-106z" fill="${c}"/><circle cy="-66" r="7" fill="var(--sand)"/><path d="M0-71v5l4 2" stroke="#141414" stroke-width="1.800" fill="none"/>${[-44, -28, 28, 44].map(x => `<path d="M${x - 5} 0v-16q5-8 10 0V0z" fill="#3a3a3a"/>`).join('')}<path d="M-6 0v-18q6-9 12 0V0z" fill="#3a3a3a"/>`,
    light: c => `<path d="M8-74L66-92v30z" fill="var(--sand)" opacity=".28"/><path d="M-16 0l6-62h20l6 62z" fill="#e9e4da"/><path d="M-14-20l2-16h24l2 16zM-10-56l.6-6h18.800l.6 6z" fill="${c}"/><path d="M0-62h10l6 62H0z" fill="#000" opacity=".13"/><rect x="-10" y="-80" width="20" height="18" rx="3" fill="var(--sand)"/><path d="M-14-80L0-94l14 14z" fill="${c}"/>`,
  };
  // Экран сферы: одна большая гора с десятью уровнями
  function peak({ W, H, c, v, art, lvl, label }) {
    const wide = W > 600, s = wide ? 1.25 : .82, g = H - (wide ? 44 : 34);
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}">${defs}<defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#1b1b1b"/><stop offset="1" style="stop-color:${mix(c, 30, '#262626')}"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#sky)"/>${stars(W, H * .5, W / 12)}${cloud(-W * .02, H * .24, 1)}${cloud(W * .7, H * .14, .9)}${wide ? moon(W * .87, H * .2, 26) : ''}
    ${mount({ x: W * .08, y: g + 10, w: W * .8, h: H * .4, v: v + 1, c, id: 'bg1' }).replace(/<path class="(route|walked)"[\s\S]*$/, '</g>').replace('<g id', '<g opacity=".35" id')}
    ${mount({ x: W * .96, y: g + 10, w: W * .7, h: H * .34, v: v + 2, c, id: 'bg2' }).replace(/<path class="(route|walked)"[\s\S]*$/, '</g>').replace('<g id', '<g opacity=".35" id')}
    ${mount({ x: W / 2, y: g + 12, w: Math.min(W * 1.12, H * 1.62), h: g - (wide ? 44 : 38), v, c, id: 'pk', big: 1 })}${bird(W * .12, H * .2, .9, 1)}${bird(W * .24, H * .11, .55, .5)}
    ${hill(W, g, H, '#262626', v)}${[.05, .93, ...(wide ? [.26, .74, .98] : [])].map((p, i) => `<g transform="translate(${W * p} ${g + 8}) scale(${s * (i % 2 ? .75 : .9)})">${tree(Math.min(10, lvl + i % 3), 'var(--c3)')}</g>`).join('')}<g transform="translate(${W * (wide ? .14 : .19)} ${g + 12}) scale(${s})">${(PROPS[art] || (() => ''))(c)}</g></svg>`;
  }
  // Значок нового уровня для поздравления
  const badge = (c, v, id = 'bd') => `<svg viewBox="0 0 300 190" aria-hidden="true">${stars(300, 90, 22)}${moon(238, 42, 15)}${mount({ x: 150, y: 184, w: 290, h: 146, v, c, id })}</svg>`;

  const eyes = (x, y, d, r, c = '#1c1c1c') => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/><circle cx="${x + d}" cy="${y}" r="${r}" fill="#fff"/><circle cx="${x + 2}" cy="${y + 2}" r="${r * .5}" fill="${c}"/><circle cx="${x + d - 2}" cy="${y + 2}" r="${r * .5}" fill="${c}"/>`;
  const flip = s => s + `<g transform="translate(320 0) scale(-1 1)">${s}</g>`;
  return { range, peak, mount, climb, camps, badge };
})();

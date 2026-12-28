// Рисованный мир: гора года, деревья сфер, четыре стража кварталов.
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
  const tent = on => `<path d="M-11 0L0-16 11 0z" fill="${on ? 'var(--c4)' : '#6a6a6a'}"/><path d="M0-16L11 0H3z" fill="#000" opacity=".22"/><path d="M-3 0l3-7 3 7z" fill="#1c1c1c"/>`;

  // o: {W,H,full,alt 0..1,plan 0..1,trees:[{id,name,lvl}],camps:[подписи],esc}
  function scene(o) {
    const { W, H, full } = o, mw = Math.min(W * 1.06, H * (full ? 1.25 : 2.1)), x = v => W / 2 + (v - .5) * mw, y = v => H * v, P = a => a.map(([p, q]) => [x(p), y(q)]);
    const top = .13, base = .93;
    const left = P([[-.12, base + .04], [.1, .8], [.2, .62], [.3, .5], [.385, .3], [.44, .2], [.5, top]]), right = P([[.5, top], [.555, .21], [.6, .33], [.7, .46], [.78, .63], [.92, .8], [1.12, base + .04]]);
    const mount = curve(left) + curve(right).replace(/^M[^C]*/, '') + 'z';
    const shade = curve(P([[.5, top], [.52, .28], [.485, .42], [.55, .58], [.52, .76], [.6, base + .04]])) + `L${x(1.12)} ${y(base + .04)}` + curve(P([[1.12, base + .04], [.92, .8], [.78, .63], [.7, .46], [.6, .33], [.555, .21], [.5, top]])).replace(/^M[^C]*/, '') + 'z';
    const snow = `M${x(.5)} ${y(top)}` + curve(P([[.5, top], [.44, .2], [.4, .275]])).replace(/^M[^C]*/, '') + curve(P([[.4, .275], [.435, .255], [.46, .31], [.495, .262], [.53, .325], [.56, .262], [.585, .285]])).replace(/^M[^C]*/, '') + curve(P([[.585, .285], [.555, .21], [.5, top]])).replace(/^M[^C]*/, '') + 'z';
    const route = curve(P([[.1, .9], [.32, .845], [.62, .8], [.72, .71], [.52, .655], [.33, .59], [.4, .505], [.57, .47], [.6, .39], [.47, .345], [.47, .27], [.51, .21], [.5, top]]));
    const ridge = (a, f) => `<path d="${curve(a.map(([p, q]) => [W * p, H * q]))}V${H}H0z" fill="${f}"/>`;
    const spots = full ? (W > 800 ? [.06, .2, .34, .67, .8, .94] : [.06, .19, .33, .75, .86, .97]) : [.07, .2, .33, .69, .81, .93], gy = p => H * (p < .5 ? .93 + .03 * Math.sin(p * 9) : .95 - .05 * Math.sin((p - .5) * 5));
    const k = full ? .8 : W > 800 ? .8 : .62;
    return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice" role="img" aria-label="Гора 2027: пройдено ${Math.round(o.alt * 100)} процентов подъёма">
    <defs><linearGradient id="cl" x2="0" y2="1"><stop stop-color="#2b2b2b"/><stop offset="1" stop-color="#1e1e1e"/></linearGradient><linearGradient id="mt" x2="0" y2="1"><stop stop-color="#5a5a5a"/><stop offset="1" stop-color="#2c2c2c"/></linearGradient><linearGradient id="fg" x2="0" y2="1"><stop stop-color="#303030"/><stop offset=".6" stop-color="#262626"/></linearGradient></defs>
    ${cloud(W * .01, H * .3, full ? .9 : .8)}${cloud(W * .66, H * .2, full ? 1 : .85)}${W > 800 ? cloud(W * .2, H * .16, 1) + cloud(W * .84, H * .4, 1.1) : ''}
    ${ridge([[0, .72], [.12, .6], [.26, .7], [.4, .78], [.62, .76], [.78, .62], [.9, .68], [1, .58]], '#232323')}
    <path d="${mount}" fill="url(#mt)"/><path d="${shade}" fill="#000" opacity=".2"/><path d="${snow}" fill="#e9e4da" opacity=".9"/>
    <path id="route" d="${route}" fill="none" stroke="#a3a3a3" stroke-width="${full ? 2.6 : 2}" stroke-linecap="round" stroke-dasharray="1 7"/><path id="walked" d="${route}" fill="none" stroke="var(--sand)" stroke-width="${full ? 4 : 3}" stroke-linecap="round"/>
    <g transform="translate(${x(.5)} ${y(top)})"><path d="M0 0v-24" stroke="#fff" stroke-width="2" stroke-linecap="round"/><path class="flag" d="M1-24q8-4 18 1-8 3-7 9-6-2-11 1z" fill="var(--c5)"/></g>
    <g id="camps"></g>${bird(W * .16, H * .2, full ? .9 : .7, 1)}${bird(W * .27, H * .12, .5, .55)}${bird(W * .78, H * .16, .45, .4)}
    ${ridge([[0, .93], [.15, .89], [.34, .93], [.52, .97], [.72, .95], [.88, .89], [1, .87]], 'url(#fg)')}
    ${o.trees.slice(0, 6).map((t, i) => `<g transform="translate(${r1(W * spots[i])} ${r1(gy(spots[i]))}) scale(${k})" data-tip="${o.esc(t.name)}: уровень ${t.lvl}">${tree(t.lvl)}</g>`).join('')}
    <g id="plan"></g><g id="me">${climber}</g></svg>`;
  }
  function place(root, o) {
    const r = root.querySelector('#route'), w = root.querySelector('#walked'); if (!r) return;
    const L = r.getTotalLength(), at = p => r.getPointAtLength(L * p), n = v => Math.round(v * 10) / 10, k = o.full ? 1 : .78;
    const a = Math.min(1, Math.max(0, o.alt)); w.setAttribute('stroke-dasharray', `${L * a} ${L}`); if (!a) w.setAttribute('opacity', 0);
    root.querySelector('#camps').innerHTML = [.25, .5, .75].map((p, i) => { const c = at(p); return `<g transform="translate(${n(c.x)} ${n(c.y)}) scale(${k})">${tent(a >= p)}${o.full ? `<text y="-23" text-anchor="middle">${o.camps[i]}</text>` : ''}</g>`; }).join('');
    const m = at(a), q = at(Math.min(1, Math.max(0, o.plan)));
    root.querySelector('#me').setAttribute('transform', `translate(${n(m.x)} ${n(m.y)}) scale(${k * 1.1})`);
    if (o.plan > .004) root.querySelector('#plan').innerHTML = `<g transform="translate(${n(q.x)} ${n(q.y)}) scale(${k})" data-tip="Здесь ты по календарю"><circle r="14" fill="transparent"/><circle r="5.500" fill="#1c1c1c" stroke="#fff" stroke-width="2"/></g>`;
  }

  const eyes = (x, y, d, r, c = '#1c1c1c') => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/><circle cx="${x + d}" cy="${y}" r="${r}" fill="#fff"/><circle cx="${x + 2}" cy="${y + 2}" r="${r * .5}" fill="${c}"/><circle cx="${x + d - 2}" cy="${y + 2}" r="${r * .5}" fill="${c}"/>`;
  const flip = s => s + `<g transform="translate(320 0) scale(-1 1)">${s}</g>`;
  const bosses = [
    // Йети
    flip(`<path d="M88 120q-44 10-46 66 0 18 18 18 14 0 16-18 2-24 24-34z" fill="#c3cad3"/><path d="M118 62Q92 54 96 26q16 18 36 20z" fill="var(--sand)"/>`) + `<path d="M76 212q-12-34 2-74 6-88 82-88t82 88q14 40 2 74-12 8-20-4-10 12-22 2-10 12-22 0-10 12-20 0-10 12-20 0-12 12-22 0-12 10-22-2-8 12-20 4z" fill="#e3e7ec"/><path d="M160 50q76 0 82 88 14 40 2 74-12 8-20-4-10 12-22 2-10 12-22 0-10 12-20 0 40-80 0-160z" fill="#000" opacity=".1"/><path d="M112 112q0-36 48-36t48 36q0 34-48 34t-48-34z" fill="var(--c1)"/>${eyes(142, 104, 36, 12)}<path d="M126 88l22 8M194 88l-22 8" stroke="#1c1c1c" stroke-width="5" stroke-linecap="round"/><path d="M140 126h40q-4 14-20 14t-20-14z" fill="#1c1c1c"/><path d="M146 126l5 8 5-8zM164 126l5 8 5-8z" fill="#fff"/>`,
    // Голем
    flip(`<rect x="38" y="92" width="44" height="54" rx="16" fill="#6d6d6d"/><rect x="30" y="146" width="50" height="50" rx="18" fill="#7d7d7d"/><rect x="104" y="180" width="46" height="34" rx="12" fill="#5c5c5c"/>`) + `<rect x="78" y="96" width="164" height="94" rx="28" fill="#858585"/><path d="M160 96h54q28 0 28 28v38q0 28-28 28h-54q20-50 0-94z" fill="#000" opacity=".15"/><rect x="104" y="30" width="112" height="74" rx="24" fill="#9a9a9a"/><path d="M104 56q0-26 26-26h60q26 0 26 24-14 10-24-2-12 16-26 2-14 14-28 0-14 16-34 2z" fill="var(--c3)"/><path d="M78 126q0-30 30-30h22q0 18-16 18-6 18-18 12-4 12-18 0z" fill="var(--c3)"/><rect x="122" y="70" width="24" height="10" rx="5" fill="var(--c4)"/><rect x="174" y="70" width="24" height="10" rx="5" fill="var(--c4)"/><path d="M142 92h36" stroke="#3a3a3a" stroke-width="5" stroke-linecap="round"/><path d="M150 130l12 14-10 10 14 18" stroke="var(--c4)" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
    // Грозовой орёл
    flip(`<path d="M126 110Q90 40 14 34q4 24 22 34-14 2-20-2 6 26 30 34-12 4-20 0 12 28 40 30-10 6-16 4 22 26 72 14z" fill="var(--c6)"/><path d="M126 110Q90 66 40 62q30 14 40 30-20-4-30-4 26 16 36 28-14 0-22-2 26 26 60 26z" fill="#000" opacity=".2"/><path d="M62 156l-18 26h14l-10 24 28-32H62l12-18z" fill="var(--c4)"/>`) + `<path d="M118 120q0-50 42-50t42 50q4 50-42 86-46-36-42-86z" fill="#7a62d6"/><path d="M136 140q0-22 24-22t24 22q0 30-24 48-24-18-24-48z" fill="#d9d0ff"/><path d="M116 72q0-46 44-46t44 46q0 34-44 34t-44-34z" fill="#efeaff"/><path d="M160 26l-10-18 16 8 8-10 4 22z" fill="#efeaff"/>${eyes(140, 66, 40, 11)}<path d="M122 50l26 10M198 50l-26 10" stroke="#3b2a80" stroke-width="6" stroke-linecap="round"/><path d="M148 78h24q0 14-12 24-12-10-12-24z" fill="var(--c4)"/>`,
    // Дракон вершины
    flip(`<path d="M112 130Q80 60 16 70q14 12 12 30 16-4 24 10-8 6-8 18 18-6 28 6-4 8-2 18 20-8 42-2z" fill="#b8432a"/><path d="M130 44q-18-6-20-34 20 8 34 26z" fill="var(--sand)"/><path d="M106 190q-16 22-32 22h54z" fill="#d9573a"/>`) + `<path d="M100 214q-10-104 60-104t60 104z" fill="var(--c2)"/><path d="M128 214q-6-74 32-74t32 74z" fill="var(--sand)"/><path d="M130 166h60M128 184h64M127 202h66" stroke="#c98d4a" stroke-width="3" opacity=".6"/><path d="M108 78q0-50 52-50t52 50q0 14-8 22 6 30-44 30t-44-30q-8-8-8-22z" fill="var(--c2)"/><path d="M160 28q52 0 52 50 0 14-8 22 6 30-44 30 34-50 0-102z" fill="#000" opacity=".12"/>${eyes(138, 72, 44, 13)}<path d="M120 54l26 8M200 54l-26 8" stroke="#7a2411" stroke-width="6" stroke-linecap="round"/><circle cx="148" cy="102" r="4" fill="#7a2411"/><circle cx="172" cy="102" r="4" fill="#7a2411"/><path d="M138 114q22 12 44 0" stroke="#7a2411" stroke-width="5" fill="none" stroke-linecap="round"/>`,
  ];
  const boss = q => `<svg viewBox="0 0 320 230" aria-hidden="true"><ellipse cx="160" cy="214" rx="140" ry="12" fill="#000" opacity=".25"/>${bosses[q - 1]}</svg>`;
  return { scene, place, boss, tree };
})();

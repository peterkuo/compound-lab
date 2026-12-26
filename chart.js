'use strict';

// Pure SVG interactive area/line chart with touch & mouse scrubbing (zero dependencies).
(function () {
  const SVG_NS = 'http://www.w3.org/2000/svg';

  function svgEl(tag, attrs, text) {
    const node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        node.setAttribute(k, String(v));
      }
    }
    if (text !== undefined) node.textContent = String(text);
    return node;
  }

  function createCompoundChart(container, tooltipEl) {
    let lastPayload = null;
    let activeYear = null;
    let geom = { left: 60, right: 16, top: 18, bottom: 32, width: 640, height: 280, maxYear: 20 };

    function render(payload) {
      lastPayload = payload;
      const {
        seriesA,
        seriesB,
        compare,
        mode,
        currency,
        labels
      } = payload;

      const isReal = mode === 'real';
      const maxYear = Math.max(1, seriesA.length - 1);
      const cw = Math.max(280, Math.round(container.clientWidth || 640));
      const ch = cw < 480 ? 238 : 296;
      const left = cw < 480 ? 66 : 74;
      const right = 18;
      const top = 16;
      const bottom = 30;
      const plotW = cw - left - right;
      const plotH = ch - top - bottom;

      let rawMax = 0;
      for (let i = 0; i < seriesA.length; i++) {
        const a = seriesA[i];
        rawMax = Math.max(rawMax, a.nominalBalance, a.realBalance, a.nominalPrincipal);
        if (compare && seriesB[i]) {
          const b = seriesB[i];
          rawMax = Math.max(rawMax, b.nominalBalance, b.realBalance);
        }
      }
      // In real mode keep nominal reference in scale so inflation gap is visually truthful.
      // In nominal mode use nominal values. Both share the same max scale per current view cleanly:
      if (!isReal) {
        rawMax = 0;
        for (let i = 0; i < seriesA.length; i++) {
          rawMax = Math.max(rawMax, seriesA[i].nominalBalance);
          if (compare && seriesB[i]) rawMax = Math.max(rawMax, seriesB[i].nominalBalance);
        }
      }
      const yMax = niceAxisMax(rawMax);
      const xOf = y => left + (y / maxYear) * plotW;
      const yOf = v => top + plotH - (Math.max(0, v) / yMax) * plotH;

      geom = { left, right, top, bottom, width: cw, height: ch, plotW, plotH, maxYear, yMax, xOf, yOf };

      const svg = svgEl('svg', {
        viewBox: `0 0 ${cw} ${ch}`,
        width: cw,
        height: ch,
        class: 'chart-svg',
        role: 'img',
        'aria-label': labels.chartAria
      });

      const defs = svgEl('defs');
      const gradA = svgEl('linearGradient', { id: 'gradPlanA', x1: '0', y1: '0', x2: '0', y2: '1' });
      gradA.append(
        svgEl('stop', { offset: '0%', 'stop-color': '#2d5a46', 'stop-opacity': '0.24' }),
        svgEl('stop', { offset: '100%', 'stop-color': '#2d5a46', 'stop-opacity': '0.02' })
      );
      defs.append(gradA);
      svg.append(defs);

      // Horizontal gridlines & Y axis labels
      const ticks = 4;
      for (let t = 0; t <= ticks; t++) {
        const val = (yMax / ticks) * t;
        const py = yOf(val);
        svg.append(svgEl('line', {
          x1: left, y1: py.toFixed(1), x2: left + plotW, y2: py.toFixed(1),
          stroke: t === 0 ? '#b7b9ae' : '#e3e2d8',
          'stroke-width': t === 0 ? '1.2' : '1'
        }));
        const label = svgEl('text', {
          x: left - 8, y: (py + 4).toFixed(1),
          'text-anchor': 'end',
          class: 'chart-tick',
          dir: 'ltr'
        }, formatMoney(val, currency, true));
        svg.append(label);
      }

      // X axis ticks
      const targetSteps = cw < 460 ? 4 : 6;
      const rawStep = Math.max(1, Math.ceil(maxYear / targetSteps));
      const xYears = new Set([0, maxYear]);
      for (let y = rawStep; y < maxYear; y += rawStep) {
        if (maxYear - y >= rawStep * 0.45) xYears.add(y);
      }
      for (const y of [...xYears].sort((a, b) => a - b)) {
        const px = xOf(y);
        svg.append(svgEl('text', {
          x: px.toFixed(1),
          y: ch - 8,
          'text-anchor': y === 0 ? 'start' : y === maxYear ? 'end' : 'middle',
          class: 'chart-tick',
          dir: 'ltr'
        }, `${y}${labels.yrShort}`));
      }

      const valA = pt => isReal ? pt.realBalance : pt.nominalBalance;
      const valP = pt => isReal ? pt.realPrincipal : pt.nominalPrincipal;

      // Area under Plan A
      const areaPts = [`M ${xOf(0).toFixed(1)} ${yOf(0).toFixed(1)}`];
      for (const pt of seriesA) areaPts.push(`L ${xOf(pt.year).toFixed(1)} ${yOf(valA(pt)).toFixed(1)}`);
      areaPts.push(`L ${xOf(maxYear).toFixed(1)} ${yOf(0).toFixed(1)} Z`);
      svg.append(svgEl('path', { d: areaPts.join(' '), fill: 'url(#gradPlanA)' }));

      // In real mode, draw faint nominal reference for Plan A so inflation erosion stands out clearly.
      if (isReal) {
        const nomPath = seriesA.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${xOf(pt.year).toFixed(1)} ${yOf(pt.nominalBalance).toFixed(1)}`).join(' ');
        svg.append(svgEl('path', {
          d: nomPath,
          fill: 'none',
          stroke: '#2d5a46',
          'stroke-opacity': '0.32',
          'stroke-width': '1.6',
          'stroke-dasharray': '4 4'
        }));
      }

      // Contributed Principal line
      const prinPath = seriesA.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${xOf(pt.year).toFixed(1)} ${yOf(valP(pt)).toFixed(1)}`).join(' ');
      svg.append(svgEl('path', {
        d: prinPath,
        fill: 'none',
        stroke: '#7e847c',
        'stroke-width': '1.8',
        'stroke-dasharray': '6 4'
      }));

      // Plan B comparison line
      if (compare && seriesB.length === seriesA.length) {
        const pathB = seriesB.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${xOf(pt.year).toFixed(1)} ${yOf(valA(pt)).toFixed(1)}`).join(' ');
        svg.append(svgEl('path', {
          d: pathB,
          fill: 'none',
          stroke: '#b35d2e',
          'stroke-width': '2.4',
          'stroke-linejoin': 'round',
          'stroke-linecap': 'round'
        }));
      }

      // Plan A primary curve
      const pathA = seriesA.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${xOf(pt.year).toFixed(1)} ${yOf(valA(pt)).toFixed(1)}`).join(' ');
      svg.append(svgEl('path', {
        d: pathA,
        fill: 'none',
        stroke: '#2d5a46',
        'stroke-width': '2.8',
        'stroke-linejoin': 'round',
        'stroke-linecap': 'round'
      }));

      // Interactive hover / scrub layer
      const cursorGroup = svgEl('g', { class: 'chart-cursor', visibility: 'hidden' });
      const guideLine = svgEl('line', {
        x1: 0, y1: top, x2: 0, y2: top + plotH,
        stroke: '#2c382f', 'stroke-opacity': '0.35', 'stroke-width': '1', 'stroke-dasharray': '3 3'
      });
      const dotA = svgEl('circle', { r: 5, fill: '#2d5a46', stroke: '#fffef9', 'stroke-width': 2 });
      const dotB = svgEl('circle', { r: 4.5, fill: '#b35d2e', stroke: '#fffef9', 'stroke-width': 2 });
      if (!compare) dotB.style.display = 'none';
      const dotP = svgEl('circle', { r: 3.5, fill: '#7e847c', stroke: '#fffef9', 'stroke-width': 1.5 });
      cursorGroup.append(guideLine, dotP, dotB, dotA);
      svg.append(cursorGroup);

      const hit = svgEl('rect', {
        x: left, y: top, width: plotW, height: plotH,
        fill: 'transparent', class: 'chart-hit'
      });
      svg.append(hit);

      container.replaceChildren(svg);

      const applyYear = year => {
        if (year === null || year === undefined) {
          cursorGroup.setAttribute('visibility', 'hidden');
          tooltipEl.hidden = true;
          activeYear = null;
          return;
        }
        const y = Math.max(0, Math.min(maxYear, Math.round(year)));
        activeYear = y;
        const a = seriesA[y];
        const b = compare ? seriesB[y] : null;
        const px = xOf(y);
        guideLine.setAttribute('x1', px.toFixed(1));
        guideLine.setAttribute('x2', px.toFixed(1));
        dotA.setAttribute('cx', px.toFixed(1));
        dotA.setAttribute('cy', yOf(valA(a)).toFixed(1));
        dotP.setAttribute('cx', px.toFixed(1));
        dotP.setAttribute('cy', yOf(valP(a)).toFixed(1));
        if (b) {
          dotB.style.display = '';
          dotB.setAttribute('cx', px.toFixed(1));
          dotB.setAttribute('cy', yOf(valA(b)).toFixed(1));
        } else {
          dotB.style.display = 'none';
        }
        cursorGroup.setAttribute('visibility', 'visible');

        const rows = [];
        rows.push({ cls: 'tt-head', label: labels.yearLabel.replace('{n}', String(y)), value: '' });
        rows.push({ cls: 'tt-a', label: labels.planA, value: formatMoney(valA(a), currency) });
        rows.push({ cls: 'tt-p', label: labels.principal, value: formatMoney(valP(a), currency) });
        if (isReal) {
          rows.push({ cls: 'tt-sub', label: labels.nominalRef, value: formatMoney(a.nominalBalance, currency) });
        }
        if (b) {
          const diff = valA(b) - valA(a);
          rows.push({ cls: 'tt-b', label: labels.planB, value: formatMoney(valA(b), currency) });
          rows.push({ cls: 'tt-diff', label: labels.diff, value: (diff >= 0 ? '+' : '') + formatMoney(diff, currency) });
        }

        tooltipEl.replaceChildren();
        for (const r of rows) {
          const line = document.createElement('div');
          line.className = 'tt-row ' + r.cls;
          const l = document.createElement('span');
          l.textContent = r.label;
          line.append(l);
          if (r.value) {
            const v = document.createElement('strong');
            v.dir = 'ltr';
            v.textContent = r.value;
            line.append(v);
          }
          tooltipEl.append(line);
        }
        tooltipEl.hidden = false;
        const tipW = tooltipEl.offsetWidth || 180;
        const desired = px > cw * 0.62 ? px - tipW - 14 : px + 14;
        const clampedX = Math.max(8, Math.min(cw - tipW - 8, desired));
        tooltipEl.style.left = Math.round(clampedX) + 'px';
        tooltipEl.style.top = '10px';
      };

      const yearFromPointer = event => {
        const rect = svg.getBoundingClientRect();
        const relX = event.clientX - rect.left;
        const scaleX = rect.width ? cw / rect.width : 1;
        const x = relX * scaleX;
        return Math.round(((x - left) / plotW) * maxYear);
      };

      hit.addEventListener('pointerdown', e => {
        hit.setPointerCapture?.(e.pointerId);
        applyYear(yearFromPointer(e));
      });
      hit.addEventListener('pointermove', e => {
        applyYear(yearFromPointer(e));
      });
      hit.addEventListener('pointerleave', () => applyYear(null));
      hit.addEventListener('pointercancel', () => applyYear(null));

      if (activeYear !== null) applyYear(Math.min(activeYear, maxYear));
    }

    function clearHover() {
      activeYear = null;
      tooltipEl.hidden = true;
      const cursor = container.querySelector('.chart-cursor');
      if (cursor) cursor.setAttribute('visibility', 'hidden');
    }

    function rerender() {
      if (lastPayload) render(lastPayload);
    }

    return { render, rerender, clearHover };
  }

  window.createCompoundChart = createCompoundChart;
})();

/**
 * Interactive SVG Dots & Boxes Board Renderer.
 */
const DotBoard = (() => {
  const SVG_NS = 'http://www.w3.org/2000/svg';

  function el(tag, attrs = {}) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      node.setAttribute(k, v);
    }
    return node;
  }

  function render(container, state, { isPaused, isBusy, onEdgeClick }) {
    container.innerHTML = '';
    if (!state) return;

    const dots = state.dots;
    const boxesPerSide = dots - 1;
    const padding = dots >= 10 ? 24 : 32;
    const cellSize = dots <= 5 ? 92 : dots <= 7 ? 74 : dots <= 9 ? 60 : 48;
    const boardSpan = boxesPerSide * cellSize;
    const viewSize = boardSpan + padding * 2;

    const dotRadius = dots >= 10 ? 4.2 : dots >= 7 ? 5.2 : 6.4;
    const edgeWidth = dots >= 10 ? 4.2 : dots >= 7 ? 5 : 6;
    const hitWidth = Math.max(18, cellSize * 0.36);

    const svg = el('svg', {
      viewBox: `0 0 ${viewSize} ${viewSize}`,
      class: 'game-svg',
      role: 'grid',
      'aria-label': `${dots} by ${dots} Dots and Boxes board`,
    });

    const canInteract = !state.game_over && !isPaused && !isBusy && (state.mode === 'pvp' || state.current_player === 1);
    const hoverClass = state.current_player === 1 ? 'hover-p1' : 'hover-p2';

    // 1. Render completed boxes underneath edges
    for (let r = 0; r < boxesPerSide; r++) {
      for (let c = 0; c < boxesPerSide; c++) {
        const owner = state.boxes[r][c];
        if (owner !== 0) {
          const x = padding + c * cellSize;
          const y = padding + r * cellSize;
          const inset = Math.max(4, cellSize * 0.1);
          const isP1 = owner === 1;
          const isAi = owner === 2 && state.mode === 'ai';

          const fill = isP1
            ? 'rgba(0, 212, 255, 0.16)'
            : isAi
              ? 'rgba(168, 85, 247, 0.18)'
              : 'rgba(244, 63, 94, 0.18)';
          const stroke = isP1
            ? 'rgba(0, 212, 255, 0.4)'
            : isAi
              ? 'rgba(217, 70, 239, 0.45)'
              : 'rgba(244, 63, 94, 0.45)';
          const textColor = isP1 ? '#00d4ff' : isAi ? '#d946ef' : '#f43f5e';
          const label = isP1 ? 'P1' : isAi ? 'AI' : 'P2';

          const rect = el('rect', {
            x: x + inset,
            y: y + inset,
            width: cellSize - inset * 2,
            height: cellSize - inset * 2,
            rx: Math.max(5, cellSize * 0.12),
            fill,
            stroke,
            'stroke-width': '1.2',
            class: 'box-fill',
          });
          svg.appendChild(rect);

          const txt = el('text', {
            x: x + cellSize / 2,
            y: y + cellSize / 2 + (cellSize * 0.11),
            'text-anchor': 'middle',
            fill: textColor,
            'font-family': 'Orbitron, sans-serif',
            'font-weight': '700',
            'font-size': Math.max(10, cellSize * 0.28),
          });
          txt.textContent = label;
          svg.appendChild(txt);
        }
      }
    }

    // Helper to draw an edge
    function drawEdge(type, r, c, x1, y1, x2, y2, owner) {
      const group = el('g', {
        class: owner === 0 && canInteract ? 'edge-group available' : 'edge-group',
      });

      let claimedClass = '';
      if (owner === 1) claimedClass = 'edge-claimed-p1';
      else if (owner === 2) claimedClass = state.mode === 'ai' ? 'edge-claimed-ai' : 'edge-claimed-p2';

      const line = el('line', {
        x1,
        y1,
        x2,
        y2,
        stroke: owner === 0 ? 'rgba(148, 163, 184, 0.2)' : '',
        'stroke-width': owner === 0 ? Math.max(2.5, edgeWidth * 0.65) : edgeWidth,
        'stroke-linecap': 'round',
        class: `edge-line ${claimedClass} ${owner === 0 ? hoverClass : ''}`,
      });
      group.appendChild(line);

      if (owner === 0) {
        const hit = el('line', {
          x1,
          y1,
          x2,
          y2,
          stroke: 'transparent',
          'stroke-width': hitWidth,
          'stroke-linecap': 'round',
          class: canInteract ? 'edge-hit' : '',
        });
        if (canInteract) {
          hit.addEventListener('click', () => onEdgeClick(type, r, c));
        }
        group.appendChild(hit);
      }

      svg.appendChild(group);
    }

    // 2. Horizontal edges
    for (let r = 0; r < dots; r++) {
      for (let c = 0; c < boxesPerSide; c++) {
        const x1 = padding + c * cellSize;
        const y = padding + r * cellSize;
        drawEdge('H', r, c, x1, y, x1 + cellSize, y, state.h_edges[r][c]);
      }
    }

    // 3. Vertical edges
    for (let r = 0; r < boxesPerSide; r++) {
      for (let c = 0; c < dots; c++) {
        const x = padding + c * cellSize;
        const y1 = padding + r * cellSize;
        drawEdge('V', r, c, x, y1, x, y1 + cellSize, state.v_edges[r][c]);
      }
    }

    // 4. Glowing Dots on top
    const dotsGroup = el('g', { fill: '#f8fafc' });
    for (let r = 0; r < dots; r++) {
      for (let c = 0; c < dots; c++) {
        const cx = padding + c * cellSize;
        const cy = padding + r * cellSize;
        const circle = el('circle', {
          cx,
          cy,
          r: dotRadius,
          style: 'filter: drop-shadow(0 0 5px rgba(255,255,255,0.75));',
        });
        dotsGroup.appendChild(circle);
      }
    }
    svg.appendChild(dotsGroup);

    container.appendChild(svg);
  }

  return { render };
})();

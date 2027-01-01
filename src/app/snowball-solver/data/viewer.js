import { bindDataGuide } from './data-guide.js';
import { createThrows } from './throws.js';
import { createAtlas } from './atlas.js';
import { playable } from './challenge.js';
import { createHeatmaps } from './heatmaps.js';
import { silhouette } from './silhouette.js';
import { markup } from './markup.js';
import { DATA_VERSION } from './feeds';
import { createReplays, drawByThrow, drawCal, drawLive } from './stats-charts.js';
import { drawSolverNotes } from './solver-about.js';
import { solverIcon } from './solver-identity.js';
import { solverLink } from './solver-notes.js';
import { liveBoards } from './solver-stats.js';
import { dark, unpack, shapeTiming, highlights, coordinate } from './stats.js';
import { count, esc, fmt, pct } from './text.js';

const W = 11;
const H = 6;
const NAME = {
  candle: 'Candle',
  candy_cane: 'Candy cane',
  cookie: 'Cookie',
  large_gift: 'Large gift',
  scarf: 'Scarf',
  small_gift: 'Small gift',
  star: 'Star',
  holiday_tree: 'Tree',
  wreath: 'Wreath',
  yule_log: 'Yule log',
  magical_hat: 'Hat',
};
const COL = {
  candle: '#e0892b',
  candy_cane: '#ff5866',
  cookie: '#e5a86b',
  large_gift: '#bb8cff',
  scarf: '#43d9d1',
  small_gift: '#ff89c4',
  star: '#ffdc4f',
  holiday_tree: '#57cd83',
  wreath: '#a9d354',
  yule_log: '#cf8364',
  magical_hat: '#6aabff',
};
export function mountViewer(root) {
  root.innerHTML = markup;
  const controller = new AbortController();
  const { signal } = controller;
  const $ = (id) => id && root.querySelector('#' + CSS.escape(id));

  const applyTheme = () => {
    root.toggleAttribute('data-dark', dark());
    for (const section of root.querySelectorAll('.heatmap, #watch, #shapes')) {
      section.dispatchEvent(new Event('themechange'));
    }
  };
  applyTheme();
  const observer = new MutationObserver(applyTheme);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme, { signal });
  const shortDay = (day) =>
    new Date(day + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // The summary every tab starts from, then the boards themselves, which only Boards and Shapes load.
  let S;
  let D;
  let B;
  let IDX;
  let statsType = 'all';
  const SPEEDS = [1, 2, 4];
  let speed = 1;
  try {
    const saved = JSON.parse(localStorage.getItem('snowball-data-3') || '{}');
    if (['regular', 'deluxe'].includes(saved.type)) statsType = saved.type;
    if (SPEEDS.includes(saved.speed)) speed = saved.speed;
  } catch {
    // Private windows can refuse storage.
  }
  function save() {
    try {
      localStorage.setItem('snowball-data-3', JSON.stringify({ type: statsType, speed }));
    } catch {
      // The current view still works without storage.
    }
  }

  // The board as the hunter saw it before throw `at`, in the solvers' format.
  const stateAt = (b, at) => {
    const hit = new Set();
    const miss = new Set();
    for (let j = 0; j < at; j++) (b.r[j] === 'm' ? miss : hit).add(IDX[b.t[j]]);
    const done = new Set();
    for (const ch of new Set(b.l.replace(/\./g, ''))) {
      if ([...b.l].every((c, t) => c !== ch || hit.has(t))) done.add(ch);
    }
    const tiles = [...b.l].map((ch, t) => (miss.has(t) ? 'm' : !hit.has(t) ? '.' : done.has(ch) ? 'c' : 'h')).join('');
    const shapes = D.sets[b.s];
    const remaining = shapes.filter((type) => !done.has(D.alphabet[D.shapes.indexOf(type)]));
    return { hit, miss, done, board: { width: W, height: H, shapes, remaining, tiles } };
  };

  // Watch a real game.
  const game = (() => {
    let cur = 0;
    let step = 0;
    let timer = null;

    // Where each solver, and tsitu's userscript, would throw on each of the hunter's boards. They
    // run in a Web Worker as soon as a game opens, and each board's answers are kept.
    const SUGGEST = ['prior-1', 'planner-1', 'beta-1', 'uniform-2', 'userscript'];
    const answers = new WeakMap();

    let worker = null;
    signal.addEventListener('abort', () => {
      worker?.terminate();
      clearInterval(timer);
    });
    let failed = false;
    let sentKnown = null;
    let nextId = 0;
    let scoreTable = '';
    const knownCache = new Map();

    // Layouts the solvers could have learned from: finished boards with the same shapes from earlier days.
    const knownFor = (b) => {
      const key = `${b.s}:${b.d}`;
      if (!knownCache.has(key)) {
        const seen = new Map();
        for (const o of B) {
          if (o.s !== b.s || (o.finished ?? D.days[o.d]) >= D.days[b.d] || !o.l || seen.has(o.l)) continue;
          const cells = {};
          [...o.l].forEach((ch, t) => {
            if (ch === '.') return;
            const type = D.shapes[IDX[ch]];
            (cells[type] ||= []).push(t);
          });
          seen.set(o.l, { cells, key: o.l });
          if (seen.size >= 5000) break;
        }
        knownCache.set(key, [...seen.values()]);
      }
      return { key, layouts: knownCache.get(key) };
    };

    // The first throw still missing an answer, in game order.
    const nextToAsk = (b) => {
      const have = answers.get(b);
      for (let at = 0; at < b.t.length; at++) {
        const missing = SUGGEST.filter((a) => !(a in (have?.get(at) || {})));
        if (missing.length) return { at, missing };
      }
      return null;
    };

    // One request at a time. Opening another game replaces it, and the worker drops the old one.
    let inflight = null;
    const ask = (b) => {
      if (failed || inflight?.b === b) return;
      const want = nextToAsk(b);
      if (!want) return;
      if (!worker) {
        try {
          worker = new Worker(new URL('../../../data/generated/snowball-solver.worker.js', import.meta.url));
        } catch {
          failed = true;
          return;
        }
        worker.addEventListener('error', () => {
          failed = true;
          inflight = null;
          scores();
        });
        worker.addEventListener('message', ({ data }) => {
          const req = inflight?.id === data.id ? inflight : null;
          if (!req) return;
          if (!answers.has(req.b)) answers.set(req.b, new Map());
          const byStep = answers.get(req.b);
          byStep.set(req.at, { ...byStep.get(req.at), [data.algorithm]: data.result });
          if (++req.got >= req.count) inflight = null;
          scores();
        });
      }
      const known = knownFor(b);
      const id = ++nextId;

      inflight = { id, b, at: want.at, got: 0, count: want.missing.length };
      const message = {
        id,
        board: stateAt(b, want.at).board,
        algorithms: want.missing,
        knownKey: known.key,
        ...(sentKnown !== known.key && { known: known.layouts }),
      };
      // A Web Worker's postMessage takes no target origin.
      // oxlint-disable-next-line unicorn/require-post-message-target-origin
      worker.postMessage(message);
      sentKnown = known.key;
    };

    // How each solver's picks would have done on the hunter's boards over the whole game. A tie
    // counts as a share of a throw for each tied tile.
    const drawScores = (b) => {
      const total = b.t.length;
      const hunterHits = [...b.r].filter((r) => r !== 'm').length;
      const busy = !failed && Boolean(nextToAsk(b));
      const cell = (v, n) => (busy ? '…' : n ? pct(v, n, 0) : '–');
      let least = total;
      const rows = SUGGEST.map((a) => {
        let n = 0;
        let same = 0;
        let hits = 0;
        for (let j = 0; j < total; j++) {
          const r = answers.get(b)?.get(j)?.[a];
          if (!r?.best?.length) continue;
          n++;
          same += r.best.includes(IDX[b.t[j]]) ? 1 : 0;
          hits += r.best.filter((t) => b.l[t] !== '.').length / r.best.length;
        }
        least = Math.min(least, n);
        return `<tr><th scope="row">${solverLink(a, solverIcon(a) + ('userscript' === a ? 'Userscript' : esc(a)))}</th><td class="n">${cell(same, n)}</td><td class="n">${cell(hits, n)}</td></tr>`;
      });
      const html =
        `<thead><tr><th scope="col">Solver</th><th class="n" scope="col">Same tile as the hunter</th><th class="n" scope="col">Would have hit</th></tr></thead>` +
        `<tbody>${rows.join('')}<tr><th scope="row"><span class="noIcon"></span>The hunter</th><td class="n"></td><td class="n">${pct(hunterHits, total, 0)}</td></tr></tbody>`;
      // Answers come in a throw at a time, so only touch the table when it changes.
      if (html !== scoreTable) $('gScore').innerHTML = scoreTable = html;
      $('scores').setAttribute('aria-busy', busy);
      $('gChecked').textContent = failed
        ? 'The solvers didn’t load.'
        : busy
          ? `Checking throw ${least + 1} of ${total}…`
          : least < total
            ? 'Some solvers couldn’t read every throw.'
            : '';
    };
    const scores = () => {
      if ($('watch').hidden || $('replay').hidden || !gs?.length) return;
      const b = gs[cur];
      ask(b);
      drawScores(b);
    };

    let gs;
    let shown = null;
    let cells = [];
    let marks = [];
    const stop = () => {
      clearInterval(timer);
      timer = null;
      $('gPlay').textContent = 'Play';
    };

    // Build a game's board, throw strip and shape list once. draw() only changes classes after that,
    // so tiles can ease from one state to the next.
    const mount = (b) => {
      shown = b;
      const color = (t) => (b.l[t] === '.' ? '' : ` style="--c:${COL[D.shapes[IDX[b.l[t]]]]}"`);
      $('game').innerHTML =
        '<span></span>' +
        Array.from({ length: W }, (_, i) => `<span class="ax">${i + 1}</span>`).join('') +
        Array.from(
          b.l,
          (_, t) => (t % W ? '' : `<span class="ax">${coordinate(t)[0]}</span>`) + `<i${color(t)}></i>`,
        ).join('');
      cells = [...$('game').querySelectorAll('i')];
      $('gStrip').innerHTML = Array.from(b.t, (c) => `<i${color(IDX[c])}></i>`).join('');
      marks = [...$('gStrip').children];
      $('gTally').innerHTML = D.sets[b.s]
        .map(
          (type) =>
            `<li style="--shape:${COL[type]}">${silhouette(type)}<span><b>${esc(NAME[type] || type)}</b><small></small></span></li>`,
        )
        .join('');
      $('gTitle').textContent = `${b.u ? 'Deluxe' : 'Regular'} board from ${shortDay(D.days[b.d])}`;
      const name = D.solvers[b.a];
      $('gInfo').innerHTML = name
        ? `Solver: ${solverLink(name, solverIcon(name) + esc(name))}`
        : 'We don’t know the solver.';
      $('gStep').max = b.t.length;
    };

    const describe = (b, { hit, done }) => {
      const total = b.t.length;
      if (!step) return `${total} throws to clear this one.`;
      if (step >= total) return `Cleared in ${total} throws with ${count(total - hit.size, 'miss', 'misses')}.`;
      const ch = b.l[IDX[b.t[step - 1]]];
      if (ch === '.') return `Throw ${step} of ${total} missed.`;
      return `Throw ${step} of ${total} ${done.has(ch) ? 'finished' : 'hit'} the ${shape(ch).name}.`;
    };

    const draw = () => {
      if ($('watch').hidden || $('replay').hidden || !gs) return;
      $('player').hidden = !gs.length;
      if (!gs.length) return;
      const b = gs[cur];
      if (shown !== b) {
        mount(b);
        scores();
      }
      step = Math.min(step, b.t.length);
      const state = stateAt(b, step);
      const { hit, miss, done } = state;
      const lastTile = step ? IDX[b.t[step - 1]] : -1;
      const peek = $('gShapes').checked;
      for (const [t, el] of cells.entries()) {
        const ch = b.l[t];
        const look = hit.has(t)
          ? done.has(ch)
            ? 'hit done'
            : 'hit'
          : miss.has(t)
            ? 'miss'
            : peek && ch !== '.'
              ? 'peek'
              : '';
        const name = look + (t === lastTile ? ' last' : '');
        if (el.className !== name) el.className = name;
      }
      for (const [i, el] of marks.entries()) el.className = (b.r[i] === 'm' ? 'miss' : '') + (i < step ? ' on' : '');
      for (const [i, type] of D.sets[b.s].entries()) {
        const ch = D.alphabet[D.shapes.indexOf(type)];
        const size = [...b.l].filter((c) => c === ch).length;
        const found = [...hit].filter((t) => b.l[t] === ch).length;
        const item = $('gTally').children[i];
        item.classList.toggle('done', done.has(ch));
        item.querySelector('small').textContent = `${found} of ${size} tiles`;
      }
      const text = describe(b, state);
      $('gStepInfo').textContent = text;
      $('gStep').value = step;
      $('gStep').setAttribute('aria-valuetext', text);
    };

    const go = (to) => {
      stop();
      step = Math.max(0, to);
      draw();
    };
    const play = () => {
      if (step >= gs[cur].t.length) step = 0;
      $('gPlay').textContent = 'Pause';
      draw();
      timer = setInterval(
        () => {
          step++;
          draw();
          if (step >= gs[cur].t.length) stop();
        },
        (reduced ? 700 : 360) / speed,
      );
    };
    function selectGame(index, at = 0) {
      stop();
      $('gShapes').checked = false;
      cur = index;
      step = at;
      draw();
    }
    // Picking a game plays it, or shows how it ended when motion is reduced.
    const watch = (index, at = 0) => {
      selectGame(index, reduced ? gs[index].t.length : at);
      if (!reduced) play();
    };
    const bind = () => {
      $('gStep').addEventListener('input', (e) => go(+e.target.value));
      const strip = $('gStrip');
      const scrub = (e) => {
        const box = strip.getBoundingClientRect();
        go(Math.min(marks.length, Math.ceil(((e.clientX - box.left) / box.width) * marks.length)));
      };
      strip.addEventListener('pointerdown', (e) => {
        strip.setPointerCapture(e.pointerId);
        scrub(e);
      });
      strip.addEventListener('pointermove', (e) => strip.hasPointerCapture(e.pointerId) && scrub(e));
      $('gShapes').addEventListener('change', draw);
      $('gBack').addEventListener('click', () => go(step - 1));
      $('gFwd').addEventListener('click', () => go(step + 1));
      $('gRand').addEventListener('click', () => watch(Math.floor(Math.random() * gs.length)));
      $('gPlay').addEventListener('click', () => (timer ? stop() : play()));
      const speeds = $('gSpeed');
      speeds.innerHTML = SPEEDS.map((n) => `<button class="btn" data-speed="${n}">${n}×</button>`).join('');
      const pressed = () => {
        for (const el of speeds.children) el.setAttribute('aria-pressed', +el.dataset.speed === speed);
      };
      pressed();
      speeds.addEventListener('click', (e) => {
        if (!e.target.dataset.speed) return;
        speed = +e.target.dataset.speed;
        pressed();
        save();
        if (!timer) return;
        stop();
        play();
      });
    };
    const api = {
      bind,
      stop,
      open(board, at = 0) {
        if (!gs) {
          gs = completeGames().toReversed();
          // Start on the first game's finished board, so there's something to look at.
          step = gs[0]?.t.length ?? 0;
          const records = highlights(gs);
          const jumps = [
            ['fastest', 'fastest clear', 'throws'],
            ['streak', 'longest hot streak', 'hits'],
            ['drought', 'longest cold streak', 'misses'],
          ]
            .filter(([key]) => records[key])
            .map(
              ([key, label, unit]) =>
                `the <button class="link" data-record="${key}">${label}</button> (${records[key].length} ${unit})`,
            );
          $('records').innerHTML = jumps.length
            ? `Jump to ${new Intl.ListFormat('en-GB', { type: 'disjunction' }).format(jumps)}.`
            : 'No finished games yet.';
          $('records').addEventListener('click', (e) => {
            const record = records[e.target.dataset.record];
            if (record) watch(gs.indexOf(record.board), record.start);
          });
        }
        if (board && gs.includes(board)) selectGame(gs.indexOf(board), at);
        else draw();
        scores();
      },
    };
    return api;
  })();

  let eligible;
  const completeGames = () => (eligible ??= B.filter((b) => playable(b, IDX)));
  const shape = (key) => {
    const type = D.shapes[IDX[key]];
    return { type, name: NAME[type] || 'Unknown', color: COL[type] || 'var(--soft)' };
  };

  function fillAbout() {
    const { boards, throws, hits, edge, edgeHits, cleared, medians, layouts, repeats, gaps } = S.about;
    if (!boards) {
      $('scope').textContent = 'No boards yet.';
      $('dates').textContent = 'No boards yet.';
      return;
    }
    if (edge && !edgeHits) $('mapFact').textContent = `All ${fmt(edge)} throws at column 11 missed.`;
    const [first, last] = [S.days[0], S.days.at(-1)];
    const year = first.slice(0, 4) === last.slice(0, 4) ? '' : ', ' + first.slice(0, 4);
    const range = (first === last ? '' : shortDay(first) + year + ' to ') + shortDay(last) + ', ' + last.slice(0, 4);
    $('dates').textContent = range;
    $('scope').textContent = `${fmt(boards)} boards · ${fmt(throws)} throws · ${range}`;
    $('totalNote').textContent = `${pct(hits, throws, 0)} of the ${fmt(throws)} throws hit a shape.`;

    const [regular, deluxe] = medians.map((n) => n ?? '–');
    $('finishNote').textContent =
      `${fmt(cleared)} of the ${count(boards, 'board')} were cleared. Regular boards took a median of ${regular} throws and Deluxe boards took ${deluxe}.`;
    $('repNote').textContent = `${fmt(repeats)} of the ${fmt(layouts)} layouts we’ve seen came up more than once.`;
    $('gapNote').hidden = !gaps;
    $('gapNote').textContent =
      `${count(gaps, 'board')} ${gaps === 1 ? 'is' : 'are'} missing some throws, so we leave ${gaps === 1 ? 'it' : 'them'} out of throw order, finish times and replays.`;
  }
  // One tab stop per chart. Arrow keys move between observations in draw order.
  function prepareChart(svg) {
    svg.querySelectorAll('[data-tip]').forEach((mark, i) => {
      mark.setAttribute('tabindex', i === 0 ? '0' : '-1');
      mark.setAttribute('aria-label', mark.dataset.tip);
      if (mark.hasAttribute('data-throw')) mark.setAttribute('role', 'button');
    });
  }

  function chartKeys(event) {
    if (event.key === 'Escape') {
      tt.classList.remove('on');
      return;
    }
    const mark = event.target.closest('svg [data-tip]');
    if (!mark) return;
    if (mark.getAttribute('role') === 'button' && ['Enter', ' '].includes(event.key)) {
      event.preventDefault();
      mark.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      return;
    }
    const moves = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1 };
    if (!(event.key in moves)) return;
    event.preventDefault();
    const marks = Array.from(mark.closest('svg').querySelectorAll('[data-tip]'));
    const next = marks[marks.indexOf(mark) + moves[event.key]];
    if (next) {
      mark.setAttribute('tabindex', '-1');
      next.setAttribute('tabindex', '0');
      next.focus();
    }
  }

  // Get one of the page's feeds, checking that it's the version this page reads.
  const getJson = async (url) => {
    const response = await fetch(url, { signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    signal.throwIfAborted();
    if (data.version !== DATA_VERSION) throw new Error('the data is a different version, so reload the page');
    return data;
  };

  const loadFailed = (el, error, retry) => {
    if (signal.aborted) return;
    console.error(error);
    el.textContent = `Couldn’t load the boards (${error.message}). `;
    const button = document.createElement('button');
    button.className = 'link';
    button.textContent = 'Try again';
    button.addEventListener('click', retry);
    el.append(button);
  };

  // Fetch the boards once. A failed try can be repeated.
  let loading;
  const loadBoards = () => {
    loading ??= getJson('/snowball-solver/data/boards.json').then(
      (data) => {
        D = data;
        IDX = Object.fromEntries([...data.alphabet].map((c, i) => [c, i]));
        B = unpack(data);
        return B;
      },
      (error) => {
        loading = null;
        throw error;
      },
    );
    return loading;
  };

  const init = () => {
    const maps = createHeatmaps(S, signal);
    const everyBoard = liveBoards(S.live);
    let shownBoards;
    $('statsType').innerHTML = ['All', 'Regular', 'Deluxe']
      .map((label) => `<button data-k="${label.toLowerCase()}">${label}</button>`)
      .join('');
    function selectLiveBoards() {
      shownBoards =
        statsType === 'all' ? everyBoard : everyBoard.filter((b) => Boolean(b.u) === (statsType === 'deluxe'));
      for (const button of $('statsType').children) button.setAttribute('aria-pressed', button.dataset.k === statsType);
      $('statsSelection').textContent = count(shownBoards.filter((b) => b.c).length, 'finished board');
    }
    selectLiveBoards();
    $('statsType').addEventListener('click', (e) => {
      if (!e.target.dataset.k) return;
      statsType = e.target.dataset.k;
      selectLiveBoards();
      save();
      charts();
    });
    const pages = [...root.querySelectorAll('.views > section')];
    const links = [...root.querySelectorAll('nav:not(#mapNav) a')];
    let board;
    const openBoard = () => {
      board ??= createThrows({
        boards: B,
        idx: IDX,
        letters: D.alphabet,
        reduced,
        // Open the game on the throw that landed on the chosen tile.
        open(picked, at) {
          game.open(picked, at);
          $('replay').scrollIntoView({ behavior: reduced ? 'instant' : 'smooth' });
        },
      });
      board.show(completeGames());
      game.open();
    };
    let atlasReady = false;
    let redrawShowdown;
    let view;
    const statsCtx = { D: S, shortDay, prepareChart };
    function charts() {
      if (view !== 'stats') return;
      if (redrawShowdown) redrawShowdown();
      else redrawShowdown = createReplays(statsCtx);
      drawCal(statsCtx);
      drawLive({ ...statsCtx, type: statsType }, shownBoards);
      drawByThrow({ ...statsCtx, type: statsType });
    }
    const NEEDS_BOARDS = new Set(['watch', 'shapes']);
    const boardsLoad = $('boardsLoad');
    // Say so while a tab's boards load, then draw the tab if it's still the one that's open.
    function waitForBoards() {
      boardsLoad.textContent = 'Loading the boards…';
      const tab = view;
      loadBoards().then(
        () => {
          if (!signal.aborted && view === tab) navigate();
          return tab;
        },
        (error) => loadFailed(boardsLoad, error, waitForBoards),
      );
    }
    function navigate() {
      const hash = location.hash === '#trails' ? '#watch' : location.hash;
      const map = maps.navigate(hash);
      // In-page anchors: parts of the Stats page and each solver's entry, such as #solver-prior-1.
      const part = hash === '#showdown' ? 'replays' : hash === '#live' ? 'live' : '';
      const entry = hash.startsWith('#solver-') ? hash.slice(1) : '';
      view =
        (map && 'explorer') ||
        (part && 'stats') ||
        (entry && 'solvers') ||
        pages.find((p) => p.id === hash.slice(1))?.id ||
        'explorer';
      $('mapNav').hidden = view !== 'explorer';
      const waiting = NEEDS_BOARDS.has(view) && !B;
      boardsLoad.hidden = !waiting;
      for (const page of pages) page.hidden = page.id !== view || waiting;
      for (const link of links) {
        if (link.hash === '#' + view) link.setAttribute('aria-current', 'page');
        else link.removeAttribute('aria-current');
      }
      $('replay').hidden = view !== 'watch';
      if (view === 'watch' && B) openBoard();
      else {
        game.stop();
        board?.stop();
      }
      tt.classList.remove('on');
      if (waiting) waitForBoards();
      if (view === 'shapes' && B && !atlasReady) {
        const timings = shapeTiming(completeGames(), IDX);
        createAtlas(
          B,
          D.shapes.map((_, i) => D.alphabet[i]),
          shape,
          timings,
        );
        $('noShapes').hidden = !$('atlas').hidden;
        atlasReady = true;
      }
      if (view === 'solvers') drawSolverNotes($('solverNotes'), S);
      charts();
      const anchor = map || $(part || entry);
      if (anchor) anchor.scrollIntoView();
      else if (location.hash) window.scrollTo(0, 0);
      maps.updateNav();
    }
    window.addEventListener('hashchange', navigate, { signal });
    $('about').addEventListener('click', () => $('source').showModal());
    $('byThrow').addEventListener('click', (e) => {
      const bar = e.target.closest('[data-tip]') || barAt(e);
      if (!bar?.dataset.throw) return;
      maps.showThrow(statsType, Number(bar.dataset.throw));
      location.hash = 'throws';
    });
    bindDataGuide();
    game.bind();
    fillAbout();
    $('viewer').hidden = false;
    navigate();
    let rt;
    window.addEventListener(
      'resize',
      () => {
        clearTimeout(rt);
        rt = setTimeout(() => {
          if (view === 'watch') board?.resize();
          else charts();
        }, 100);
      },
      { signal },
    );
    signal.addEventListener('abort', () => {
      board?.stop();
      clearTimeout(rt);
    });
  };

  // One tooltip for every chart and solver label: anything with a data-tip shows it on hover, tap or focus.
  const tt = $('tt');
  // Bar charts answer anywhere in a bar's column, so short bars are easy to hover.
  const barAt = (e) => {
    if (e.clientX == null) return null;
    const svg = e.target.closest?.('svg.bars');
    if (!svg) return null;
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
    for (const r of svg.querySelectorAll('rect[data-tip]')) {
      const x = +r.getAttribute('x');
      if (pt.x >= x - 1 && pt.x <= x + +r.getAttribute('width') + 1) return r;
    }
    return null;
  };
  let hov = null;
  const showTip = (e) => {
    const el = e.target.closest?.('[data-tip]') || barAt(e);
    if (hov !== el) {
      hov?.classList.remove('hov');
      el?.classList.add('hov');
      hov = el;
    }
    if (!el) {
      tt.classList.remove('on');
      return;
    }
    tt.textContent = el.dataset.tip;
    tt.classList.add('on');
    const r = tt.getBoundingClientRect();
    const x = e.clientX ?? el.getBoundingClientRect().right;
    const y = e.clientY ?? el.getBoundingClientRect().top;
    tt.style.left = `${Math.min(innerWidth - r.width - 8, x + 14)}px`;
    tt.style.top = `${y - r.height - 12 < 8 ? y + 18 : y - r.height - 12}px`;
  };
  root.addEventListener('pointermove', showTip, { signal });
  root.addEventListener('pointerdown', showTip, { signal });
  root.addEventListener('focusin', showTip, { signal });
  root.addEventListener('focusout', () => tt.classList.remove('on'), { signal });
  root.addEventListener('keydown', chartKeys, { signal });
  document.addEventListener('scroll', () => tt.classList.remove('on'), { passive: true, signal });

  getJson('/snowball-solver/data/summary.json')
    .then((summary) => {
      if (signal.aborted) return;
      S = summary;
      init();
      return $('load').remove();
    })
    .catch((error) => $('load') && loadFailed($('load'), error, () => location.reload()));

  return () => {
    controller.abort();
    observer.disconnect();
    root.replaceChildren();
  };
}

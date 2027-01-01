import { ALPHABET } from './feeds';

const maps = [
  ['coverage', 'Coverage'],
  ['throws', 'Throws'],
  ['hit-rate', 'Hit rate'],
];
const heatmap = ([id, title]) => `
<section class="heatmap" id="${id}" aria-labelledby="${id}-title">
<div class="row heading"><h2 id="${id}-title">${title}</h2>
<button class="link download" aria-label="Save ${title} as PNG">Save PNG</button></div>
<div class="mapNote"><span class="note" id="${id}-note"></span>${id === 'throws' ? '<button class="link" id="showAll" hidden>Show all throws</button>' : ''}</div>
<table aria-labelledby="${id}-title" aria-describedby="${id}-note"></table>
<div class="scale"><span></span><i></i><span></span></div>
${id === 'hit-rate' ? '<p id="mapFact" class="note"></p>' : ''}
</section>`;

export const markup = `
<div id="tt" role="tooltip"></div>
<div id="load" role="status">Loading…</div>
<div id="viewer" hidden>
<div class="dataMeta">
<span id="scope"></span>
<button id="about" class="link" aria-haspopup="dialog">About the data</button>
<button id="getData" class="link" aria-haspopup="dialog">Get the data</button>
</div>
<nav aria-label="Data views"><div class="wrap">
<a href="#explorer">Heatmaps</a>
<a href="#stats">Stats</a>
<a href="#solvers">Solvers</a>
<a href="#watch">Boards</a>
<a href="#shapes">Shapes</a>
</div></nav>
<nav id="mapNav" aria-label="Heatmaps"><div class="wrap">
${maps.map(([id, title]) => `<a href="#${id}">${title}</a>`).join('')}
</div></nav>
<div class="views">
<p id="boardsLoad" role="status" hidden></p>
<section id="explorer" aria-label="Tile heatmaps">
${maps.map(heatmap).join('')}
</section>

<section id="stats" hidden>
<div class="part" id="replays" aria-labelledby="replaysTitle">
<div class="partHead"><h2 id="replaysTitle">Nightly replays</h2>
<p class="note" id="sdNote">Results show up after the next nightly replay.</p></div>
<div id="nightly">
<figure class="sc" id="sdMeansWrap"><figcaption><h3>Average throws to clear</h3></figcaption>
<svg id="sdMeans" role="group" aria-label="Average throws to clear by solver. Use arrow keys to step through solvers."></svg>
<p class="note quiet">Lines show the 95% interval.</p>
<details class="tv"><summary>Show as a table</summary><div class="scroll" id="sdMeansTable"></div></details></figure>
<figure class="sc" id="sdDistWrap"><figcaption><h3>Share of games by throws to clear</h3></figcaption>
<div class="lg pick" id="sdDistKey" role="group" aria-label="Highlight a solver"></div>
<svg id="sdDist" role="group" aria-label="Share of games by throws to clear for each solver. Use arrow keys to step through throw counts."></svg>
<details class="tv"><summary>Show as a table</summary><div class="scroll" id="sdDistTable"></div></details></figure>
<figure class="sc"><figcaption><h3>Head to head</h3></figcaption>
<div class="row"><select id="sdA" aria-label="First solver"></select><span>vs</span><select id="sdB" aria-label="Second solver"></select></div>
<div id="sdH2H" aria-live="polite"></div>
<div id="sdPair">
<p class="note" id="sdDiffNote"></p>
<svg id="sdDiff" role="group" aria-label="Throws saved per game. Use arrow keys to step through the bars."></svg></div>
</figure>
</div>
<figure class="sc"><figcaption><h3>Predicted chance vs real hit rate</h3>
<p class="note">Bigger points mean more throws.</p></figcaption>
<div class="lg" id="calKey"></div>
<svg id="cal" role="group" aria-label="Predicted chance against real hit rate. Use arrow keys to step through points."></svg>
<details class="tv"><summary>Show as a table</summary><div class="scroll" id="calTable"></div></details></figure>
</div>
<div class="part" id="live" aria-labelledby="liveTitle">
<div class="partHead">
<div class="row heading"><h2 id="liveTitle">Live boards</h2><div class="seg" id="statsType" role="group" aria-label="Board type"></div></div>
<p class="cohort" id="statsSelection"></p></div>
<div class="grid2">
<figure class="sc"><figcaption><h3>Average throws by assigned solver</h3>
<p class="note" id="liveMeansNote">These ran on different days, so the replays above are a fairer comparison.</p></figcaption>
<svg id="liveMeans" role="group" aria-label="Average throws by assigned solver. Use arrow keys to step through solvers."></svg>
<details class="tv"><summary>Show as a table</summary><div class="scroll" id="liveMeansTable"></div></details></figure>
<figure class="sc" id="liveTypes"><figcaption><h3>Regular vs Deluxe</h3></figcaption>
<div class="lg" id="liveTypesKey"></div>
<svg id="liveDumbbell" role="group" aria-label="Average throws on Regular and Deluxe boards by solver. Use arrow keys to step through solvers."></svg>
<details class="tv"><summary>Show as a table</summary><div class="scroll" id="liveTypesTable"></div></details></figure>
</div>
<figure class="sc band"><figcaption><h3>Boards per day by solver</h3>
<p class="note">Other is any solver with under 1% of these boards, plus boards where we don’t know the solver.</p></figcaption>
<div class="lg" id="liveDaysKey"></div>
<svg id="liveDays" role="group" aria-label="Boards per day by solver. Use arrow keys to step through days."></svg>
<details class="tv"><summary>Show as a table</summary><div class="scroll" id="liveDaysTable"></div></details></figure>
<figure class="sc band"><figcaption><h3>Average throws per day</h3></figcaption>
<div class="lg" id="liveTrendKey"></div>
<svg id="liveTrend" role="group" aria-label="Average throws per day by solver. Use arrow keys to step through days."></svg>
<details class="tv"><summary>Show as a table</summary><div class="scroll" id="liveTrendTable"></div></details></figure>
<figure class="sc band"><figcaption><h3>Hit rate by throw</h3>
<p class="note">Faint bars have under 200 throws. Pick a bar to see where those snowballs went.</p></figcaption>
<svg class="bars" id="byThrow" role="group" aria-label="Hit rate by throw number. Use arrow keys to step through throws and Enter to show one on the heatmap."></svg></figure>
</div>
</section>

<section id="solvers" hidden>
<div id="solverNotes"></div>
</section>

<section id="watch" hidden>
<div class="row heading dotHead"><h2>Every throw</h2></div>
<div class="dotLayout">
<div class="dotMain">
<div id="dotBoard" role="group" aria-label="Throws by tile"></div>
<div class="lapse"><button class="btn" id="dotPlay" aria-pressed="false">Play</button><input type="range" id="dotLapse" min="1" max="51" value="51" aria-label="Throw number"><output id="dotOut" for="dotLapse"></output></div>
<div class="dotKey" aria-hidden="true"><span>Each dot is one throw</span><span class="hit"><i></i>Hit</span><span class="miss"><i></i>Miss</span></div>
</div>
<aside id="dotInfo" aria-labelledby="dotTile">
<h3 id="dotTile"></h3>
<p id="dotFigs"></p>
<p id="dotWhen" class="note"></p>
<figure class="dotChart"><figcaption class="note">Throws here by throw number</figcaption><svg viewBox="0 0 280 64" preserveAspectRatio="none" aria-hidden="true"><path id="dotMiss"/><path id="dotHit"/><rect id="dotMark" width="2" height="64"/></svg><div class="dotAxis" aria-hidden="true"><span>1</span><span id="dotLen"></span></div></figure>
<button class="btn" id="dotGame">Watch a game that threw here</button>
</aside>
</div>
<details class="tv" id="dotText"><summary>Show as a table</summary><div class="scroll"><table id="dotTable"></table></div></details>
<div id="replay"><div class="row heading"><h2>Watch a real game</h2><button class="link" id="toBoard">Back to the board</button></div>
<p id="records"></p>
<div id="player" class="gameRow">
<div>
<div class="gameHead"><div><h3 id="gTitle"></h3><p id="gInfo" class="note"></p></div>
<button class="btn" id="gRand">Random game</button></div>
<div class="game" id="game"></div>
<input type="range" class="sr" id="gStep" min="0" max="66" value="0" aria-label="Throw number"><div id="gStrip" aria-hidden="true"></div>
<p id="gStepInfo"></p>
<div class="steps"><button class="btn" id="gPlay">Play</button><div class="joined" role="group" aria-label="Step"><button class="btn" id="gBack" aria-label="Back one throw">‹</button><button class="btn" id="gFwd" aria-label="Forward one throw">›</button></div>
<div class="joined" id="gSpeed" role="group" aria-label="Speed"></div><label class="check"><input type="checkbox" id="gShapes"> Show the layout</label></div>
<ul id="gTally"></ul>
</div>
<div id="scores" aria-busy="true">
<h3>How the solvers would’ve done</h3>
<table id="gScore"></table>
<p class="note" id="gChecked"></p>
</div>
</div></div>
</section>

<section id="shapes" hidden>
<div id="atlas" hidden>
<div class="row heading"><h2>Where the shapes land</h2></div>
<div id="shapePicker" role="group" aria-label="Choose a shape"></div>
<div class="atlasLayout">
<div>
<div class="row heading"><h3 id="mapTitle"></h3><button id="resetShape" class="link">Reset map</button></div>
<p class="note">Mark the tiles you’ve hit to see where the rest of the shape usually is.</p>
<div id="shapeBoard" role="group" aria-label="Mark or unmark a tile with Enter. Use arrows to move."></div>
<p id="shapeBest" role="status"></p>
<p class="note" id="shapeTip" role="status"></p>
</div>
<div>
<div class="row heading"><h3>Orientation</h3><button class="link" id="allFaces">All orientations</button></div>
<p class="note" id="faceNote"></p>
<div id="faces" role="group" aria-label="Filter by orientation"></div>
<details id="fits"><summary>Browse matching placements</summary><div class="fit">
<div id="fitBoard" class="mini" role="img"></div>
<div>
<h3 id="fitTitle"></h3>
<p class="note" id="fitNote" role="status"></p>
<div class="row"><button class="btn" id="prevFit" aria-label="Previous placement">Previous</button><button class="btn" id="nextFit" aria-label="Next placement">Next</button></div>
</div>
</div></details>
<div class="shapeFacts"><p id="shapeTime"></p><p id="pairNote"></p></div>
</div>
</div>
</div>
<p class="note" id="noShapes" hidden>No layouts recorded yet.</p>
</section>

</div>
<dialog id="source" aria-labelledby="aboutTitle">
<form method="dialog"><button class="btn">Close</button></form>
<h2 id="aboutTitle">About the data</h2>
<p>MouseHunt Improved sends in each board while you play it. This page only uses boards it saw from the very first throw, and each day gets added once it’s over in UTC. Names, IDs and times are left out.</p>
<p id="dates"></p><p id="totalNote"></p><p id="finishNote"></p><p id="repNote"></p><p id="gapNote"></p>
<p>Coverage only uses boards where we know the whole layout. Throws and Hit rate use unfinished boards too.</p>
</dialog>
<dialog id="dataGuide" aria-labelledby="guideTitle" data-alphabet="${ALPHABET}">
<form method="dialog" class="row heading"><h2 id="guideTitle">Get the data</h2><button class="btn">Close</button></form>
<p>Both JSON files include the lookup tables you need to read the games. Indexes can differ between files.</p>
<div class="exports">
<div><a class="btn" href="/snowball-solver/data/sample.json" download="snowball-sample.json">Download 1,000 games</a>
<p>A random sample of up to 1,000 finished games with every throw recorded.</p></div>
<div><a class="btn" href="/snowball-solver/data/boards.json" download="snowball-all.json">Download all games</a>
<p>Includes unfinished games, nightly solver replays and calibration data.</p></div>
</div>
<h3>How to read a game</h3>
<p>Each row in <code>boards</code> is one game. Here’s a Deluxe board from December 8, 2026. The hunter cleared all four shapes in 26 throws, with just two misses.</p>
<pre class="exampleRow"></pre>
<p>The first four numbers are the day, board type, whether it was finished and the shape set. The next three strings are the throws, results and layout. The last number is the solver.</p>
<details>
<summary>All eight fields, in order</summary>
<p>Indexes start at zero. This example uses the lookup tables from the December 18, 2026 export.</p>
<dl>
<dt>0: Day</dt><dd><code>days[0]</code> gives the first day we saw the board, December 8, 2026 (UTC).</dd>
<dt>1: Type</dt><dd><code>0</code> for Regular, <code>1</code> for Deluxe.</dd>
<dt>2: Finished</dt><dd><code>0</code> for unfinished, <code>1</code> for finished.</dd>
<dt>3: Shape set</dt><dd><code>sets[50]</code> lists Cookie, Large Gift, Magical Hat and Star.</dd>
<dt>4: Throws</dt><dd>One character per throw, in play order. Uppercase and lowercase letters are different tiles.</dd>
<dt>5: Results</dt><dd>One result per throw. Count both <code>h</code> and <code>c</code> as hits.</dd>
<dt>6: Layout</dt><dd>66 characters when the full layout is known, otherwise an empty string.</dd>
<dt>7: Solver</dt><dd><code>solvers[0]</code> is <code>uniform-1</code>. <code>-1</code> means we don’t know the solver.</dd>
</dl>
</details>
<h3>Follow a throw</h3>
<p>Move the slider to match each throw to its result and tile. A hit is <code>h</code>, a miss is <code>m</code> and a hit that completes a shape is <code>c</code>.</p>
<div class="exampleGame">
<div class="examplePair">
<span>Throws</span><code></code>
<span>Results</span><code></code>
</div>
<input id="exampleThrow" type="range" min="1" value="1" aria-label="Throw number">
<output for="exampleThrow"></output>
<div class="exampleBoard">
<div class="exampleGrid" aria-hidden="true"></div>
<div class="exampleKey">
<span><b data-shape="6">6</b> Cookie</span>
<span><b data-shape="8">8</b> Large Gift</span>
<span><b data-shape="2">2</b> Star</span>
<span><b data-shape="1">1</b> Magical Hat</span>
<span><b data-shape=".">.</b> Empty</span>
</div>
</div>
</div>
<p>The position of each throw character in <code>alphabet</code> gives its tile, starting at zero. Count across 11 columns, then down six rows. The first throw, <code>O</code>, is tile 24 (C3).</p>
<pre class="exampleRow tileCodes" aria-label="Throw codes by row and column">${ALPHABET.match(/.{11}/g)
  .map((row, i) => String.fromCharCode(65 + i) + '   ' + [...row].join(' '))
  .join('\n')}</pre>
<p>The layout uses the same tile order. A dot is empty. For any other character, look up <code>shapes[alphabet.indexOf(character)]</code>. Here, tile 24 holds <code>1</code>, the Magical Hat.</p>
<details>
<summary>What else is in the file?</summary>
<p><code>version</code> is the format version. <code>today</code> is the UTC date of the export. We include boards first seen before that day, tracked from the start, without player or board IDs.</p>
<p><code>gaps</code> lists row indexes in <code>boards</code> with missing throws. Skip those rows when comparing throws to finish. <code>laterFinishes</code> maps row indexes to finish dates for boards with known layouts that took more than one day.</p>
<p>The full export also includes <code>replay</code> for comparing solvers on the same boards and <code>calibration</code> for comparing predicted hit chances with actual hits.</p>
</details>
</dialog>
</div>
`;

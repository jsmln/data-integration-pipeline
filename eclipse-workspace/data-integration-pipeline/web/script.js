/**
 * script.js — AJAX Data Integration Pipeline
 * ============================================
 *
 * This file is the CLIENT side of the pipeline.
 * It simulates AJAX using the native XMLHttpRequest API — the same
 * mechanism browsers used before fetch() existed, and still the
 * standard being taught in this course module.
 *
 * PIPELINE FLOW:
 *
 *   [1] User clicks "Fetch Movies"
 *   [2] XMLHttpRequest is created and configured
 *   [3] Request is sent to Java HTTP Server (localhost:8080/movies)
 *   [4] Server responds with movies.xml content
 *   [5] XML is parsed using the browser's built-in DOMParser
 *   [6] Each <movie> element is read and a card is built
 *   [7] Cards are injected into the DOM (no page reload)
 *
 * KEY CONCEPTS DEMONSTRATED:
 *   - XMLHttpRequest object lifecycle (UNSENT → OPENED → HEADERS_RECEIVED → LOADING → DONE)
 *   - readyState values and what each means
 *   - HTTP status codes (200 OK, 404 Not Found, etc.)
 *   - XML DOM traversal (getElementsByTagName, getAttribute, textContent)
 *   - Asynchronous callback pattern (onreadystatechange)
 *   - CORS (the server must allow the browser's origin)
 */

// ── DOM References ──────────────────────────────────────────────────────────
const btnFetch     = document.getElementById('btn-fetch');
const movieGrid    = document.getElementById('movie-grid');
const emptyState   = document.getElementById('empty-state');
const consoleBody  = document.getElementById('console-body');
const countBadge   = document.getElementById('count-val');
const xmlPreview   = document.getElementById('xml-preview');
const filterBtns   = document.querySelectorAll('.filter-btn');

// ── State ───────────────────────────────────────────────────────────────────
let allMovies = [];   // holds all parsed movie objects after fetch

// ── Pipeline Step Elements ───────────────────────────────────────────────────
const steps = {
  idle:   document.getElementById('step-idle'),
  send:   document.getElementById('step-send'),
  recv:   document.getElementById('step-recv'),
  parse:  document.getElementById('step-parse'),
  render: document.getElementById('step-render'),
};

// ════════════════════════════════════════════════════════════════════════════
//  MAIN: fetchMovies()
//  Called when the user clicks "Fetch Movies from Server"
// ════════════════════════════════════════════════════════════════════════════
function fetchMovies() {

  // ── Reset UI ────────────────────────────────────────────────────────────
  movieGrid.innerHTML   = '';
  xmlPreview.style.display = 'none';
  allMovies             = [];
  updateCount(0);
  resetPipelineSteps();

  btnFetch.disabled  = true;
  btnFetch.innerHTML = '<span class="btn-icon">⏳</span> Fetching...';

  log('info',  '▶ Pipeline started.');
  log('send',  '→ Creating XMLHttpRequest object...');
  setStep('send');

  // ════════════════════════════════════════════════════════════════════════
  //  STEP 1: Create the XMLHttpRequest object
  //
  //  XMLHttpRequest (XHR) is the original AJAX mechanism.
  //  It allows JavaScript to make HTTP requests in the background
  //  without reloading the page — the core idea behind AJAX.
  // ════════════════════════════════════════════════════════════════════════
  const xhr = new XMLHttpRequest();

  // ════════════════════════════════════════════════════════════════════════
  //  STEP 2: Configure the request
  //
  //  xhr.open(method, url, async)
  //    method : HTTP verb — "GET" since we're reading data
  //    url    : our Java server's /movies endpoint
  //    async  : true = non-blocking (AJAX); false = blocks the browser (bad)
  // ════════════════════════════════════════════════════════════════════════
  const SERVER_URL = 'http://localhost:8080/movies';
  xhr.open('GET', SERVER_URL, true);

  log('send', '→ xhr.open("GET", "' + SERVER_URL + '", true)');

  // Tell XHR to keep the response as raw text so we can parse it ourselves
  xhr.responseType = 'text';

  // ════════════════════════════════════════════════════════════════════════
  //  STEP 3: Attach the readystatechange callback
  //
  //  onreadystatechange fires every time xhr.readyState changes.
  //  readyState values:
  //    0 — UNSENT           : xhr created, open() not called yet
  //    1 — OPENED           : open() called
  //    2 — HEADERS_RECEIVED : send() called, headers received
  //    3 — LOADING          : downloading response body
  //    4 — DONE             : operation complete
  //
  //  We only act when readyState === 4 (complete).
  // ════════════════════════════════════════════════════════════════════════
  xhr.onreadystatechange = function () {

    // Log every state change so you can see the lifecycle
    const stateNames = ['UNSENT','OPENED','HEADERS_RECEIVED','LOADING','DONE'];
    if (xhr.readyState < 4) {
      log('info', '  readyState → ' + xhr.readyState + ' (' + stateNames[xhr.readyState] + ')');
    }

    // Wait until the request is fully complete
    if (xhr.readyState !== 4) return;

    // ── Request is DONE ──────────────────────────────────────────────────

    // Check HTTP status code
    // 200 = OK (success), anything else = some kind of error
    if (xhr.status === 200) {

      log('ok',    '✓ Response received — HTTP ' + xhr.status + ' OK');
      log('ok',    '✓ Content-Type: ' + xhr.getResponseHeader('Content-Type'));
      setStep('recv');

      // ════════════════════════════════════════════════════════════════════
      //  STEP 4: Parse the XML response
      //
      //  xhr.responseText is a plain string of the XML file.
      //  We use the browser's built-in DOMParser to convert it into
      //  a traversable XML DOM tree — just like HTML's document object.
      // ════════════════════════════════════════════════════════════════════
      log('parse', '⚙ Parsing XML with DOMParser...');
      setStep('parse');

      const parser  = new DOMParser();

      //  parseFromString(xmlString, mimeType)
      //  mimeType "application/xml" tells the parser to treat it as XML
      const xmlDoc  = parser.parseFromString(xhr.responseText, 'application/xml');

      // Check for XML parse errors
      const parseError = xmlDoc.querySelector('parsererror');
      if (parseError) {
        log('error', '✗ XML parse error: ' + parseError.textContent);
        onError('XML is malformed. Check movies.xml.');
        return;
      }

      // ════════════════════════════════════════════════════════════════════
      //  STEP 5: Traverse the XML DOM
      //
      //  xmlDoc.getElementsByTagName('movie') returns an HTMLCollection
      //  of all <movie> elements — same API as working with HTML elements.
      //
      //  For each <movie>:
      //    getAttribute('id')                 → reads an XML attribute
      //    el.getElementsByTagName('title')[0]
      //      .textContent                     → reads element text content
      // ════════════════════════════════════════════════════════════════════
      const movieNodes = xmlDoc.getElementsByTagName('movie');
      log('parse', '⚙ Found ' + movieNodes.length + ' <movie> elements in XML.');

      allMovies = [];

      for (let i = 0; i < movieNodes.length; i++) {
        const node = movieNodes[i];

        // Helper: get text content of a child element by tag name
        function getText(tag) {
          const el = node.getElementsByTagName(tag)[0];
          return el ? el.textContent.trim() : '—';
        }

        // Parse <cast><actor> children into an array
        const actorNodes = node.getElementsByTagName('actor');
        const cast = [];
        for (let a = 0; a < actorNodes.length; a++) {
          cast.push(actorNodes[a].textContent.trim());
        }

        // Build a plain JS object from the XML node
        const movie = {
          id:        node.getAttribute('id'),           // XML attribute
          available: node.getAttribute('available'),    // XML attribute
          title:     getText('title'),
          year:      getText('year'),
          genre:     getText('genre'),
          director:  getText('director'),
          rating:    parseFloat(getText('rating')),
          duration:  getText('duration'),
          language:  getText('language'),
          synopsis:  getText('synopsis'),
          cast:      cast,
        };

        allMovies.push(movie);
        log('parse', '  [' + movie.id + '] ' + movie.title + ' (' + movie.year + ') parsed.');
      }

      // Show raw XML in the preview panel
      showXmlPreview(xhr.responseText);

      // ════════════════════════════════════════════════════════════════════
      //  STEP 6: Render the cards into the DOM
      // ════════════════════════════════════════════════════════════════════
      log('done',  '✓ Rendering ' + allMovies.length + ' movies to DOM...');
      setStep('render');

      renderMovies(allMovies);
      updateCount(allMovies.length);
	  // Mark final step as done (green) after render completes
	  setTimeout(() => {
	      if (steps.render) {
	          steps.render.classList.remove('active');
	          steps.render.classList.add('done');
	      }
	  }, 400);

      log('done',  '★ Pipeline complete — ' + allMovies.length + ' movies loaded.');

    } else if (xhr.status === 0) {
      // status 0 usually means the server isn't running or CORS blocked it
      log('error', '✗ Cannot connect to server (status 0).');
      log('error', '  → Is MovieServer.java running on port 8080?');
      onError('Server unreachable. Start MovieServer.java first.');

    } else {
      log('error', '✗ Server returned HTTP ' + xhr.status);
      onError('Server error: HTTP ' + xhr.status);
    }

    // Re-enable button regardless of outcome
    btnFetch.disabled  = false;
    btnFetch.innerHTML = '<span class="btn-icon">🔄</span> Refresh';
  };

  // ════════════════════════════════════════════════════════════════════════
  //  STEP 7: Send the request
  //
  //  xhr.send() dispatches the HTTP GET request to the server.
  //  Because async=true, execution continues immediately below —
  //  the callback above will fire when the server responds.
  // ════════════════════════════════════════════════════════════════════════
  xhr.send(null); // null = no request body (GET requests have no body)
  log('send', '→ xhr.send() — request dispatched, waiting for response...');
}

// ════════════════════════════════════════════════════════════════════════════
//  RENDER: Build and inject movie cards into the DOM
// ════════════════════════════════════════════════════════════════════════════
function renderMovies(movies) {
  movieGrid.innerHTML = '';

  if (movies.length === 0) {
    emptyState.style.display = 'block';
    return;
  }
  emptyState.style.display = 'none';

  movies.forEach((movie, index) => {
    const card = buildCard(movie, index);
    movieGrid.appendChild(card);
  });
}

function buildCard(movie, index) {
  const isAvailable = movie.available === 'true';
  const stars       = ratingToStars(movie.rating);

  // Create the card element
  const card = document.createElement('div');
  card.className   = 'movie-card';
  card.style.animationDelay = (index * 60) + 'ms';
  card.dataset.genre = movie.genre;

  card.innerHTML = `
    <div class="card-header">
      <div class="card-top">
        <div class="movie-title">${escapeHtml(movie.title)}</div>
        <span class="availability ${isAvailable ? 'available-yes' : 'available-no'}">
          ${isAvailable ? '● AVAILABLE' : '○ UNAVAILABLE'}
        </span>
      </div>
      <div class="card-meta">
        <span>${movie.year}</span>
        <span class="meta-sep">·</span>
        <span>${escapeHtml(movie.genre)}</span>
        <span class="meta-sep">·</span>
        <span class="rating-stars">${stars}</span>
        <span class="rating-val">${movie.rating.toFixed(1)}</span>
      </div>
    </div>

    <div class="card-body">
      <p class="synopsis">${escapeHtml(movie.synopsis)}</p>

      <div class="detail-row">
        <span class="detail-label">Director</span>
        <span class="detail-value">${escapeHtml(movie.director)}</span>
      </div>
      <div class="detail-row">
        <span class="detail-label">Language</span>
        <span class="detail-value">${escapeHtml(movie.language)}</span>
      </div>
      <div class="detail-row">
        <span class="detail-label">Cast</span>
        <div class="cast-list">
          ${movie.cast.map(a => `<span class="cast-chip">${escapeHtml(a)}</span>`).join('')}
        </div>
      </div>
    </div>

    <div class="card-footer">
      <span class="movie-id">${movie.id}</span>
      <span class="duration-tag">⏱ ${movie.duration} min</span>
    </div>
  `;

  return card;
}

// ════════════════════════════════════════════════════════════════════════════
//  FILTER: Genre filter buttons
// ════════════════════════════════════════════════════════════════════════════
filterBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    filterBtns.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');

    const genre = btn.dataset.filter;

    if (genre === 'all') {
      renderMovies(allMovies);
      updateCount(allMovies.length);
    } else {
      const filtered = allMovies.filter(m =>
        m.genre.toLowerCase().includes(genre.toLowerCase())
      );
      renderMovies(filtered);
      updateCount(filtered.length);
    }
  });
});

// ════════════════════════════════════════════════════════════════════════════
//  XML PREVIEW: Show raw XML response in the code panel
// ════════════════════════════════════════════════════════════════════════════
function showXmlPreview(rawXml) {
  // Show only first 1800 chars to keep the panel readable
  const preview = rawXml.length > 1800
    ? rawXml.substring(0, 1800) + '\n\n... (truncated for display)'
    : rawXml;

  xmlPreview.innerHTML = syntaxHighlightXml(preview);
  xmlPreview.style.display = 'block';
}

/**
 * syntaxHighlightXml()
 * Applies color classes to XML tags, attributes, values, and text.
 * This is purely visual — it does not affect parsing.
 */
function syntaxHighlightXml(xml) {
  return xml
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    // Restore and color XML comments
    .replace(/&lt;!--([\s\S]*?)--&gt;/g,
      '<span class="xml-comment">&lt;!--$1--&gt;</span>')
    // Color attribute values  attr="value"
    .replace(/(\w+)="([^"]*)"/g,
      '<span class="xml-attr">$1</span>="<span class="xml-val">$2</span>"')
    // Color closing tags  </tag>
    .replace(/&lt;\/(\w+)&gt;/g,
      '<span class="xml-tag">&lt;/$1&gt;</span>')
    // Color opening/self-closing tags  <tag  or  />
    .replace(/&lt;(\/?[\w:]+)/g,
      '<span class="xml-tag">&lt;$1</span>')
    .replace(/\/&gt;/g,
      '<span class="xml-tag">/&gt;</span>')
    .replace(/&gt;/g,
      '<span class="xml-tag">&gt;</span>');
}

// ════════════════════════════════════════════════════════════════════════════
//  UTILITIES
// ════════════════════════════════════════════════════════════════════════════

/** Append a line to the on-screen console log */
function log(type, message) {
  const line = document.createElement('div');
  line.className = 'log-' + type;
  line.textContent = message;
  consoleBody.appendChild(line);
  consoleBody.scrollTop = consoleBody.scrollHeight;
}

/** Update the pipeline step indicator */
function setStep(step) {
  Object.values(steps).forEach(el => {
    if (el) { el.classList.remove('active', 'done'); }
  });
  // Mark all previous steps as done
  const order = ['idle','send','recv','parse','render'];
  const current = order.indexOf(step);
  order.forEach((s, i) => {
    if (!steps[s]) return;
    if (i < current)  steps[s].classList.add('done');
    if (i === current) steps[s].classList.add('active');
  });
}

function resetPipelineSteps() {
  Object.values(steps).forEach(el => {
    if (el) el.classList.remove('active', 'done');
  });
  if (steps.idle) steps.idle.classList.add('active');
}

/** Show error state in the grid */
function onError(msg) {
  emptyState.style.display = 'block';
  emptyState.querySelector('p').textContent  = msg;
  emptyState.querySelector('small').textContent = 'Check that MovieServer.java is running.';
  btnFetch.disabled  = false;
  btnFetch.innerHTML = '<span class="btn-icon">🎬</span> Retry Fetch';
}

/** Convert numeric rating to star string */
function ratingToStars(rating) {
  const full  = Math.floor(rating / 2);
  const half  = (rating / 2 - full) >= 0.5 ? 1 : 0;
  const empty = 5 - full - half;
  return '★'.repeat(full) + (half ? '½' : '') + '☆'.repeat(empty);
}

/** Update the count badge */
function updateCount(n) {
  if (countBadge) countBadge.textContent = n;
}

/** Prevent XSS when injecting text into HTML */
function escapeHtml(str) {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ── Initial console message ──────────────────────────────────────────────────
log('info', 'Pipeline ready. Click "Fetch Movies" to start.');
log('info', 'Endpoint → http://localhost:8080/movies');
resetPipelineSteps();
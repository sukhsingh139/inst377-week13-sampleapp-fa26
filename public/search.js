let presets = [];        // loading presets from  database
let chart = null;        // holds the current Chart.js chart

// Creates map centered on College Park
const map = L.map('map').setView([38.9897, -76.9378], 13);

// Add the map picture tiles from OpenStreetMap
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  attribution: '&copy; OpenStreetMap contributors',
}).addTo(map);

//clears all markers at once on the next search using layer group 
const markers = L.layerGroup().addTo(map);

// Shortcuts to page elements
const statusEl = document.getElementById('status');
const presetSelect = document.getElementById('preset');
const dietSelect = document.getElementById('diet');
const milesInput = document.getElementById('miles');

// FETCH CALL 1: load presets from backend 
async function loadPresets() {
  try {
    const response = await fetch('/presets');
    presets = await response.json();

    // Rebuild dropdown: first option is "None", then one option per preset
    presetSelect.innerHTML = '<option value="">None</option>';
    presets.forEach((p) => {
      const option = document.createElement('option');
      option.value = p.id;
      option.textContent = p.name;       // textContent is safe against HTML injection
      presetSelect.appendChild(option);
    });
  } catch (err) {
    statusEl.textContent = 'Could not load presets.';
  }
}

// When a preset is chosen, copy its values into the filter boxes
presetSelect.addEventListener('change', () => {
  const chosen = presets.find((p) => String(p.id) === presetSelect.value);
  if (chosen) {
    dietSelect.value = chosen.diet || '';
    milesInput.value = chosen.max_distance_miles || 2;
  }
});

//  FETCH CALL 2: save a preset (backend writes to Supabase) 
document.getElementById('save-btn').addEventListener('click', async () => {
  const name = document.getElementById('preset-name').value.trim();
  if (!name) {
    statusEl.textContent = 'Give your preset a name first.';
    return;
  }

  const response = await fetch('/presets', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },   // tells the server we're sending JSON
    body: JSON.stringify({
      name: name,
      diet: dietSelect.value,
      maxDistanceMiles: Number(milesInput.value),
    }),
  });

  if (response.ok) {
    statusEl.textContent = 'Preset saved!';
    document.getElementById('preset-name').value = '';
    loadPresets();                                      // refresh the dropdown
  } else {
    statusEl.textContent = 'Could not save preset.';
  }
});

//  FETCH CALL 3: search restaurants 
document.getElementById('search-btn').addEventListener('click', async () => {
  statusEl.textContent = 'Searching... this can take up to 30 seconds.';

  // Build the URL with the user's filters
  const params = new URLSearchParams({
    miles: milesInput.value,
    diet: dietSelect.value,
  });

  try {
    const response = await fetch('/places?' + params.toString());
    if (!response.ok) throw new Error('Search failed');
    const places = await response.json();

    showPlaces(places);
    showChart(places);
    statusEl.textContent = `Found ${places.length} places.`;
  } catch (err) {
    statusEl.textContent = 'Search failed. The map service may be busy, so try again.';
  }
});

//  Draw results on the map and in the list 
function showPlaces(places) {
  markers.clearLayers();
  const list = document.getElementById('results-list');
  list.innerHTML = '';

  places.forEach((p) => {
    // Map marker with popup
    if (p.lat && p.lng) {
      L.marker([p.lat, p.lng]).bindPopup(p.name).addTo(markers);
    }

    // bolds listing in safe way
    const li = document.createElement('li');
    const title = document.createElement('strong');
    title.textContent = p.name;
    li.appendChild(title);

    const info = document.createElement('div');
    info.textContent =
      `${p.cuisine} | ` + (p.hours ? p.hours : "hours can't be confirmed");
    li.appendChild(info);

    // Diet tags only appear when the map data confirms them
    if (p.vegan === 'yes') li.appendChild(makeTag('vegan'));
    if (p.vegetarian === 'yes') li.appendChild(makeTag('vegetarian'));
    if (p.outdoorSeating === 'yes') li.appendChild(makeTag('outdoor seating'));

    list.appendChild(li);
  });

  // Zoom the map so all markers are visible
  const points = places.filter((p) => p.lat && p.lng).map((p) => [p.lat, p.lng]);
  if (points.length > 0) map.fitBounds(points);
}

// Small helper that makes a pill label
function makeTag(text) {
  const span = document.createElement('span');
  span.className = 'tag';
  span.textContent = text;
  return span;
}

//  Chart.js: count restaurants per cuisine and draw a bar chart
function showChart(places) {
  const counts = {};
  places.forEach((p) => {
    counts[p.cuisine] = (counts[p.cuisine] || 0) + 1;   // add 1 to cuisine's count
  });

  if (chart) chart.destroy();                           // remove the old chart before drawing a new one

  chart = new Chart(document.getElementById('cuisine-chart'), {
    type: 'bar',
    data: {
      labels: Object.keys(counts),                      // x-axis: cuisine names
      datasets: [{
        label: 'Number of restaurants',
        data: Object.values(counts),                    // y-axis: counts
        backgroundColor: '#2f7d4f',
      }],
    },
    options: { scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } },
  });
}

// Load presets as soon as the page opens
loadPresets();

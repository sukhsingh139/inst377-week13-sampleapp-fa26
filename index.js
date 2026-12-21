const express = require('express');
const supabaseClient = require('@supabase/supabase-js');
const dotenv = require('dotenv');                   // loads .env into process.env

dotenv.config();                                    // must run before reading process.env
const app = express();
const port = 3000;

app.use(express.json());                         // lets req.body hold parsed JSON
app.use(express.static(__dirname + '/public'));     // serves everything in public/ (html, css, js)

// Connect to Supabase using the keys from .env
const supabase = supabaseClient.createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_KEY
);

// Home route: send the home page
app.get('/', (req, res) => {
  res.sendFile('public/index.html', { root: __dirname });
});

// ENDPOINT 1: external API (OpenStreetMap via Overpass)
// Example call: /places?lat=38.98&lng=-76.93&miles=2&diet=vegan
app.get('/places', async (req, res) => {
  // Read query values, with defaults (College Park, MD, 2 miles)
  const lat = parseFloat(req.query.lat) || 38.9897;
  const lng = parseFloat(req.query.lng) || -76.9378;
  const miles = parseFloat(req.query.miles) || 2;
  const meters = Math.round(miles * 1609);          // Overpass wants meters

  // Strip anything that isn't a letter/underscore so users can't inject query code
  const diet = (req.query.diet || '').replace(/[^a-z_]/gi, '');
  const dietFilter = diet ? `["diet:${diet}"="yes"]` : '';

  // Overpass query language:
  // nwr = nodes, ways and relations (restaurants are sometimes mapped as buildings)
  // around:meters,lat,lng = within that radius of the point
  // out center 30 = return up to 30 results, with a center point for buildings
  const query = `[out:json][timeout:25];
nwr["amenity"="restaurant"]${dietFilter}(around:${meters},${lat},${lng});
out center 30;`;

  try {
    const servers = [
      'https://overpass-api.de/api/interpreter',
      'https://overpass.private.coffee/api/interpreter',
      'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
      'https://overpass.kumi.systems/api/interpreter',
    ];
    let json = null;
    for (const url of servers) {
      try {
        const response = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            'Accept': '*/*',
            'User-Agent': 'GroupFoodFinder/1.0 (INST377 class project)',
          },
          body: 'data=' + encodeURIComponent(query),
          signal: AbortSignal.timeout(8000),
        });
        if (!response.ok) throw new Error(`status ${response.status}`);
        json = await response.json();
        break;
      } catch (err) {
        console.log(`Overpass server failed (${url}): ${err}`);
      }
    }
    if (!json) throw new Error('All Overpass servers failed');

    const places = json.elements
      .filter((e) => e.tags && e.tags.name)
      .map((e) => ({
        id: e.id,
        name: e.tags.name,
        cuisine: e.tags.cuisine || 'unknown',
        lat: e.lat || (e.center && e.center.lat),
        lng: e.lon || (e.center && e.center.lon),
        hours: e.tags.opening_hours || null,
        outdoorSeating: e.tags.outdoor_seating || null,
        vegan: e.tags['diet:vegan'] || null,
        vegetarian: e.tags['diet:vegetarian'] || null,
      }));
    res.json(places);  } catch (err) {
    console.log(`Overpass error: ${err}`);
    res.status(500).json({ message: 'Could not load restaurants. Try again in a moment.' });
  }
});

// ENDPOINT 2: read from database
app.get('/presets', async (req, res) => {
  const { data, error } = await supabase.from('presets').select(); // SELECT * FROM presets
  if (error) {
    console.log(`Error: ${JSON.stringify(error)}`);
    return res.status(500).json({ message: 'Could not load presets' });
  }
  res.json(data);
});

// ENDPOINT 3: write to database
app.post('/presets', async (req, res) => {
  const { name, diet, maxDistanceMiles } = req.body;   // pull fields out of the JSON body
  if (!name) {
    return res.status(400).json({ message: 'Preset name is required' }); // 400 = bad request
  }

  const { data, error } = await supabase
    .from('presets')
    .insert([{ name, diet, max_distance_miles: maxDistanceMiles }]) // column names match the SQL table
    .select();                                          // .select() returns the saved row
  if (error) {
    console.log(`Error: ${JSON.stringify(error)}`);
    return res.status(500).json({ message: 'Could not save preset' });
  }
  res.json(data);
});

app.listen(port, () => {
  console.log(`App is available on port: ${port}`);
});

module.exports = app;
# Group Food Finder

## Description
A web app that helps groups find restaurants that fit everyone's diet, budget,
and distance limits. Users search nearby restaurants, filter by diet and
distance, and save filter presets.

## Target Browsers
Latest desktop Chrome, Safari, Firefox and Edge. 

## Developer Manual
See the Developer Manual section below, or [docs/developer-manual.md](docs/developer-manual.md).

---

# Developer Manual

## Install
1. Clone the repo: `git clone <your-repo-url>`
2. Run `npm install`
3. Create a `.env` file in the root:
   SUPABASE_URL=...
   SUPABASE_KEY=...
4. Create the `presets` table in Supabase (SQL in docs/developer-manual.md).

## Run
`npm start`, then open http://localhost:3000

## Tests
There are no automated tests yet. Manual testing: open each page and confirm
all three endpoints work.

## API Endpoints
| Method | Route | What it does |
|---|---|---|
| GET | /places?lat&lng&miles&diet | Searches OpenStreetMap (Overpass) and returns cleaned restaurant data |
| GET | /presets | Returns all saved presets from Supabase |
| POST | /presets | Saves a preset. Body: `{ name, diet, maxDistanceMiles }` |

## Known Bugs
- The Overpass API can be slow or return errors when busy.
- Many restaurants are missing hours or diet tags in the map data.
- Presets are shared by all users (no accounts yet).

## Roadmap
- User accounts and private presets
- Grocery page using Open Food Facts
- Group member profiles and match scoring
- Caching Overpass results

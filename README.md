# Tabi Atlas

A React trip map for Japan 2027 with places across Japan, including area outlines, transit directions, photos and ticket options where available.

## Run locally

Use Node 22 and npm. Run `npm ci`, then `npm run dev`. Open the URL Vite prints. Run `npm run build` for a production build in `dist/` or `npm run preview` to serve that build locally.

## Map providers

The default map uses Leaflet and MapLibre with OpenFreeMap's blue-gray Fiord vector basemap. The style hides the basemap's rail lines so the three rail overlays control track visibility. A simplified central Tokyo orientation map sits below the basemap if the network or WebGL is unavailable.

To use Google Maps, enable Maps JavaScript API and billing in your Google Cloud project. Create a browser key, restrict it to Maps JavaScript API and the HTTP referrers for your local development and published sites. For example, allow `http://127.0.0.1:5173/*` and `https://YOUR-USER.github.io/*`. Set quotas appropriate to your budget. Copy `.env.example` to `.env.local`, set `VITE_GOOGLE_MAPS_API_KEY`, then restart Vite or rebuild. Browser keys appear in the served JavaScript by design.

[Google Maps setup](https://developers.google.com/maps/documentation/javascript/get-api-key) · [Pricing](https://developers.google.com/maps/billing-and-pricing/pricing)

## Rail layers

Toggle the layers on the map. They start off on a fresh link. Each layer loads when selected and in zoom range.

| Layer | Color | Coverage |
| --- | --- | --- |
| Shinkansen | Pink | Active railway ways tagged high-speed or named Shinkansen. |
| Major rail | Blue | Conventional rail ways tagged as main lines. Zoom level 7 and closer. |
| Minor rail | Amber | Other mapped rail, including branches and urban rail. Zoom level 10 and closer. |

The three rail GeoJSON files in `public/rail/` come from the [Geofabrik Japan extract](https://download.geofabrik.de/asia/japan.html) and are available under the [Open Database License](https://www.openstreetmap.org/copyright). Local development and GitHub Pages both use these checked-in files. To refresh them, install Osmium and Python 3, run `bash scripts/build-rail-data.sh`, and commit the updated GeoJSON. You can pass a local Japan `.osm.pbf` as the first argument to reuse an extract.

## Publish on GitHub Pages

1. Place this project in a public GitHub repository with a `main` branch.
2. In **Settings → Pages → Build and deployment**, select **GitHub Actions**.
3. To deploy with Google Maps, set the repository Actions secret `VITE_GOOGLE_MAPS_API_KEY`. An empty key selects OpenStreetMap.
4. Push to `main` or run **Deploy trip atlas** under Actions. The job reports the published URL. The build uses relative asset URLs so a repository subpath works.

The deployed data and notes are public. Keep accommodation booking references and personal details elsewhere.

## Add or edit a place

Edit `src/data/places.json`. Array order sets the default list order. The first image is the card cover. Adding tags automatically adds them to the filter menu. Each place has a stable ID that future votes and routes can reference.

| Field | Format |
| --- | --- |
| id, name, neighborhood, description | Nonempty strings. Use a unique, stable slug for the ID. |
| lat, lng | Numeric latitude and longitude. For an area, pick a label position inside its boundary. |
| types | One or more of Do, Eat, Stay, Explore. The first type sets a point’s color. |
| tags | Array of strings. Reuse an existing tag when possible. |
| japanese, notes, transit | Optional strings. Keep group notes in the JSON. |
| website | Optional absolute HTTP or HTTPS URL. The place modal shows a Visit website link when provided. |
| hours | Optional object with a `summary` in Japan local time and a `source` URL pointing to the published hours. Use the date-specific calendar for venues with variable hours. |
| images | Optional array of objects with url, alt, credit and source. Credit and source appear in the modal. Local images can live in public/photos with relative URLs such as ./photos/temple.jpg. |
| boundary | Required for Explore. Supply at least three perimeter vertices in order as [latitude, longitude]. The outlines in the trip data are approximate. |
| prices | Optional array of price objects in display order. Each entry needs a nonnegative numeric `jpy` amount and can include a `title` and `description`. Omit the field or use an empty array to hide Pricing. |

For example, a place can have two ticket options:

```json
"prices": [
  { "title": "General admission", "jpy": 2500 },
  { "title": "VIP ticket", "description": "Includes early entry", "jpy": 6000 }
]
```

Existing records with a single `price` object still work. Use `prices` for new records.
The app calculates approximate USD amounts at runtime using `jpyPerUsd` in `src/config.js`. Update that setting to refresh the rate for every place.

A prompt for routine updates:

> Add the following places to src/data/places.json. Preserve existing IDs and records, reuse types and tags, verify coordinates and transit access, and include photo sources and license credits. Supply an ordered boundary for each Explore area. Leave uncertain prices out. Run npm run check:data.

Type, Tags and search must all match. Selected terms inside Type or Tags match any term. Search covers names, Japanese names, neighborhoods, tags and types, ignoring Latin accents. Suggestions cover the full filtered collection and move the map to the chosen place. The map opens and resets to fit all saved places. The sidebar responds to the current map bounds, including partially visible polygons. On mobile, the Places button switches between the viewport’s list and map.

## Share a view

Copy the address bar after applying filters or opening a place. A link can include filters and a place together.

| Parameter | Format |
| --- | --- |
| `type` | A place type. Repeat for multiple types. |
| `tag` | A tag name. Repeat for multiple tags. |
| `q` | Search text. |
| `place` | The stable place ID from `places.json`. Opens its detail dialog. |
| `rail` | `shinkansen`, `major`, or `minor`. Repeat to enable multiple layers. |

For example, use `?type=Explore&tag=City` to show the cities or `?place=kyoto` to open Kyoto.

## Project layout

- `src/main.jsx` contains the filters, cards and detail dialog.
- `src/MapPanel.jsx` connects React to the map controls.
- `src/mapEngines.js` handles Google Maps and Leaflet.
- `src/places.js` handles filtering and viewport geometry.
- `src/style.css` contains the responsive Tokyo Night theme.
- `public/vendor/` contains the keyless map engine and its license.

Group submissions, voting and route planning can use the stable POI IDs in a later version. For a small group, proposed JSON changes through GitHub pull requests provide a reviewable submission path.

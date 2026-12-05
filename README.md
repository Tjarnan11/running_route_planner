# Running Route Planner

Choose a starting point on the map, enter a target distance, and generate a walking loop. The server checks up to six pedestrian round trips and displays the best suitable one with its measured distance. It rejects routes that miss the target by more than 10%, use a ferry, retrace too much path, or have implausible geometry.

## Run locally

1. Install dependencies with `npm install`.
2. Get an API key from [openrouteservice](https://openrouteservice.org/dev/#/signup) and put `ORS_API_KEY=your-key` in `.env.local` at the project root. Do not prefix it with `VITE_`.
3. Start the development server with `npm run dev`.
4. Open the local URL printed by Vite. Click the map to choose a starting point, enter 5 or 6 km, and select **Generate loop**.

Try starts in central Stockholm, near Hagaparken, on Djurgården, and around Slottsskogen in Gothenburg. Check the route and distance on a desktop and narrow mobile screen. A start without suitable paths should show an explanation. Each generation may use up to six openrouteservice requests; the automated checks use mocked provider data, while the live sample results are recorded in [ROADMAP.md](ROADMAP.md).

Run `npm test` for the routing checks and `npm run build` to check TypeScript and create a production build. `npm run preview` also serves the local route endpoint when `ORS_API_KEY` is configured.

MapLibre GL JS renders the map and OpenFreeMap supplies its style and tiles. The Vite development and preview servers keep `ORS_API_KEY` server-side and forward route requests to the current `api.heigit.org/openrouteservice` API. A static deployment of `dist/` alone cannot generate routes. The planned public deployment needs a small server-side endpoint, such as a Cloudflare Worker, with usage limits.

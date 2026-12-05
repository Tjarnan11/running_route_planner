# Running Route Planner roadmap

## Vision and MVP

Build a free, mobile-friendly web app that turns a chosen start point and target distance into sensible running loops. The MVP should let a runner generate a loop, compare distinct alternatives, and adjust it with waypoints. Routes should use pedestrian-accessible ways, avoid ferries, show their actual distance, and handle cases where a suitable route cannot be found. Small distance deviations are acceptable when they produce a better run.

## Current state

- React, TypeScript, and Vite are set up with a production build command.
- MapLibre GL JS displays an OpenFreeMap map, initially centered on Stockholm, with zoom controls.
- Clicking the map places or moves a starting marker and shows its coordinates.
- A 1–30 km distance input searches up to six foot-walking round trips through a local server endpoint. The app draws the best suitable route, shows its measured distance, and explains when none qualifies.
- The local endpoint keeps the openrouteservice key off the client. It requests ferry avoidance, checks the returned waytypes for ferries, and rejects routes with excessive retracing, very narrow shapes, implausible geometry, or more than 10% distance error.
- Waypoint editing, alternatives, a production API proxy, and deployment setup are still pending.

## MVP milestones

1. **Generate one complete loop — implemented and live backend tested.** Added the distance input, generate action, provider-facing server module, map route display, measured distance, loading state, and useful failure states. Automated checks cover 5 km and 6 km requests, ferry avoidance, distance tolerance, and loop closure. Real backend requests use the current HeiGIT endpoint. Cross-device map review remains.
   - **Accept when:** A user can choose a start, request 5 km or 6 km, and see a route returning to that start with its measured distance, or a clear explanation that no route was found. Test several urban and park starts on desktop and mobile. Use an initial target of within 10% of the requested distance; revise it after real route trials.
   - **Live backend trial (2026-12-05):** Six requests across central Stockholm, Hagaparken edge, and Djurgården returned one accepted loop (Djurgården, 6 km target → 6.58 km) and five clear distance-tolerance errors. Four additional direct provider samples missed their targets by 11.5%, 13.2%, 15.3%, and 46.2%. Keep the initial 10% limit until the routes have been reviewed visually; desktop and mobile map checks remain.
2. **Make generated routes suitable for running — implemented and live backend tested.** The server compares up to six seeded round trips, varies the number of shaping points, and picks the closest route that passes quality checks. It requests `foot-walking` and ferry avoidance, then verifies complete waytype data and rejects any ferry section. Geometry checks reject excessive repeated edges, very narrow loops, large coordinate jumps, distance mismatches, and open loops. On-map path review remains.
   - **Accept when:** A small set of documented test locations produces plausible loops without ferry crossings or obvious repeated out-and-back stretches; unsuitable results are rejected rather than shown as good routes.
   - **Live backend trial (2026-12-05):** All seven requests below passed the distance, closure, geometry, and ferry checks. Results may change as routing data changes.
   - **Gothenburg follow-up:** A nearby user-supplied start initially returned no 5 km loop and a 5.63 km loop for a 6 km request. Two additional bounded seeds found 5.11 km and 6.03 km routes at that start; verify their shape on the map before accepting them as good running routes.

     | Start (longitude, latitude) | Target | Returned |
     | --- | ---: | ---: |
     | Slottsskogen, Gothenburg (11.9467, 57.6859) | 5 km | 4.98 km |
     | Slottsskogen, Gothenburg (11.9467, 57.6859) | 6 km | 6.25 km |
     | Central Gothenburg (11.9730, 57.7089) | 5 km | 5.04 km |
     | Central Gothenburg (11.9730, 57.7089) | 6 km | 6.07 km |
     | Central Stockholm (18.0632, 59.3346) | 5 km | 4.86 km |
     | Hagaparken edge (18.0402, 59.3476) | 6 km | 5.52 km |
     | Djurgården (18.1273, 59.3261) | 6 km | 6.58 km |
3. **Offer meaningful alternatives.** Generate multiple candidates in different directions and filter near-duplicates. Let users switch between them while keeping the same start and target distance.
   - **Accept when:** At least two visibly different routes appear where the local path network allows it, each with its own distance; limited choice is explained where it does not.
4. **Customize with waypoints.** Let users add, move, and remove pass-through points, then regenerate while aiming for the target distance.
   - **Accept when:** A user can change a generated loop with a waypoint, see the updated route and distance, and remove the waypoint to try again. Invalid or unreachable waypoint requests show a clear error.
5. **Prepare the public MVP.** Make controls usable on narrow touch screens, add basic accessibility and error handling, and deploy a public version with protected routing credentials and usage limits.
   - **Accept when:** The main flow works on common desktop and mobile browsers; the routing key is absent from browser assets and requests; a public deployment can be used without a local setup; and usage stays within the chosen free-tier limits during a small trial.

## Technical risks and decisions

- **Routing capability and limits:** The pedestrian round-trip request works at `api.heigit.org/openrouteservice/v2/directions/foot-walking/geojson`; the former `api.openrouteservice.org` URL has been removed. Validate waypoints, request quotas, and route geometry more fully before relying on them. Keep provider-specific requests and responses out of map/UI components so a provider change stays contained.
- **Ferries and path quality:** `foot-walking` with `avoid_features: ["ferries"]` excludes ferry ways in the request. The returned `waytype` data is checked for ferry value 9 before showing a route. These checks depend on openrouteservice and OpenStreetMap data; visually inspect representative routes for awkward paths.
- **API key security:** Browser-bundled environment variables are visible to users. The Vite development and preview servers now proxy local routing calls using `ORS_API_KEY`. Use a small Cloudflare Worker or equivalent server-side endpoint for public deployment; add rate limiting or equivalent abuse controls.
- **Free operation:** Confirm current OpenFreeMap, openrouteservice, and Cloudflare terms, quotas, and free-tier limits before launch. Keep requests bounded and avoid assuming that free tiers will cover unrestricted public traffic.

## Next implementation task

Review the milestone 2 routes on the map at the documented starts and at the Gothenburg start that previously failed. Check desktop and mobile displays, pedestrian access, and any awkward path sections; adjust the quality thresholds only if real routes warrant it. Do not start milestone 3 until this review is complete.

## After the MVP

Save favorite routes, export GPX, extend an existing loop to a new distance, and allow users to mark roads or areas to avoid. Prioritize these from actual usage; preserve the option to add an iOS client later without building one now.

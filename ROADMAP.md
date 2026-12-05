# Running Route Planner roadmap

## Vision and MVP

Build a free, mobile-friendly web app that turns a chosen start point and target distance into sensible running loops. The MVP should let a runner generate a loop, compare distinct alternatives, and adjust it with waypoints. Routes should use pedestrian-accessible ways, avoid ferries, show their actual distance, and handle cases where a suitable route cannot be found. Small distance deviations are acceptable when they produce a better run.

## Current state

- React, TypeScript, and Vite are set up with a production build command.
- MapLibre GL JS displays an OpenFreeMap map, initially centered on Stockholm, with zoom controls.
- Clicking the map places or moves a starting marker and shows its coordinates.
- A 1–30 km distance input requests one foot-walking round trip through a local server endpoint. The app draws the route, shows its measured distance, and explains missing or unusable routes.
- The local endpoint keeps the openrouteservice key off the client, requests ferry avoidance, and rejects routes that are not closed or miss the target by more than 10%.
- Waypoint editing, alternatives, a production API proxy, and deployment setup are still pending.

## MVP milestones

1. **Generate one complete loop — implemented; visual acceptance pending.** Added the distance input, generate action, provider-facing server module, map route display, measured distance, loading state, and useful failure states. Automated checks cover 5 km and 6 km requests, ferry avoidance, distance tolerance, and loop closure. Real backend requests now use the current HeiGIT endpoint.
   - **Accept when:** A user can choose a start, request 5 km or 6 km, and see a route returning to that start with its measured distance, or a clear explanation that no route was found. Test several urban and park starts on desktop and mobile. Use an initial target of within 10% of the requested distance; revise it after real route trials.
   - **Live backend trial (2026-12-05):** Six requests across central Stockholm, Hagaparken edge, and Djurgården returned one accepted loop (Djurgården, 6 km target → 6.58 km) and five clear distance-tolerance errors. Four additional direct provider samples missed their targets by 11.5%, 13.2%, 15.3%, and 46.2%. Keep the initial 10% limit until the routes have been reviewed visually; desktop and mobile map checks remain.
2. **Make generated routes suitable for running.** Improve loop shape and distance selection, reject obvious backtracking or impossible segments, and establish ferry avoidance. Check pedestrian access and route geometry against representative cases.
   - **Accept when:** A small set of documented test locations produces plausible loops without ferry crossings or obvious repeated out-and-back stretches; unsuitable results are rejected rather than shown as good routes.
3. **Offer meaningful alternatives.** Generate multiple candidates in different directions and filter near-duplicates. Let users switch between them while keeping the same start and target distance.
   - **Accept when:** At least two visibly different routes appear where the local path network allows it, each with its own distance; limited choice is explained where it does not.
4. **Customize with waypoints.** Let users add, move, and remove pass-through points, then regenerate while aiming for the target distance.
   - **Accept when:** A user can change a generated loop with a waypoint, see the updated route and distance, and remove the waypoint to try again. Invalid or unreachable waypoint requests show a clear error.
5. **Prepare the public MVP.** Make controls usable on narrow touch screens, add basic accessibility and error handling, and deploy a public version with protected routing credentials and usage limits.
   - **Accept when:** The main flow works on common desktop and mobile browsers; the routing key is absent from browser assets and requests; a public deployment can be used without a local setup; and usage stays within the chosen free-tier limits during a small trial.

## Technical risks and decisions

- **Routing capability and limits:** The pedestrian round-trip request works at `api.heigit.org/openrouteservice/v2/directions/foot-walking/geojson`; the former `api.openrouteservice.org` URL has been removed. Validate waypoints, request quotas, and route geometry more fully before relying on them. Keep provider-specific requests and responses out of map/UI components so a provider change stays contained.
- **Ferries and path quality:** A pedestrian profile may still return undesirable crossings or awkward loops. Verify whether the provider can exclude ferries; otherwise detect and reject them, and explain when no suitable route is available.
- **API key security:** Browser-bundled environment variables are visible to users. The Vite development and preview servers now proxy local routing calls using `ORS_API_KEY`. Use a small Cloudflare Worker or equivalent server-side endpoint for public deployment; add rate limiting or equivalent abuse controls.
- **Free operation:** Confirm current OpenFreeMap, openrouteservice, and Cloudflare terms, quotas, and free-tier limits before launch. Keep requests bounded and avoid assuming that free tiers will cover unrestricted public traffic.

## Next implementation task

Finish milestone 1 by inspecting the generated route and failure states on desktop and mobile at several urban and park starts. Use the live trial results to decide whether the 10% target should change. Milestone 2 has not started.

## After the MVP

Save favorite routes, export GPX, extend an existing loop to a new distance, and allow users to mark roads or areas to avoid. Prioritize these from actual usage; preserve the option to add an iOS client later without building one now.

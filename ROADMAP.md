# Running Route Planner roadmap

## Vision and MVP

Build a free, mobile-friendly web app that turns a chosen start point and target distance into sensible running loops. The MVP should let a runner generate a loop, compare distinct alternatives, and adjust it with waypoints. Routes should use pedestrian-accessible ways, avoid ferries, show their actual distance, and handle cases where a suitable route cannot be found. Small distance deviations are acceptable when they produce a better run.

## Current state

- React, TypeScript, and Vite are set up with a production build command.
- MapLibre GL JS displays an OpenFreeMap map, initially centered on Stockholm, with zoom controls.
- Clicking the map places or moves a starting marker and shows its coordinates.
- There is no distance input, route generation or display, routing provider integration, waypoint editing, API proxy, or deployment setup yet.

## MVP milestones

1. **Generate one complete loop.** Add a distance input and generate action. Put routing calls behind a small provider-facing module, request a pedestrian route through openrouteservice, and draw the returned loop and actual distance on the map. Show loading and useful failure states.
   - **Accept when:** A user can choose a start, request 5 km or 6 km, and see a route returning to that start with its measured distance, or a clear explanation that no route was found. Test several urban and park starts on desktop and mobile. Use an initial target of within 10% of the requested distance; revise it after real route trials.
2. **Make generated routes suitable for running.** Improve loop shape and distance selection, reject obvious backtracking or impossible segments, and establish ferry avoidance. Check pedestrian access and route geometry against representative cases.
   - **Accept when:** A small set of documented test locations produces plausible loops without ferry crossings or obvious repeated out-and-back stretches; unsuitable results are rejected rather than shown as good routes.
3. **Offer meaningful alternatives.** Generate multiple candidates in different directions and filter near-duplicates. Let users switch between them while keeping the same start and target distance.
   - **Accept when:** At least two visibly different routes appear where the local path network allows it, each with its own distance; limited choice is explained where it does not.
4. **Customize with waypoints.** Let users add, move, and remove pass-through points, then regenerate while aiming for the target distance.
   - **Accept when:** A user can change a generated loop with a waypoint, see the updated route and distance, and remove the waypoint to try again. Invalid or unreachable waypoint requests show a clear error.
5. **Prepare the public MVP.** Make controls usable on narrow touch screens, add basic accessibility and error handling, and deploy a public version with protected routing credentials and usage limits.
   - **Accept when:** The main flow works on common desktop and mobile browsers; the routing key is absent from browser assets and requests; a public deployment can be used without a local setup; and usage stays within the chosen free-tier limits during a small trial.

## Technical risks and decisions

- **Routing capability and limits:** Validate openrouteservice's current support for round trips, distance targets, waypoints, pedestrian profiles, request quotas, and route geometry before relying on them. Keep provider-specific requests and responses out of map/UI components so a provider change stays contained.
- **Ferries and path quality:** A pedestrian profile may still return undesirable crossings or awkward loops. Verify whether the provider can exclude ferries; otherwise detect and reject them, and explain when no suitable route is available.
- **API key security:** Browser-bundled environment variables are visible to users. Use a small server-side proxy, such as a Cloudflare Worker, for the routing key before public use; add rate limiting or equivalent abuse controls.
- **Free operation:** Confirm current OpenFreeMap, openrouteservice, and Cloudflare terms, quotas, and free-tier limits before launch. Keep requests bounded and avoid assuming that free tiers will cover unrestricted public traffic.

## Next implementation task

Start milestone 1 with a narrow routing spike: verify the routing service's loop, pedestrian, distance, and ferry controls using a few representative start points. Then add a minimal routing module, a distance input and generate action, and map rendering for one route. Display the returned distance and a failure message when no usable loop is available. Decide how to keep the API key off the client before connecting live routing, with a small Cloudflare Worker proxy as the preferred public-deployment path.

## After the MVP

Save favorite routes, export GPX, extend an existing loop to a new distance, and allow users to mark roads or areas to avoid. Prioritize these from actual usage; preserve the option to add an iOS client later without building one now.

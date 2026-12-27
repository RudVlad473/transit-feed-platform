# Serve the console's page from Vercel; console-server keeps the API alone

Status: accepted 2026-12-27. The move is the user's decision of 2026-12-12 (success criterion SC-7 of Phase 06.2). The choices named `VC-` below were made in an unattended run and are listed, with how to change each, in `.planning/phases/06.2-console-on-vercel/06.2-DECISIONS.md`.

## Context

The page was part of the server: an init container of its own image copied the built files into the `console-server` pod, which served them beside the event stream. The user's words: "deploy frontend to vercel (both prod and nonprod) to not host it ourselves and free up the machine". Two earlier decisions bound the form. The browser calls the server's API directly and not through a Vercel rewrite, the server allows Vercel's origin and the per-visitor limits stay (D-14). Nonprod's page calls nonprod and prod's calls prod (D-15).

## Considered Options

Where the page is served:

- **Vercel, static files, Hobby plan (chosen).** Pros: the server holds and serves no file of the page; one image fewer to build, scan and publish. Cons: a second company in the path of the page; two addresses in each environment; the page and the server are no longer released as one.
- **Stay on `console-server`.** Pros: one address, one release, no third party. Not taken: it is what the user asked to end. How much memory the move frees was expected to be about none, and is measured by plan 06.2-05.

How the projects and their builds are arranged:

- **Two Git-linked projects, one for each environment, each building its own branch (chosen, VC-01, VC-02).** No credential is stored. `gate.yml` moves `console-prod` to a released commit and stays red until the page names it (VC-10).
- **One project with production and preview environments.** One place for settings, but both addresses share them, and a commit deployed to both may be built once with one environment's values.
- **Production from `main` at once.** Not taken: the page would go ahead of the gate. A Deployment Check on the job `publish` would hold it and needs a dashboard form, which is the user's.
- **A CLI deploy or a deploy hook from CI.** Not taken: each needs a secret that a logged-in person makes, stored in GitHub.

How the browser is allowed to call the server:

- **A CORS filter in `console-server` (chosen, VC-04).** Exact origins, GET, no credentials, ahead of every filter that answers by itself, so a refusal of the server's is readable too. Traefik's own answers (429 of its limits, 502 during a rollout) carry no CORS header: the page sees a failed request, without the status or `Retry-After`.
- **A Traefik middleware.** Not taken: the tunnel does not pass Traefik, so local and browser tests would have none. Both together double the header, which browsers refuse.

What the server's old address does:

- **A temporary redirect (302) from `/` to the environment's page, the query kept; every other path outside the API is 404 (chosen, VC-11).**
- **A permanent redirect (308).** Not taken: browsers keep it, so a later move, or a page back on the server, would not reach them.
- **A redirect in Traefik.** Not taken: Flux applies the stage `services` before `front`, which leaves a gap, and the tunnel does not pass Traefik.
- **No redirect.** Not taken: every bookmark would break.

## Decision

- Nonprod's page is `https://nonprod-hsl-rudvlad473.vercel.app/`, prod's `https://hsl-rudvlad473.vercel.app/` ([NONPROD.md](../../engineering-practices/NONPROD.md#the-consoles-page), [PROD.md](../../engineering-practices/PROD.md#the-page-on-vercel)).
- `console-server` is an API. One setting, `platform.page.url`, names the page: that origin may read `/api/`, and `/` redirects to it. It has no default, so a server without it does not start.
- The page's security headers are `services/console-client/vercel.json`. The server's policy admits nothing, since no answer of it is a page.
- The image `console-client`, its Dockerfile and the init container are gone. Its package on ghcr.io stays with its old images and nothing is pushed to it (VC-14): releases up to the last one with the page name those images.

## Consequences

- Each environment has two public addresses, the server's and Vercel's.
- A page and its server are released minutes apart: at release 0.51.0 the page was live 180 s before the server's stage was Ready. A change of the API has to work with the page of the release before and after it.
- Hobby's limits apply, 100 GB of data transfer a month and 100 deployments a day among them, and Vercel can pause a team that exceeds them.
- Vercel's terms allow the Hobby plan "for your personal or non-commercial use" only, and let Vercel disable a deployment at its discretion. A commercial use of this project needs a paid plan or another host.
- Vercel's availability and firewall are now between a visitor and the map. On 2026-12-27 its firewall answered one machine 403 for some minutes after some dozens of requests; the job that waits for a release's page asks every 3 s, so it could turn red for that reason alone.
- The page's policy names both servers, so prod's page is allowed to call nonprod (VC-06).
- Some settings live only in Vercel and are listed in the two runbooks.
- Memory freed on the server: none that could be measured (2026-12-27). On nonprod the difference was inside the spread of two earlier pods; prod's server held 27 MiB more afterwards, in a window with more feed load. The reservation is 384 MiB before and after. What went is disk: 3.3 MB in each pod and one page image for each release (`.planning/phases/06.2-console-on-vercel/06.2-MEASUREMENTS.md`).
- Unwind trigger: the Hobby plan ends or stops covering this use and no paid plan is taken, or Vercel keeps the page from visitors or keeps releases red. Then the page goes back to a server.
- Exit cost: the page is static files that call one origin, so any static host can take it: a new host, its headers, and `platform.page.url`. Putting it back into the pod restores the Dockerfile, the init container and the static resource settings from Git. Estimated hours to a day.

Sources:

- https://vercel.com/legal/terms, section "Hobby Plan" — fetched 2026-12-27 (primary-docs, terms).
- https://vercel.com/docs/plans/hobby and https://vercel.com/docs/limits/fair-use-guidelines — fetched 2026-12-27 (primary-docs).
- `.planning/phases/06.2-console-on-vercel/06.2-01-SUMMARY.md` to `06.2-03-SUMMARY.md`: the projects, the redirect's precondition, the release readings and the firewall (this repository).
- `.planning/phases/06.2-console-on-vercel/06.2-CONTEXT.md`: D-14 and D-15 (this repository).

# X-09: the checks

Answer each check pass or fail for every route the diff adds or changes, and cite its number in a finding. The routes are the `@…Mapping` paths of `console-server` and the FastAPI paths of `refinement-processor`. Health and metrics endpoints are out of scope.

| # | Check | Pass | Fail | From |
| --- | --- | --- | --- | --- |
| 1 | The path starts `/api/v1/` | `/api/v1/snapshots` | `/snapshots` | this project |
| 2 | A segment holds only ASCII letters and digits, begins lower case and joins words in `camelCase` | `vehiclePositions` | `vehicle-positions`, `vehicle_positions` | [AIP-122](https://google.aip.dev/122) |
| 3 | A collection is a plural noun; a plural is not coined for a word without one | `snapshots` | `snapshot`, `infos` | AIP-122 |
| 4 | A resource that exists exactly once is a singular noun with no ID | `serverTime` | `serverTimes` | [AIP-156](https://google.aip.dev/156) |
| 5 | A segment names what the caller receives, in the glossary's words (`X-01`), not how or where it is stored | `recordingHistory` | `lakeRows`, `bufferedPositions` | this project |
| 6 | A single resource is read by `GET` on its own path; its name is a path segment, and query parameters only shape the answer | `/trips/{trip}` | `/trips?id=…` | [AIP-131](https://google.aip.dev/131) |
| 7 | A read that checks 6 cannot express is a custom method: `:verb` in `camelCase` after the collection or resource, `GET` when it changes nothing, with no standard verb (`get`, `list`, `create`, `update`, `delete`) and no preposition | `snapshots:lookup?at=…` | `snapshots/getByTime`, `snapshots:findByTime` | [AIP-136](https://google.aip.dev/136) |

## Not adopted

Do not report any of these.

- Field names of JSON payloads and query parameters: they stay `snake_case`, as the files in `contracts/` hold them.
- The AIP error body (AIP-193) and pagination (AIP-158).
- The `name` field on every resource, and the standard `Create`, `Update` and `Delete` methods: the API only reads.

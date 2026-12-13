# #054 Weather API — Intermediate

An in-browser **mock** REST API with a developer console. Every response is simulated locally with seeded sample data — no server is contacted, no real weather is returned, and the base URL is shown honestly as `mock://weather/v1`.

## Endpoints
| Method | Path | Description |
|---|---|---|
| GET | `/v1/current?city=Tadipatri&units=c\|f` | Current simulated conditions |
| GET | `/v1/forecast?city=Hyderabad&days=5` | Daily forecast, `days` 1–7 |
| GET | `/v1/cities` | All 10 cities in the mock dataset |
| GET | `/v1/cities/{name}` | One city's metadata |
| GET | `/v1/alerts?city=Kochi` | Simulated alerts derived from the day's figures |
| POST | `/v1/subscriptions` | Create alert subscription, JSON body `{"city","email"}` returns 201 |
| GET | `/v1/subscriptions` | List locally stored subscriptions |
| DELETE | `/v1/subscriptions/{id}` | Delete a subscription |

## Features
- Clickable endpoint catalogue that fills the request builder, with per-endpoint documentation line
- Editable method, path + query string, and JSON body; simulated network latency with response time shown
- Syntax-highlighted pretty JSON responses, status pill, copy-JSON and copy-as-cURL buttons (cURL clearly marked as a mock URL)
- Realistic error handling with structured error bodies (`error.code`, `message`, `hint`): 400 missing/invalid parameter or malformed JSON, 401 missing/wrong API key, 404 unknown city/endpoint/subscription, 405 wrong method, 201 on creation
- Fake `X-API-Key` auth (demo key `demo-key-123`) so you can deliberately trigger a 401 — the key is never transmitted anywhere
- Units conversion (°C/km-h and °F/mph) done server-side-style in the mock router
- Subscriptions and request history persist in `localStorage`; deterministic seeded weather per city + date

## How to run
Open `index.html` in any modern browser. Works from `file://`, no internet needed.

## Tech
Single self-contained HTML file: inline CSS, vanilla JavaScript mock router (path/query parsing, validation, status codes), seeded RNG, `localStorage`. No CDN, no network calls.

## Honest limits
- This is a mock for learning API shapes — it is not a hosted API, other programs cannot call it, and the weather figures are invented.
- Auth, latency, and rate behaviour are simplified; a real API would need a server, real keys, HTTPS, and rate limiting.
- Subscriptions live only in this browser; no emails are ever sent.

Built by MITHAIGHAR TOUFIQ

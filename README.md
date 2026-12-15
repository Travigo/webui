# Travigo Web Interface

## Getting Started
```sh
npm i
npm run dev
npm run build
npm run serve
```

## Homepage departures

Nearby uses location permission; Saved uses the signed-in user's saved stops. The homepage combines at most five compact stop boards, with two concurrent requests. It does not poll departure boards in the background, keeps partial results when a stop fails, and offers a manual refresh. The stop list keeps the existing descriptions and distances, and Network summary remains on the homepage.

# Travigo Web Interface

## Getting Started
```sh
npm i
npm run dev
npm run build
npm run serve
```

## Homepage departures

Nearby uses location permission and combines at most five compact stop boards, with two concurrent requests. It does not poll departure boards in the background, keeps partial results when a stop fails, and offers a manual refresh. Saved shows the signed-in user's saved journeys and saved stops without loading boards. The nearby stop list keeps the existing descriptions and distances, and Network summary remains on the homepage.

### Auth0 domain

The WebUI uses `auth.travigo.app` by default. To use a different Auth0 domain for a development or test build, set `VITE_AUTH0_DOMAIN` to the hostname only (no scheme or path). This does not change the application client, API audience, or callback URL. Existing cached sessions may continue using tokens from the previous issuer during the migration; the API must accept both issuers before switching the WebUI.

# Crash Game (Angular)

**Author**: Lachezar Dimov

An implementation of a real-time **Crash Game** UI using **Angular** + **SignalR**.

## What this app does

A **Crash Game** is a real-time betting game where:

- A round begins in a **Betting** phase
- The multiplier starts from **1.00x** and rapidly increases in real time
- Players **Place Bet** before the round starts
- Players may **Cashout** during the running phase
- If the round crashes before cashout, the bet is lost (server-side outcome)

This UI focuses on the required real-time and action flow.

## Requirements covered

### UI

- **Multiplier label** with real-time updates
- **Round status label**
  - Betting phase
  - Multiplier updating phase
- **Bet button**
  - Place Bet
  - Cashout
- **Balance label**
- **Reconnect handling**
  - Connected / Reconnecting / Offline
  - Actions gated during disconnects

### Back-end flow

- **Place Bet**
  - REST request acknowledges receipt
  - Bet placement is confirmed via SignalR `creditResult`
- **Cashout Bet**
  - REST request acknowledges receipt
  - Cashout is processed via SignalR `debitResult`

## How to run locally

1. Install dependencies:

   ```bash
   npm install
   ```

2. Start dev server:

   ```bash
   npm start # or: ng serve
   ```

3. Open in a browser:

   - http://localhost:4200/

## Configuration (runtime config, not committed)

1. This repo uses a local runtime config file that is excluded from Git.

   - Copy `src/app/config/runtime-config.example.ts` to `src/app/config/runtime-config.ts`.

2. Configure: `apiBaseUrl`, `hubUrl`, `hubName`, `sessionToken`.

## Authentication

The assignment provides an opaque `sessionToken` (non-JWT).
The back-end expects different formatting for REST vs SignalR.

### REST endpoints

They use the token as a raw Authorization header value:

Authorization: <sessionToken>

### Transactions hub service

SignalR uses `accessTokenFactory()` with the raw token.
This behavior was validated against the back-end: sending REST as Bearer <token> returned "Session not found".

## Architecture overview

A small, test-friendly architecture with clear separation of concerns. Unit tests are not included since they were out of scope for the assignment, but the store/service separation keeps the codebase straightforward to test.

### TransactionsHubService (realtime transport)

- Manages the SignalR connection (connect, reconnect, disconnect) and hub event wiring.
- Listens to hub messages and exposes them to the rest of the app as strongly-typed RxJS observables:

  - `roundUpdate` → `activeRound$` (current round + phase + multiplier)
  - `creditResult` → `creditResult$` (bet accepted / balance updated)
  - `debitResult` → `debitResult$` (cashout processed / balance updated)

- Publishes connection status for the UI:

  - `Connected` / `Reconnecting` / `Offline`

- I chose this approach because of the following reasons:

  - Keeping hub handling in one service avoids duplicating SignalR logic across components.
  - Using typed observables makes message shapes explicit at compile time, improves autocomplete, and reduces runtime bugs from incorrect assumptions about payloads.
  - Automatic reconnect + tuned timeouts help keep the app responsive during short network interruptions and idle periods.

### GameStore (lightweight RxJS store)

- Holds UI state derived from server messages:

* round (from `roundUpdate`)
* balance (from `creditResult` / `debitResult`)
* `confirmedBetReferenceId`
* `pendingAction` (in-flight feedback)
* idempotency map using message sequence

### Design principle:

- `roundUpdate` is the primary source of multiplier and phase state.
- REST calls are treated as "request accepted", not final truth.

### Crash Game Service

- Connects SignalR on page load
- Subscribes to hub streams and updates the store
- Calls REST endpoints for Place Bet / Cashout
- Keeps side-effects and integration logic out of UI components

Console logs are routed through a small Logger service and are enabled only in Angular dev mode via `isDevMode()`.

### UI decisions (spec-aligned, minimal)

The spec requires two functional button states:

- Place Bet
- Cashout

Additionally, this implementation includes short in-between feedback:

- Placing
- Cashing out

Reasoning:

- REST responses only acknowledge receipt.
- Authoritative confirmation arrives asynchronously via SignalR.
- Pending state prevents duplicate clicks and improves clarity.

Actions are disabled when invalid:

- Place bet only during betting phase
- Cashout only during running phase and after bet confirmation
- Disabled when offline/reconnecting or while pending

### Optional hub message

The back-end emits `betsaccepted` (not required by the assignment).
A typed handler is registered to avoid runtime warnings, but it is not used in the UI.

The payload includes additional public bet metadata (e.g. avatar, name, currency, totalBets), but balance updates do not include currency, so the UI displays numeric balance only.

### Styling approach

Styling is intentionally minimal and implemented using component-scoped CSS (Angular component styles) to keep the assignment focused on correctness and real-time behavior. No external UI framework (e.g. TailwindCSS/Material UI) is used to avoid unnecessary dependencies and setup. Small UX improvements such as disabled button states, hover feedback, and tabular numeric rendering are included to improve clarity and reduce visual jitter during live multiplier updates.

## Assumptions / tradeoffs

- I didn’t add NgRx for state management since it’s a single-screen app; a lightweight RxJS store is enough and easy to test.
- The back-end can send multiplier: null during the betting phase, so the UI falls back to 1.00x.
- Balance updates don’t include currency, so the UI displays the numeric balance only.
- When a sequence value is present, messages are handled idempotently to avoid duplicate processing.

## Project structure

```
src/
  app/
    api/            # REST API integration (place bet / cashout)
    config/         # runtime configuration (gitignored)
    services/       # orchestration layer (SignalR + API + store wiring)
    features/
      crash/        # crash game page + feature UI
    realtime/       # SignalR connection + hub event listeners
    shared/         # small utilities (logger)
    state/          # lightweight RxJS store (UI state + derived behavior)
    types/          # back-end message contracts / enums
    ui/             # shared UI components (connection status)
```

## Notes

1. This project prioritizes:

   - Server-driven realtime updates (multiplier, balance, round state)
   - Reconnect handling for unstable networks
   - Clear separation between transport, state, and UI
   - Simple UX that accounts for async confirmations

2. It avoids:

   - Heavy state libraries for a single-screen assignment
   - Extra features not required by the assignment

## About "crash" visualization

The assignment does not require a dedicated "crash/loss" UI indicator.
Crash/loss is a server-side outcome implied by "not cashing out before the round ends".
This implementation focuses on the required multiplier/phase/action/balance/reconnect flow.

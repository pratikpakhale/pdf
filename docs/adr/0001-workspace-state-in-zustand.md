# Workspace state lives in a Zustand store with event-shaped actions

The workbench had grown to five `useState`s and three refs in one 631-line component, with unwritten invariants between them (the selection had to stay a subset of the pages, a ref had to mirror the open documents, one `busy` flag covered both intake and export) and side effects fired from inside state updaters. Bugs came from features interacting through that shared, unguarded state rather than from any single feature being wrong.

We moved the workspace into a Zustand store where actions are named events (`ingest`, `remove`, `startExport`, `applyCrop`) that update every coupled slice in one `set`, the mode is a discriminated union rather than independent booleans, and each action guards its own transitions. Components subscribe to what they need, so a selection toggle no longer re-renders the whole grid.

## Considered options

**Effect.ts** — rejected. Its leverage is typed error channels, dependency injection and composition of fallible async work; our failures were state coordination and geometry maths, which it does not address. The idiom cost would fall on every file for a benefit confined to a few hundred lines of pipeline code, and its React integration would leave two worlds to bridge.

**XState** — rejected for the store itself. The workspace's complexity is data (arrays of pages, a selection, per-page transforms), not modes: the real state chart is four states and fits on a napkin, and everything interesting would end up in a `context` blob updated by what are reducers with extra ceremony. We took the idea — an explicit mode union with guarded transitions — without the dependency. Worth reopening only if the export pipeline grows actor-shaped orchestration (retry a failed page, pause and resume, parallel rendering with aggregated progress).

## Consequences

The store is a module singleton, so it outlives any component — see ADR-0002.

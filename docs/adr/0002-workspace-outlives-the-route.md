# The workspace outlives the workbench route

The workbench used to tear down every open document when its component unmounted, which meant clicking the logo silently discarded the user's work, and an export running at that moment had its documents closed underneath it — surfacing as a generic "Export failed" on a component that no longer existed.

Now that the workspace is a module-level store (ADR-0001) it simply persists for the life of the tab. Leaving the route and coming back keeps the pages; only an explicit Clear releases documents, thumbnails and the OCR worker, and the browser reclaims everything on tab close. This removes the unmount-during-export race outright and makes React StrictMode's double-mount a non-event.

## Consequences

Documents a user loaded and then navigated away from stay in memory until they Clear or close the tab. That is the deliberate trade: bounded by what they chose to open, and preferable to losing their work without being asked. The pdf-lib worker is likewise left running rather than terminated — it holds nothing once its documents are closed, and keeping it warm costs less than spawning another.

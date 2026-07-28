# PDF.

A PDF workbench that runs entirely in the browser. Documents are opened, rearranged and written back out on the device; nothing is uploaded, because there is nowhere to upload it to.

## Language

### The workspace

**Workspace**:
Everything currently loaded — the sources, their pages, what is selected, and how the result should come out.
_Avoid_: session, project, document set

**Source**:
One file the user brought in, once it has been opened. Images become single-page sources at intake, so nothing downstream knows an image was involved.
_Avoid_: document, file, upload

**Page**:
One page of a source, as it sits in the workspace — carrying its position, its turn and its crop. Pages can be reordered, removed and restored independently of the source they came from.

**Turn**:
The rotation the user applied, on top of the page's own intrinsic rotation.
_Avoid_: rotation (that is the page's own), angle

**Crop**:
The kept area of a page, stored in media space so later turns leave it undisturbed.

**Mode**:
What the workspace is doing right now — idle, ingesting, exporting or cropping. Exactly one at a time. A mode of idle or cropping is _editable_: pages can be turned, removed and reordered. Ingesting and exporting are not, because the export planned its outputs from the pages as they stood when it started.
_Avoid_: status, state, busy flag

**Epoch**:
Which workspace a piece of in-flight work belongs to. Clearing the workspace bumps it, so work that outlived its workspace can tell and stand down.
_Avoid_: generation, version

### Getting documents in and out

**Intake**:
Deciding whether a file is something the app can take, and turning it into a source.

**Handoff**:
Files chosen on the landing page, waiting in memory for the workbench to claim. Never serialized, never persisted.

**Intent**:
Which operation the user arrived to perform. It only chooses where the output settings start; the workbench itself is the same room whatever the intent.

**Output config**:
The user's answer to "how should this come out" — format, split, quality, and the finishing touches.
_Avoid_: settings, options, export options

**Plan**:
The list of output groups a workspace and its config will produce. The single answer to "what files will I get", so counts and names can never disagree.

**Output group**:
One planned output, named without an extension — the format decides the suffix.

**Split**:
How pages are divided between outputs: one file, per page, per source, or every _n_ pages.

**Finish**:
What is applied to a completed PDF — page numbers, watermark, password. Applied in one pass, encryption last.

**Squeeze**:
Re-rendering pages at a lower DPI and JPEG quality to make the file smaller. `original` means no squeeze at all.
_Avoid_: compression (PDF streams are already compressed; this is something else)

**Searchable**:
Reading the pages and laying the recognised words over them invisibly, so the file can be searched without changing how it looks.
_Avoid_: OCR when speaking about the feature; OCR is the technique, searchable is what the user gets

### Drawing pages

**Media space**:
A page's own coordinates: origin bottom-left, y up, unrotated. What PDF content is written in.

**Display space**:
What the reader sees: origin top-left, y down, already rotated. Crops and stamps are chosen here and converted back.

**Thumbnail**:
A rendered picture of a page, cached per source and released with it.

**Plate**:
One rendered page image on its way somewhere — into a squeezed PDF, an image export, or the text reader.

## Relationships

- A **Workspace** holds many **Sources**; each **Source** contributes many **Pages**
- A **Page** belongs to exactly one **Source** and carries its own **Turn** and **Crop**
- A **Workspace** plus an **Output config** produces exactly one **Plan**
- A **Plan** is a list of **Output groups**; each becomes one file, except for images where each page does
- A **Mode** of `exporting` runs a **Plan**; a **Mode** of `cropping` targets the current selection
- **Finish** and **Searchable** apply only when the format is PDF — selecting images does not discard them, it stops them applying

## Example dialogue

> **Dev:** "If I remove every **Page** of a **Source**, is the **Source** still in the **Workspace**?"
>
> **Domain expert:** "Yes — you might undo. But the **Plan** won't include an empty **Output group** for it, so 'per source' gives you two files, not three."
>
> **Dev:** "And if someone sets a password then switches the format to JPG?"
>
> **Domain expert:** "The password stays in the **Output config** so switching back is lossless, but the **Finish** doesn't apply, and the bar must stop saying 'locked'. Never promise something the export won't do."

## Flagged ambiguities

- "rotation" was used for both a page's intrinsic `/Rotate` and the user's applied rotation — resolved: the page's own is **rotation**, the user's is **turn**, and what is drawn is their sum.
- "busy" meant both ingesting and exporting, and could coexist with cropping — resolved: replaced by a single **Mode**, one at a time.
- "compression" was used for both PDF object streams and page re-rendering — resolved: re-rendering is **squeeze**.

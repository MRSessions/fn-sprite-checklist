# Fortnite Sprite Checklist

An interactive fan-made checklist for tracking collected Fortnite sprites.

## Files

- `index.html` — the interactive checklist page.
- `sprites/` — individual local sprite images used by the checklist grid.
- `img_25ef196383a7.png` — legacy checklist artwork kept in the repo, but no longer used by the page.

Keep `index.html` and the `sprites/` folder together. The HTML references the sprite images by relative path.

## Returning sprites

**Current** combines the 21 sprites introduced in Infinite Season 1 with 40 returning
forms from Chapter 7 Season 3. Choose **New in Infinite Season 1** or **Returning
sprites** to see either group on its own. Use **Collected** to see the ones you
already have or **Not Found** to find the ones you're missing.

The [December 5 and 12 rotations](https://communities.epicgames.com/thread/v44-00-fortnite-infinite-update-notes/iN80?lang=en-US)
bring back Water, Ghost, Peeky Peely, Air, Seven, Aura and Zero Point with their
[original variants](https://spritechecklist.org/variants/unvaulted/). Each form uses
its existing save ID. Marking it Found or Mastered in either season updates both,
and **All seasons** still counts it once. This list is maintained in the page.
For future rotations, update `RETURNING_FAMILIES` and the exact ID checks in
`test/season.test.mjs`. Verify the variants before including an entire family.

## Saving progress

Progress is saved automatically in the user's browser using `localStorage`.
Users can also export a JSON backup from the page and import that JSON file later to reload or share a checklist.

The current page migrates valid progress from the previous shared save into protected,
catalog-specific browser storage. Existing sprite IDs and older image-overlay IDs are
preserved. JSON exports retain the existing version 3 format, and older exports can
still be imported.

After this update, refresh every already-open checklist tab before editing there.
Already-loaded older copies keep writing their older save; they cannot overwrite the
protected progress, and their later edits are not merged automatically. Catalog updates
also use separate protected saves, copying the most complete compatible older catalog
only when the new catalog has no save of its own. A tab that detects newer, conflicting,
or invalid protected progress stops editing rather than discard it; Export retains the
stored data for recovery.

Import is an explicit replacement: IDs absent from an imported older backup become
Not Found. In **Current**, **Reset new** clears only sprites introduced this season.
In **Returning sprites** and **Chapter 7 Season 3**, Reset warns that clearing shared
marks affects both views. Other season resets apply to that season only, and
**All seasons** resets everything. Search and status filters do not narrow a reset.
Cleared marks are not restored by merging older saves. Progress erased by
an older build before migration can only be recovered from an intact tab or backup.

Important notes:

- Saves are local to the browser and device being used.
- Exported JSON files can be moved between browsers or devices and reloaded with **Import list**.
- Clearing browser cache/site data may delete saved progress.
- Opening the page from a different domain, browser, device, or file path may use a separate save slot.
- No account login or cloud sync is included.

## Update and release checks

Every catalog or saving change must pass `npm test` before publication. The persistence
regressions are part of that command: they exercise the shipped 314- and 321-sprite
bundles writing the old save while the current page is open and while it is closed,
legacy migration, later catalog generations, same-catalog tabs, and intentional
import/reset replacement. Keep these cases when extending the catalog; preserve
existing sprite IDs and use the protected storage protocol for future saves.

For each catalog addition, retain the actual preceding protected release and its IDs
as test fixtures. Verify its complete progress migration and stale writes with the
new page both open and closed/reopened. Name corrections retain their existing IDs;
ID removals or replacements require a tested migration. A separately authorized
rollback must retain every shipped ID or supply a tested migration, including a
browser that only visited the newer catalog, with saved marks and editing verified.

Before pushing, also run `git diff --check`, verify every referenced sprite image,
and check the candidate in a fresh isolated browser session. Verify migration from
existing progress, card state cycling, filters, export/import, selected-season and
all-season reset, reload, and old-tab protection without using anyone's real browser
storage. Do not publish while a regression or required verification is unresolved.

Publication uses `main` and the existing GitHub Pages workflow. After pushing, verify
the exact remote commit, successful Pages deployment for that commit, live HTML and
artwork, and saving behavior in a new isolated session at
<https://sprites.doomedgaming.com/> before calling the update complete.

## Artwork disclaimer

Fortnite and related artwork are property of Epic Games, Inc. This fan-made checklist is not affiliated with, endorsed by, sponsored by, or approved by Epic Games, Inc.

## Copyright

© Doomed Gaming

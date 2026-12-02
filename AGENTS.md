<!-- bmad:context -->
<!-- Verified 2026-11-25 against 78bcb02. Managed by bmad-project-context; edits inside this block are replaced on refresh. Keep anything you want preserved outside the markers. -->

## Known pitfalls

- When a file must contain `\uXXXX` escapes, never type them into a tool call; the tool layer turns them into the literal character before the command runs (broke `proxy/app/prompts/system.md`, fixed in 6251765). Build the backslash with `chr(92)` in a Python script and check the raw bytes in the written file afterwards.
- Never add `page.waitForTimeout` in `e2e/`; wait on a locator assertion, `expect.poll` or `page.waitForResponse`. The five existing fixed waits are deferred debt (epic-1 retro A4), not a pattern to copy.
- In `e2e/`, assert the focus or UI precondition before keyboard input or the next action (`await expect(h1).toBeFocused()` before the first Tab; wait for the toast you act on). A visible element is not a ready one: `Screen` focuses the `h1` in an effect after commit. Acting early made `shell.spec.ts:61` and the archive toast test flaky (PR #65, PR #68; epic-4 retro V3).
- Rebuild from the current branch before you verify anything. Run `docker compose --profile test build` before `docker compose run --rm test`, and `docker compose up -d --build proxy web` before manual checks. Without the rebuild the containers run an older image. This has happened three times: the regenerate fix, epic-2 retro item 12, and Story 3.1, where a 44-hour-old `web` image hid 'Sist øvd i dag' (epic-3 retro P1).

<!-- /bmad:context -->

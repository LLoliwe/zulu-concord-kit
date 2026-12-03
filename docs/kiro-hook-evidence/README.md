# Kiro hook evidence

This folder holds the log from a Kiro hook firing for real, captured in Kiro on the owner's machine.

To capture it:
1. Open this repo in Kiro.
2. Edit rules/concords.json (for example, add a space) and save.
3. The hook "Regenerate concord tables on rules save" runs `npm run gen && npm test`.
4. Save Kiro's hook output to `hook-run-<date>.log` here, then undo the edit.

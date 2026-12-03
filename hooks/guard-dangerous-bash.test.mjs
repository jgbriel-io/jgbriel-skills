import test from "node:test";
import assert from "node:assert/strict";
import { dangerousPattern } from "./guard-dangerous-bash.mjs";

const blocked = [
  "git push --force", "git push '--force'", "git push -f", "git push --force-with-lease",
  "git push --force-with-lease=dev", "git push --force-with-lease=dev:abc123",
  "git push --force-with-lease --force-if-includes", "git push origin dev --force",
  "git push origin HEAD:dev --force-with-lease", "git push origin dev -f",
  "git push -uf origin dev", "git push -fu origin dev", "git push origin +dev",
  "git push origin +HEAD:dev", "git push origin main +dev",
  "git -C some/dir push --force", "git -c user.name=x push -f origin dev",
  "cd repo && git push origin dev --force", "git push origin dev --force; echo done",
];
const allowed = [
  "git push", "git push origin dev", "git push -u origin feature/x",
  "git push --set-upstream origin fix/a", "git push origin HEAD:refs/heads/feature",
  "git push --tags", "git push --no-force origin dev", "git push --dry-run origin dev",
  'cat <<EOF\necho "never git push --force"\nEOF',
];
for (const command of blocked) test(`blocks ${command}`, () => assert.ok(dangerousPattern(command)));
for (const command of allowed) test(`allows ${command}`, () => assert.equal(dangerousPattern(command), null));

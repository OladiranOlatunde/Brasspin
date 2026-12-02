> **Note:** Protected branches and rulesets are not enforced on private repositories under GitHub Free. While this repo is private on the Free plan, the rules below are advisory only, until the repo is made public or moved to a paid plan.

# Brasspin repository protection: founder checklist

Only the repository owner can switch these on. An agent cannot, and its config denies `gh api` and `gh repo` so it cannot change them either.

## 1. Ruleset for `main`

GitHub: Settings, Rules, Rulesets, New branch ruleset. Target: the default branch.

- [ ] Restrict deletions
- [ ] Block force pushes
- [ ] Require a pull request before merging
  - [ ] Required approvals: 1
  - [ ] Dismiss stale approvals when new commits are pushed
  - [ ] Require review from Code Owners (after you edit `.github/CODEOWNERS`)
  - [ ] Require approval of the most recent reviewable push
- [ ] Require status checks to pass: `checks` and `secret-scan` (they appear after the first CI run)
  - [ ] Require branches to be up to date before merging
- [ ] Require conversation resolution before merging
- [ ] Do not add any bypass actors. If you must add yourself for emergencies, say so in the PR when you use it.

## 2. Who can merge

- [ ] The GitHub account or token OpenCode uses must **not** be an admin and must not be in the ruleset's bypass list.
- [ ] Prefer a fine-grained personal access token (or a dedicated bot account) limited to this one repository, with: Contents read and write, Pull requests read and write, Metadata read. No Administration, no Secrets, no Workflows write.
- [ ] Because your own account can open PRs and approve, do not let agents run as you. A PR author cannot approve their own PR, so approval must come from a different human account or from you reviewing an agent-authored PR.

## 3. Repository settings

- [ ] Settings, General, Pull Requests: allow squash merging only; automatically delete head branches
- [ ] Settings, Actions, General: workflow permissions set to read-only by default
- [ ] Settings, Code security: enable secret scanning and push protection; enable Dependabot alerts

## 4. After the above is on

- [ ] Re-run the OpenCode test in a fresh branch and confirm a direct push to `main` is rejected
- [ ] Close test PR #1 without merging and delete branch `test/opencode-github-pr-connection`
- [ ] Remove the temporary test artifact the test commit added

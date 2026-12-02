# Releasing

Pushing a tag `vX.Y.Z` publishes that version to npm. The
[release workflow](workflows/release.yml) runs `bun run check`, publishes
through npm trusted publishing, then creates a GitHub release. Its body is
[`release-notes.md`](release-notes.md) followed by GitHub's generated change
list. No npm token is stored in the repository.

The workflow also runs on every pull request and on manual dispatch. Those runs
check the version and the notes file, run `bun run check` and
`npm pack --dry-run`, and skip the uploads.

## Release a version

1. Set `version` in `package.json` to `X.Y.Z`. Write `release-notes.md` with
   `@risinghq/solid-motion X.Y.Z is out.` as its first line. Merge both into
   `master`.
2. Tag the merge commit and push the tag:

   ```sh
   git tag vX.Y.Z
   git push origin vX.Y.Z
   ```

3. Watch the `release` run in the Actions tab. If the `npm` environment has
   required reviewers, approve the `Publish to npm` job when it waits.

The first job fails at once when the tag differs from `package.json`, or when
the first line of the notes file does not name the version. Fix it, delete the
tag (`git push origin :refs/tags/vX.Y.Z`) and tag again.

The publish job skips a version that npm already has, and the GitHub release
still follows. npm never accepts the same version twice, so a change to a
published version needs a new version.

## One-time setup

Do this once per package, and again in a fork that publishes under its own name.

### 1. Publish the package once

Trusted publishing is configured on an existing package. Publish the first
version by hand with `npm publish --access public`, logged in as the owner. npm
may hold a new package for review and show a `0.0.0-stage` placeholder until it
lists the version. Once `npm view` shows the version, push its tag. The workflow
skips the publish and creates the GitHub release.

### 2. Create the GitHub environment

1. In the repository, open Settings, then Environments, then New environment.
2. Name it `npm`. The workflow's publish job names this environment.
3. Optionally add required reviewers, so a person approves each publish.

The environment holds no secrets and no variables.

### 3. Add the trusted publisher on npm

Either open the package on npmjs.com, then Settings, then Trusted Publisher,
choose GitHub Actions and enter these values:

| Field        | Value                       |
| ------------ | --------------------------- |
| Organization | the owner of the repository |
| Repository   | the repository name         |
| Workflow     | `release.yml`               |
| Environment  | `npm`                       |

Or run the same from a terminal, logged in as a package owner:

```sh
npm trust github @risinghq/solid-motion \
  --file release.yml --repo risinghq/motion --env npm \
  --allow-publish
```

`npm trust list @risinghq/solid-motion` shows what is set. The values must match
exactly, or the publish fails with an authentication error.

### 4. Check the package metadata

npm records provenance from the repository URL, so `package.json` must carry the
real one:

```json
"repository": {
  "type": "git",
  "url": "git+https://github.com/<owner>/<repo>.git"
}
```

The repository must be public. Provenance is attached automatically when a
trusted publisher publishes a public package.

## Fork the release

To publish a fork under another name:

1. Change `name`, `repository.url`, `homepage` and `bugs` in `package.json`.
2. In `release.yml`, change the `if:` on the `publish` job to the fork owner's
   name, and the environment `url` to the new package page.
3. Do the one-time setup above for the new package.

# Releasing

1. Version in `package.json` and `package-lock.json`, a section in `CHANGELOG.md`, notes in `docs/releases/VERSION.md`. Commit.
2. `npm run build`, the checks of [AGENTS.md](../AGENTS.md#checks), `tools/package-windows.sh`, `npm run desktop:linux`, and both Windows packages under Wine.
3. `tools/package-release.sh`: collects the files in `release/VERSION/` with the web build, the source and `SHA256SUMS.txt`.
4. Tag `vVERSION`, push to both hosts, make a draft release on GitHub (`gh ... --repo NostalgiaRealm/RedCat-De-Razende-Rekenrace`; without it `gh` picks the decompilation this is a fork of), run the workflow *macOS release packages* for the tag.
5. `tools/publish-release.sh VERSION`: fetches the macOS packages, uploads everything to GitHub and GitLab, and compares every file there without signing in.
6. Website: [hosting.md](hosting.md).

The remote `upstream` is the decompilation. Its push address is switched off; keep it so.

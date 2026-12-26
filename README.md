If you find my work useful, please consider supporting:

[![GitHub Sponsors](https://img.shields.io/badge/Sponsor-pixelWAVE-ea4aaa?logo=github-sponsors&logoColor=white)](https://donate.p-wave.de/)


# Grok Build - Sessions Manager

<img width="1075" height="1147" alt="Mask group" src="https://github.com/user-attachments/assets/42d212ef-a4c7-415b-b6b0-0dcb8861dd69" />

A local page for the Grok sessions on one machine, grouped by project folder. You can pin, lock, move, and delete them. The page reads `~/.grok/sessions` where it runs. Nothing is uploaded.

## Highlights

- Copy a session id as `grok --resume <session-id>`, or a project path as `cd <path>`. Option-click copies the Warp command. On a Mac, Shift-click opens that command in Warp. An ssh line in Settings connects with `command ssh -tt` and starts `grok --resume` for that id on the host. Shift-click does nothing on Windows and Linux.
- Move a session into another listed folder. The transcript stays as it was written.
- Lock a session or a folder so it cannot be moved or deleted until you unlock it. An open session is marked **Session Active** and stays put.
- Archive a session into the collapsed Archive section of its project. The transcript stays where it is.
- Collapse one project, or use **Collapse all** at the top.
- Pin a session to the accent panel and drag it to reorder. Pins from the same folder share one card, with the folder name above it. Click that name to jump to the project.
- Custom skills on this machine sit between Pinned and All sessions. The slash name copies the command.
- The line under the title names this computer. **ADD** saves another machine by name and URL. Managers on the same network show up there on their own.
- **Update available**, under that line, installs a newer release on this machine.

<img width="2298" height="1228" alt="Mask group" src="https://github.com/user-attachments/assets/839300ae-1793-41b9-bf78-79187f5c92a5" />

## Releases

Current version: **2026.52.3**. A release is `YYYY.W.R`: the ISO week-year, the ISO week, and the release inside that week, taken from the publication time in Europe/Berlin. Releases through 26.11.13 keep their `YY.MM.DD` numbers. Notes are in [CHANGELOG.md](CHANGELOG.md).

## Install

Linux and Mac:

```bash
curl -fsSL https://pixelwave.github.io/grok-manager/install.sh | bash
```

Windows PowerShell:

```powershell
irm https://pixelwave.github.io/grok-manager/install.ps1 | iex
```

The installer picks the binary for this machine. The page listens on port 18090. To choose another port:

```bash
curl -fsSL https://pixelwave.github.io/grok-manager/install.sh | bash -s -- -p 6969
```

```powershell
& ([scriptblock]::Create((irm https://pixelwave.github.io/grok-manager/install.ps1))) -p 6969
```

Root installs for root’s sessions, at `/usr/local/bin`. Any other account installs for that account’s sessions, at `~/.local/bin`. On Windows the command is added to your user Path. Open a new terminal, then run `grok-manager status`. After a restart, Windows starts it from Startup apps under the name Grok Manager. Turn that entry off to leave it stopped.

```bash
grok-manager up
grok-manager down
grok-manager status
grok-manager update
```

`status` prints the version, host name, and URL. `update` installs the latest release.

<img width="515" height="310" alt="Screenshot 2026-10-29 at 08 22 10" src="https://github.com/user-attachments/assets/c94896cc-f7af-4fea-bf94-765efa500771" />

Uninstall, and add `--purge` to also delete saved locks, pins, archives, and machines:

```bash
curl -fsSL https://pixelwave.github.io/grok-manager/uninstall.sh | bash
```

```powershell
irm https://pixelwave.github.io/grok-manager/uninstall.ps1 | iex
```

## From a checkout

Go 1.24 or newer. This builds and restarts the local service. It does not publish a release.

```bash
./scripts/local-install.sh
```

## On this machine

Locks, pins, favorites, archives, and saved machines stay in the config directory. Do not commit `locks.json`, `pins.json`, `favorites.json`, `archive.json`, or `machines.json`. Deleting a session removes its directory.

## Lab

Design tries live on the version lab, so they do not need their own port. A prompt that starts with `snapshot` freezes the current app first. The scheme is in `/root/projects/weekly-versioning-rules.md`. A milestone id is `v` plus `YYYY.W`. A snapshot id is `v` plus `YYYY.W.R`. That registry is separate from the GitHub release counter. `npm run lab` does not allocate a version.

- Lab: http://192.168.178.218:3347/
- Hub: https://grok.local.p-wave.de/ lists Grok Manager on that port. The top-right Open app link opens the live manager on port 18090.

```bash
npm install
sudo bash scripts/install-nginx.sh
npm run lab
npm run snapshot -- --notes "…"
npm run milestone -- --name "…"
```

## License

Grok Manager is free software under the GNU Affero General Public License, version 3 only. Copyright (C) 2026 Denny Moritz. See `LICENSE` and `COPYRIGHT`.

You can download it and run it for yourself. If you modify Grok Manager and let other people use that modified version over a network, the AGPL requires you to offer them the corresponding source.

Session transcripts, locks, pins, archives, and saved machines are your data. The license applies to the program, not to that data.

The corresponding source for an official release is the git tag that built it.

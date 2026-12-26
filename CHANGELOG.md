# Changelog

The next release is `YYYY.W.R`. `YYYY` is the ISO week-year and `W` is the ISO week of the publication time in Europe/Berlin. `R` starts at 1 for that week and increases by 1 for each later public release in the same week. `2026.46.2` follows `2026.46.1`. The next week starts at `2026.47.1`.

Releases through 26.11.13 stay as published. Those numbers are the publish day, `YY.MM.DD`. 28 October 2026 is `26.10.28`. Another release that same day is `26.10.28.2`, then `26.10.28.3`. The next day starts again at three numbers, `26.10.29`.

## 2026.52.3 — 26 December 2026

- A favorite folder is saved with the manager, so every browser on this machine sees the same stars.
- Pins, locks, archives, favorites, machines, and the Warp pause are written one click at a time, so two browsers cannot drop each other's change.
- Stars kept in the browser are copied over once.

## 2026.52.2 — 25 December 2026

- Settings has a pause before the Warp resume. It starts at 0.3 seconds. Set it from 0 to 10. 0 skips the wait.
- All sessions is a folder list beside the open project. Favorites stay at the top. A folder with a live session uses the accent color.
- A session row is one line. The id is a chip. The model sits before the pin. Rename, move, and lock are in the more menu.
- A live session has no dot. A pink wash runs across the row, stronger at the name, and the id chip is accent.
- The folder name copies `cd` and the path. The tip shows that command.
- Archive in the open project is smaller and lighter.
- Hovering a session covers the row edge to edge, including the lines above and below it.

## 2026.52.1 — 21 December 2026

- Click a folder name in the pinned section to scroll to that project.
- Option-click a session id to copy the Warp command. Click still copies `grok --resume`. Shift-click still opens Warp.
- Settings keeps the custom code and drops the Shift-click switch. Shift-click stays on. The three session-id shortcuts are listed under the code.

## 2026.51.1 — 15 December 2026

- The pink wash in the pinned section sits behind the rows, so the session titles stay white.

## 2026.50.13 — 13 December 2026

- Folder names in the pinned section sit 4px further left.

## 2026.50.12 — 13 December 2026

- Folder names in the pinned section use the accent color and sit a little further right.

## 2026.50.11 — 12 December 2026

- Pinned sessions from one folder share a card, with only the folder name above it. Dragging one above another folder moves that whole folder. Those rows keep the drag handle and the pin.

## 2026.50.10 — 12 December 2026

- Pinned sessions that follow one another from the same folder share a card, with the folder name above it. On those rows, lock, archive, and delete are hidden.

## 2026.50.9 — 12 December 2026

- Archive a session from the button next to the lock. It appears in the collapsed Archive section of that project. The transcript stays where it is. Click the button again to bring the session back.

## 2026.50.8 — 12 December 2026

- Shift-click opens Warp with one `command ssh -tt` line. That line asks Warp for the keyboard protocol, then runs `grok --resume` and the session id on the host. No extra macOS permission is required.

## 2026.50.7 — 12 December 2026

- The weekly usage refresh button also checks for a new Grok Manager release immediately.

## 2026.50.6 — 12 December 2026

- Shift-click leaves the ssh line as you would type it, then waits until Warp shows the remote prompt before entering `grok --resume` and the session id. Ctrl+M and Alt+Enter stay with Grok.

## 2026.50.5 — 12 December 2026

- Shift-click opens an ssh line as an interactive Warp session, the same as typing it. `grok --resume` and the session id are entered at that prompt, so Ctrl+M and Alt+Enter reach Grok. macOS asks once to let Grok Manager control Warp.

## 2026.50.4 — 10 December 2026

- Shift-click runs `grok --resume` and the session id on the machine an ssh line connects to. Warp waits for each command to finish, and ssh does not finish, so the resume command now travels with that ssh line.

## 2026.50.3 — 10 December 2026

- The Session Links switch is labeled “Open Warp with custom code (SHIFT + CLICK)”.

## 2026.50.2 — 10 December 2026

- The search row uses chevron icons to collapse or expand folders, with a settings button beside them.
- Settings has a Session Links section. SHIFT + CLICK is on by default. The custom lines run in Warp, and `grok --resume` plus the session id are added at the end. Shift-click still does nothing on Windows and Linux.

## 2026.50.1 — 10 December 2026

- On a Mac, Shift-click a session id to open Warp. If Warp is already open, this adds a tab. The tab connects with ssh to the machine that has the session, then runs `grok --resume` for that id. A normal click still copies the command. On Windows and Linux, Shift-click does nothing.

## 2026.48.1 — 25 November 2026

- Custom skills on this machine sit between Pinned and All sessions. The section starts collapsed. Click a slash name to copy the command. Disable leaves the folder and tells Grok not to use the skill. Delete asks first, then removes that skill folder.
- Release numbers are `YYYY.W.R`, from the publication time in Europe/Berlin. Releases through 26.11.13 keep their old numbers.

## 26.11.13 — 13 November 2026

- Hover a session row and use the pencil to rename it. Grok keeps that name. In the pinned list, the folder tag stays next to the name.
- A search that matches a project folder lists every session in that folder.

## 26.10.30.3 — 30 October 2026

- The weekly read waits until Grok has finished refreshing the saved login. A login that needs that refresh no longer leaves the bar on "Weekly usage could not be read".

## 26.10.30.2 — 30 October 2026

- The weekly bar reads Grok replies that report credits used against the allowance, or the Grok Build share, when a single percentage is absent. The refresh button stays available when no reading is saved.

## 26.10.30 — 30 October 2026

- The header shows this machine's weekly Grok usage. The reading is saved on the machine. Press the refresh button to read it again.

## 26.10.29.12 — 29 October 2026

- On Windows, Startup apps lists Grok Manager. The entry starts the app directly, with no console window.

## 26.10.29.11 — 29 October 2026

- On Windows, sign-in startup is the Startup apps entry named Grok Manager. Turn that entry off to leave it stopped after a restart.

## 26.10.29.10 — 29 October 2026

- On Windows the background page has no console window, so closing a window cannot stop it.

## 26.10.29.9 — 29 October 2026

- On Windows, Grok Manager starts at sign-in with no console window, and starts again if that process exits.

## 26.10.29.8 — 29 October 2026

- On Windows, the installer adds `grok-manager` to the user Path. Open a new terminal, then run `grok-manager status`.

## 26.10.29.7 — 29 October 2026

- The version number in the header links to the GitHub repository. It fades to white on hover, with no underline.

## 26.10.29.6 — 29 October 2026

- The page finds this account’s sessions when the service has no home directory set.

## 26.10.29.5 — 29 October 2026

- Installing over a service that is already running restarts it, so the new process is the one that listens.

## 26.10.29.4 — 29 October 2026

- `grok-manager status` shows the address and port on one line, `URL`.

## 26.10.29.3 — 29 October 2026

- After install, the command prints `For more info use "grok-manager status"`.

## 26.10.29.2 — 29 October 2026

- `grok-manager status` prints the GROK banner with the version, host name, address, and port.
- Release notes live in this file. The README links here.

## 26.10.29 — 29 October 2026

- Release numbers follow the publish date.
- Install from one line on Linux, Mac, and Windows. `grok-manager up`, `down`, `status`, and `update` control that install.
- Managers on the same network appear as links. A saved machine stays in the list.

## V1.4 — 19 October 2026

- Add another machine by name and URL. The name is a link on the line under this computer.
- Remove a machine from that line. The list stays on this computer.

## V1.3 — 19 October 2026

- The line under the title shows this machine’s name in the accent color.
- The **All sessions** lines fade from the accent color to clear, with the clear end beside the label.
- While a pin is dragged, the rounded card clips the other rows. Only the held row lifts out.

## V1.2 — 12 October 2026

- Pin a session. The copy sits in an accent panel at the top, above an **All sessions** line.
- Drag a pinned row to reorder it. The other rows slide into place.
- Row actions run Move, Pin, Lock, then Delete.

## V1.1 — 11 October 2026

- Collapse or expand each project folder.
- **Collapse all** and **Expand all** sit at the top of the page.

## V1.0 — 11 October 2026

- List every session on the machine, grouped by project folder.
- Delete one session, or several selected sessions.
- Lock a session or a folder so it cannot be moved or deleted until it is unlocked.
- Move a session into another folder that is already listed.
- Copy `grok --resume <session-id>` from a session id, and `cd <path>` from a project path.
- Mark a session that is still open as **Session Active**.

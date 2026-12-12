package app

import (
	"encoding/json"
	"errors"
	"net"
	"net/http"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"time"
)

const warpTabName = "grok_manager_resume"

var (
	runWarpOpen = func(uri string) error {
		return exec.Command("open", uri).Run()
	}
	runWarpType = typeIntoWarp
	waitWarpSSH = waitSSHLog
	warpSettle  = 1200 * time.Millisecond
	warpSSHWait = 25 * time.Second
)

func warpLogPath() string {
	return filepath.Join(os.TempDir(), "grok-manager-warp.log")
}

// instrumentSSH adds a debug log so the session start is visible without a remote command.
// The returned path is the file to watch. A line that already logs is left unchanged.
func instrumentSSH(line, fallbackLog string) (string, string) {
	spans := shellWordSpans(line)
	for i, span := range spans {
		if span.text == "-E" && i+1 < len(spans) {
			return line, spans[i+1].text
		}
	}
	if len(spans) == 0 {
		return line, fallbackLog
	}
	rest := strings.TrimSpace(line[spans[0].end:])
	logged := spans[0].text + " -v -E " + singleQuote(fallbackLog)
	if rest != "" {
		logged += " " + rest
	}
	return logged, fallbackLog
}

func waitSSHLog(path string, start int64) error {
	deadline := time.Now().Add(warpSSHWait)
	for time.Now().Before(deadline) {
		body, err := os.ReadFile(path)
		if err == nil {
			if int64(len(body)) < start {
				start = 0
			}
			chunk := body
			if start > 0 && start < int64(len(body)) {
				chunk = body[start:]
			}
			if int64(len(body)) > start && strings.Contains(string(chunk), "Entering interactive session") {
				time.Sleep(warpSettle)
				return nil
			}
		}
		time.Sleep(100 * time.Millisecond)
	}
	return errors.New("timeout")
}

func typeIntoWarp(line string) error {
	pastePath := filepath.Join(os.TempDir(), "grok-manager-warp-input")
	if err := os.WriteFile(pastePath, []byte(line), 0o600); err != nil {
		return err
	}
	defer os.Remove(pastePath)
	script := `set pasteFile to system attribute "GROK_WARP_PASTE_FILE"
if pasteFile is "" then error "missing paste"
set cmd to do shell script "cat " & quoted form of pasteFile
set previousClip to ""
try
	set previousClip to (the clipboard as text)
end try
set the clipboard to cmd
tell application "Warp" to activate
delay 0.4
tell application "System Events"
	tell process "Warp"
		set frontmost to true
		keystroke "v" using command down
		delay 0.2
		key code 36
	end tell
end tell
delay 0.1
try
	set the clipboard to previousClip
end try
`
	command := exec.Command("osascript", "-")
	command.Stdin = strings.NewReader(script)
	command.Env = append(os.Environ(), "GROK_WARP_PASTE_FILE="+pastePath)
	output, err := command.CombinedOutput()
	if err == nil {
		return nil
	}
	text := strings.ToLower(string(output))
	if strings.Contains(text, "not allowed") || strings.Contains(text, "assistive") || strings.Contains(text, "-1719") || strings.Contains(text, "-25211") {
		return errors.New("allow")
	}
	return err
}

func warpTabDir() string {
	if value := os.Getenv("GROK_WARP_DIR"); value != "" {
		return value
	}
	return filepath.Join(homeDir(), ".warp", "tab_configs")
}

func writeWarpTab(commands []string) error {
	dir := warpTabDir()
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return err
	}
	var body strings.Builder
	body.WriteString("name = \"Grok resume\"\ntitle = \"Grok resume\"\n\n[[panes]]\nid = \"main\"\ntype = \"terminal\"\ncommands = [\n")
	for _, command := range commands {
		body.WriteString("  \"" + escapeTOML(command) + "\",\n")
	}
	body.WriteString("]\n")
	return writeReplace(filepath.Join(dir, warpTabName+".toml"), []byte(body.String()))
}

func escapeTOML(value string) string {
	return strings.NewReplacer(`\`, `\\`, `"`, `\"`).Replace(value)
}

func requestHost(r *http.Request) string {
	host := r.Host
	if split, _, err := net.SplitHostPort(host); err == nil {
		host = split
	}
	return strings.Trim(host, "[]")
}

func originHostname(origin string) string {
	parsed, err := url.Parse(origin)
	if err != nil {
		return ""
	}
	return parsed.Hostname()
}

func privateOrLocalHost(host string) bool {
	if host == "" {
		return false
	}
	if host == "localhost" || strings.HasSuffix(host, ".local") || !strings.Contains(host, ".") {
		return true
	}
	ip := net.ParseIP(host)
	return ip != nil && (ip.IsLoopback() || ip.IsPrivate())
}

func sameMachineHost(host string) bool {
	if host == "localhost" || host == "127.0.0.1" || host == "::1" || host == MachineName() {
		return true
	}
	_, ok := localAddrs()[host]
	return ok
}

func warpOriginAllowed(r *http.Request) bool {
	origin := r.Header.Get("Origin")
	if origin == "" {
		return true
	}
	return privateOrLocalHost(originHostname(origin))
}

func setWarpCORS(w http.ResponseWriter, r *http.Request) {
	origin := r.Header.Get("Origin")
	if origin == "" {
		return
	}
	w.Header().Set("Access-Control-Allow-Origin", origin)
	w.Header().Set("Vary", "Origin")
	w.Header().Set("Access-Control-Allow-Methods", "POST, OPTIONS")
	w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
}

func sshTarget(r *http.Request, bodyUser, bodyHost string) (string, string, bool, bool) {
	origin := originHostname(r.Header.Get("Origin"))
	if origin == "" || sameMachineHost(origin) {
		userName := sshAccount()
		if userName == "" {
			return "", "", true, false
		}
		host := requestHost(r)
		if host == "" || host == "localhost" || host == "127.0.0.1" || host == "::1" {
			host = "localhost"
		}
		return userName, host, true, true
	}
	if bodyHost != origin {
		return "", "", false, false
	}
	return bodyUser, bodyHost, false, true
}

func sessionKnown(id string) bool {
	if !idRE.MatchString(id) {
		return false
	}
	for _, group := range ListGroups() {
		for _, session := range group.Sessions {
			if session.ID == id {
				return true
			}
		}
	}
	return false
}

func (server Server) warp(w http.ResponseWriter, r *http.Request) {
	if runtime.GOOS != "darwin" {
		writeJSON(w, http.StatusNotFound, map[string]any{"error": "Not found"})
		return
	}
	if !warpOriginAllowed(r) {
		writeJSON(w, http.StatusForbidden, map[string]any{"error": "Not found"})
		return
	}
	setWarpCORS(w, r)
	if r.Method == http.MethodOptions {
		w.WriteHeader(http.StatusNoContent)
		return
	}
	if r.Method != http.MethodPost {
		writeJSON(w, http.StatusNotFound, map[string]any{"error": "Not found"})
		return
	}
	var payload struct {
		ID   string `json:"id"`
		User string `json:"user"`
		Host string `json:"host"`
		Code string `json:"code"`
	}
	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, 16384))
	if err := decoder.Decode(&payload); err != nil || !idRE.MatchString(payload.ID) {
		writeJSON(w, http.StatusBadRequest, map[string]any{"error": "Unknown session"})
		return
	}
	_, _, local, ok := sshTarget(r, payload.User, payload.Host)
	if !ok {
		writeJSON(w, http.StatusBadRequest, map[string]any{"error": "Unknown session"})
		return
	}
	if local && !sessionKnown(payload.ID) {
		writeJSON(w, http.StatusNotFound, map[string]any{"error": "Session not found"})
		return
	}
	settings := LoadLinks()
	code := payload.Code
	if local {
		if !settings.ShiftClick {
			writeJSON(w, http.StatusNotFound, map[string]any{"error": "Not found"})
			return
		}
		code = settings.Code
	}
	commands, typed, err := warpCommands(code, payload.ID)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]any{"error": err.Error()})
		return
	}
	logPath := ""
	var logStart int64
	if typed != "" {
		fallback := warpLogPath()
		for i, command := range commands {
			_, remote, ok := splitSSH(command)
			if !ok || remote != "" {
				continue
			}
			var watch string
			commands[i], watch = instrumentSSH(command, fallback)
			logPath = watch
			if watch == fallback {
				if err := os.WriteFile(fallback, nil, 0o600); err != nil {
					writeJSON(w, http.StatusInternalServerError, map[string]any{"error": "Could not open Warp."})
					return
				}
			}
			break
		}
		if info, err := os.Stat(logPath); err == nil {
			logStart = info.Size()
		}
	}
	if err := writeWarpTab(commands); err != nil || runWarpOpen("warp://tab_config/"+warpTabName) != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]any{"error": "Could not open Warp."})
		return
	}
	if typed != "" {
		if waitWarpSSH(logPath, logStart) != nil {
			writeJSON(w, http.StatusInternalServerError, map[string]any{"error": "Warp opened ssh, but the resume command was not entered."})
			return
		}
		if err := runWarpType(typed); err != nil {
			message := "Warp opened ssh, but the resume command was not entered."
			if err.Error() == "allow" {
				message = "Allow Grok Manager to control Warp in Privacy & Security, then try Shift-click again."
			}
			writeJSON(w, http.StatusInternalServerError, map[string]any{"error": message})
			return
		}
	}
	writeJSON(w, http.StatusOK, map[string]any{"ok": true})
}

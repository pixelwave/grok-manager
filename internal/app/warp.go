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
	waitWarpSSH = waitWarpPrompt
	warpSettle  = 2 * time.Second
	warpSSHWait = 25 * time.Second
)

// promptReady reports a settled Warp prompt. Warpify text and password prompts stay false
// so the resume line is entered in the input editor, where Ctrl+M reaches Grok.
func promptReady(text string) bool {
	lower := strings.ToLower(text)
	for _, marker := range []string{
		"starting shell",
		"waiting for background",
		"password:",
		"passphrase",
		"warpify",
	} {
		if strings.Contains(lower, marker) {
			return false
		}
	}
	lines := strings.Split(text, "\n")
	last := ""
	for i := len(lines) - 1; i >= 0; i-- {
		last = strings.TrimSpace(lines[i])
		if last != "" {
			break
		}
	}
	if last == "" || strings.HasPrefix(last, "ssh ") {
		return false
	}
	chars := []rune(last)
	switch chars[len(chars)-1] {
	case '#', '$', '%', '>', '❯':
		return true
	default:
		return false
	}
}

func warpBuffer() (string, error) {
	script := `tell application "System Events"
	tell process "Warp"
		set frontmost to true
		set el to value of attribute "AXFocusedUIElement"
		return value of attribute "AXValue" of el
	end tell
end tell
`
	command := exec.Command("osascript", "-")
	command.Stdin = strings.NewReader(script)
	output, err := command.CombinedOutput()
	if err != nil {
		return "", warpAssistive(err, output)
	}
	return string(output), nil
}

func waitWarpPrompt() error {
	deadline := time.Now().Add(warpSSHWait)
	last := ""
	var stableSince time.Time
	for time.Now().Before(deadline) {
		text, err := warpBuffer()
		if err != nil {
			if err.Error() == "allow" {
				return err
			}
			last = ""
			stableSince = time.Time{}
		} else if promptReady(text) && text == last {
			if stableSince.IsZero() {
				stableSince = time.Now()
			}
			if time.Since(stableSince) >= warpSettle {
				return nil
			}
		} else {
			last = text
			stableSince = time.Time{}
		}
		time.Sleep(200 * time.Millisecond)
	}
	return errors.New("timeout")
}

func warpAssistive(err error, output []byte) error {
	text := strings.ToLower(string(output))
	if strings.Contains(text, "not allowed") || strings.Contains(text, "assistive") || strings.Contains(text, "-1719") || strings.Contains(text, "-25211") {
		return errors.New("allow")
	}
	return err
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
	if err != nil {
		return warpAssistive(err, output)
	}
	return nil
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
	if err := writeWarpTab(commands); err != nil || runWarpOpen("warp://tab_config/"+warpTabName) != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]any{"error": "Could not open Warp."})
		return
	}
	if typed != "" {
		if err := waitWarpSSH(); err != nil {
			message := "Warp opened ssh, but the resume command was not entered."
			if err.Error() == "allow" {
				message = "Allow Grok Manager to control Warp in Privacy & Security, then try Shift-click again."
			}
			writeJSON(w, http.StatusInternalServerError, map[string]any{"error": message})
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

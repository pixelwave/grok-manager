package app

import (
	"encoding/json"
	"net"
	"net/http"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
)

const warpTabName = "grok_manager_resume"

var runWarpOpen = func(uri string) error {
	return exec.Command("open", uri).Run()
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
	host := originHostname(origin)
	if privateOrLocalHost(host) || sameMachineHost(host) {
		return true
	}
	return host != "" && host == requestHost(r)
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

type warpRequest struct {
	id    string
	code  string
	pause float64
}

func readWarpRequest(w http.ResponseWriter, r *http.Request) (warpRequest, bool) {
	setWarpCORS(w, r)
	if r.Method == http.MethodOptions {
		w.WriteHeader(http.StatusNoContent)
		return warpRequest{}, false
	}
	if r.Method != http.MethodPost {
		writeJSON(w, http.StatusNotFound, map[string]any{"error": "Not found"})
		return warpRequest{}, false
	}
	var payload struct {
		ID    string   `json:"id"`
		User  string   `json:"user"`
		Host  string   `json:"host"`
		Code  string   `json:"code"`
		Pause *float64 `json:"pause"`
	}
	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, 16384))
	if err := decoder.Decode(&payload); err != nil || !idRE.MatchString(payload.ID) {
		writeJSON(w, http.StatusBadRequest, map[string]any{"error": "Unknown session"})
		return warpRequest{}, false
	}
	_, _, local, ok := sshTarget(r, payload.User, payload.Host)
	if !ok {
		writeJSON(w, http.StatusBadRequest, map[string]any{"error": "Unknown session"})
		return warpRequest{}, false
	}
	if local && !sessionKnown(payload.ID) {
		writeJSON(w, http.StatusNotFound, map[string]any{"error": "Session not found"})
		return warpRequest{}, false
	}
	code := payload.Code
	pause := payload.Pause
	if local {
		settings := LoadLinks()
		code = settings.Code
		pause = &settings.Pause
	}
	seconds, err := normalizeWarpPause(pause)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]any{"error": err.Error()})
		return warpRequest{}, false
	}
	return warpRequest{id: payload.ID, code: code, pause: seconds}, true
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
	request, ok := readWarpRequest(w, r)
	if !ok {
		return
	}
	commands, err := warpCommands(request.code, request.id, request.pause)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]any{"error": err.Error()})
		return
	}
	if err := writeWarpTab(commands); err != nil || runWarpOpen("warp://tab_config/"+warpTabName) != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]any{"error": "Could not open Warp."})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"ok": true})
}

func (server Server) linkCommand(w http.ResponseWriter, r *http.Request) {
	if !warpOriginAllowed(r) {
		writeJSON(w, http.StatusForbidden, map[string]any{"error": "Not found"})
		return
	}
	request, ok := readWarpRequest(w, r)
	if !ok {
		return
	}
	commands, err := warpCommands(request.code, request.id, request.pause)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]any{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"command": strings.Join(commands, "\n")})
}

package app

import (
	"encoding/json"
	"net"
	"net/http"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"runtime"
	"strings"
)

const warpTabName = "grok_manager_resume"

var (
	sshUserRE   = regexp.MustCompile(`^[A-Za-z0-9._-]{1,32}$`)
	sshHostRE   = regexp.MustCompile(`^[A-Za-z0-9.-]{1,253}$`)
	runWarpOpen = func(uri string) error {
		return exec.Command("open", uri).Run()
	}
)

// warpResumeCommand is the one line Warp runs. ssh stays open, so the resume
// is the remote command rather than a second local line.
func warpResumeCommand(sshUser, host, id string) (string, error) {
	if !sshUserRE.MatchString(sshUser) || !sshHostRE.MatchString(host) || strings.Contains(host, "..") || !idRE.MatchString(id) {
		return "", os.ErrInvalid
	}
	return "ssh -t " + sshUser + "@" + host + " 'grok --resume " + id + "'", nil
}

func warpTabDir() string {
	if value := os.Getenv("GROK_WARP_DIR"); value != "" {
		return value
	}
	return filepath.Join(homeDir(), ".warp", "tab_configs")
}

func writeWarpTab(command string) error {
	dir := warpTabDir()
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return err
	}
	body := "name = \"Grok resume\"\ntitle = \"Grok resume\"\n\n[[panes]]\nid = \"main\"\ntype = \"terminal\"\ncommands = [\"" + escapeTOML(command) + "\"]\n"
	return writeReplace(filepath.Join(dir, warpTabName+".toml"), []byte(body))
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
	}
	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, 4096))
	if err := decoder.Decode(&payload); err != nil || !idRE.MatchString(payload.ID) {
		writeJSON(w, http.StatusBadRequest, map[string]any{"error": "Unknown session"})
		return
	}
	sshUser, host, local, ok := sshTarget(r, payload.User, payload.Host)
	if !ok {
		writeJSON(w, http.StatusBadRequest, map[string]any{"error": "Unknown session"})
		return
	}
	if local && !sessionKnown(payload.ID) {
		writeJSON(w, http.StatusNotFound, map[string]any{"error": "Session not found"})
		return
	}
	command, err := warpResumeCommand(sshUser, host, payload.ID)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]any{"error": "Unknown session"})
		return
	}
	if err := writeWarpTab(command); err != nil || runWarpOpen("warp://tab_config/"+warpTabName) != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]any{"error": "Could not open Warp."})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"ok": true})
}

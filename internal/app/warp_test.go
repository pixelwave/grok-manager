package app

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"runtime"
	"strings"
	"testing"
	"time"
)

func TestWarpCommands(t *testing.T) {
	id := "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1"
	resume := "grok --resume " + id
	got, typed, err := warpCommands("ssh root@host.example\n\ncd /tmp", id)
	if err != nil {
		t.Fatal(err)
	}
	if len(got) != 1 || got[0] != "ssh root@host.example" || typed != "cd /tmp && "+resume {
		t.Fatalf("%#v %q", got, typed)
	}
	plainSSH, typed, err := warpCommands("ssh -p 22 root@host.example", id)
	if err != nil || len(plainSSH) != 1 || plainSSH[0] != "ssh -p 22 root@host.example" || typed != resume {
		t.Fatalf("%#v %q %v", plainSSH, typed, err)
	}
	kept, typed, err := warpCommands("echo hi\nssh -t root@host.example", id)
	if err != nil || len(kept) != 2 || kept[0] != "echo hi" || kept[1] != "ssh -t root@host.example" || typed != resume {
		t.Fatalf("%#v %q %v", kept, typed, err)
	}
	quoted, typed, err := warpCommands("ssh root@host.example 'cd /work'", id)
	if err != nil || typed != "" || len(quoted) != 1 || quoted[0] != "ssh -t root@host.example 'cd /work && "+resume+"'" {
		t.Fatalf("%#v %q %v", quoted, typed, err)
	}
	plain, typed, err := warpCommands("  \n", id)
	if err != nil || typed != "" || len(plain) != 1 || plain[0] != resume {
		t.Fatalf("%#v %q %v", plain, typed, err)
	}
	if _, _, err := warpCommands(strings.Repeat("a", maxLinkCode+1), id); err == nil {
		t.Fatal("length")
	}
}

func TestInstrumentSSHAndWait(t *testing.T) {
	line, path := instrumentSSH("ssh root@host.example", "/tmp/grok-manager-warp.log")
	if line != "ssh -v -E '/tmp/grok-manager-warp.log' root@host.example" || path != "/tmp/grok-manager-warp.log" {
		t.Fatalf("%s %s", line, path)
	}
	kept, watched := instrumentSSH("ssh -E /var/log/ssh-debug root@host.example", "/tmp/ignored")
	if kept != "ssh -E /var/log/ssh-debug root@host.example" || watched != "/var/log/ssh-debug" {
		t.Fatalf("%s %s", kept, watched)
	}
	dir := t.TempDir()
	logPath := dir + "/ssh.log"
	if err := os.WriteFile(logPath, []byte("debug1: Entering interactive session.\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	previous := warpSettle
	warpSettle = 0
	t.Cleanup(func() { warpSettle = previous })
	if err := waitSSHLog(logPath, 0); err != nil {
		t.Fatal(err)
	}
	warpSSHWait = 200 * time.Millisecond
	t.Cleanup(func() { warpSSHWait = 25 * time.Second })
	if err := waitSSHLog(dir+"/missing.log", 0); err == nil {
		t.Fatal("expected timeout")
	}
}

func TestWriteWarpTab(t *testing.T) {
	dir := t.TempDir()
	t.Setenv("GROK_WARP_DIR", dir)
	commands := []string{"ssh root@host.example", "grok --resume aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1"}
	if err := writeWarpTab(commands); err != nil {
		t.Fatal(err)
	}
	body, err := os.ReadFile(dir + "/grok_manager_resume.toml")
	if err != nil {
		t.Fatal(err)
	}
	text := string(body)
	if !strings.Contains(text, `  "ssh root@host.example",`) || !strings.Contains(text, `  "grok --resume aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1",`) {
		t.Fatalf("%s", text)
	}
	if _, err := os.Stat(dir + "/grok_manager_resume.toml.tmp"); !os.IsNotExist(err) {
		t.Fatal("temp file stayed")
	}
	if err := writeWarpTab([]string{"grok --resume aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1"}); err != nil {
		t.Fatal(err)
	}
	entries, err := os.ReadDir(dir)
	if err != nil {
		t.Fatal(err)
	}
	if len(entries) != 1 || entries[0].Name() != "grok_manager_resume.toml" {
		t.Fatalf("%v", entries)
	}
}

func TestWarpRouteOnThisOS(t *testing.T) {
	setup(t)
	t.Setenv("GROK_WARP_DIR", t.TempDir())
	previous := runWarpOpen
	runWarpOpen = func(string) error { return nil }
	t.Cleanup(func() { runWarpOpen = previous })
	addSession(t, "/root/projects/plannr", "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1", "Keep", "2026-01-01T00:00:00Z")
	server := httptest.NewServer(Server{Version: "1.4", Port: 18090}.Handler())
	defer server.Close()
	payload, _ := json.Marshal(map[string]string{
		"id":   "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1",
		"user": "root",
		"host": "area52",
	})
	response, err := http.Post(server.URL+"/api/warp", "application/json", bytes.NewReader(payload))
	if err != nil {
		t.Fatal(err)
	}
	defer response.Body.Close()
	if runtime.GOOS == "darwin" {
		if response.StatusCode == http.StatusNotFound {
			t.Fatal(response.StatusCode)
		}
		return
	}
	if response.StatusCode != http.StatusNotFound {
		t.Fatal(response.StatusCode)
	}
	sessions, err := http.Get(server.URL + "/api/sessions")
	if err != nil {
		t.Fatal(err)
	}
	defer sessions.Body.Close()
	var body map[string]any
	if err := json.NewDecoder(sessions.Body).Decode(&body); err != nil {
		t.Fatal(err)
	}
	if body["warp"] != false {
		t.Fatalf("%#v", body["warp"])
	}
}

func TestWarpOriginRejectsPublicHosts(t *testing.T) {
	request, _ := http.NewRequest(http.MethodPost, "http://127.0.0.1/api/warp", nil)
	request.Header.Set("Origin", "https://example.com")
	if warpOriginAllowed(request) {
		t.Fatal("public origin")
	}
	request.Header.Set("Origin", "http://192.168.1.20:18090")
	if !warpOriginAllowed(request) {
		t.Fatal("private origin")
	}
	request.Header.Set("Origin", "http://area52.local:18090")
	if !warpOriginAllowed(request) {
		t.Fatal("local name")
	}
}

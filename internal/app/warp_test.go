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
)

func TestWarpCommands(t *testing.T) {
	id := "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1"
	resume := "grok --resume " + id
	remote := func(script string) string {
		return singleQuote(warpKeyboardSetup + "; " + script)
	}
	got, err := warpCommands("ssh root@host.example\n\ncd /tmp", id, defaultWarpPause)
	if err != nil {
		t.Fatal(err)
	}
	if len(got) != 1 || got[0] != "command ssh -tt root@host.example "+remote("cd /tmp && sleep 0.3 && exec "+resume) {
		t.Fatalf("%#v", got)
	}
	plainSSH, err := warpCommands("ssh -p 22 root@host.example", id, defaultWarpPause)
	if err != nil || len(plainSSH) != 1 || plainSSH[0] != "command ssh -tt -p 22 root@host.example "+remote("sleep 0.3 && exec "+resume) {
		t.Fatalf("%#v %v", plainSSH, err)
	}
	kept, err := warpCommands("echo hi\nssh -t root@host.example", id, 0)
	if err != nil || len(kept) != 2 || kept[0] != "echo hi" || kept[1] != "command ssh -t root@host.example "+remote("exec "+resume) {
		t.Fatalf("%#v %v", kept, err)
	}
	quoted, err := warpCommands("ssh root@host.example 'cd /work'", id, 1)
	if err != nil || len(quoted) != 1 || quoted[0] != "command ssh -tt root@host.example "+remote("cd /work && sleep 1 && exec "+resume) {
		t.Fatalf("%#v %v", quoted, err)
	}
	forced, err := warpCommands("command ssh -tt root@host.example", id, defaultWarpPause)
	if err != nil || len(forced) != 1 || forced[0] != "command ssh -tt root@host.example "+remote("sleep 0.3 && exec "+resume) {
		t.Fatalf("%#v %v", forced, err)
	}
	plain, err := warpCommands("  \n", id, defaultWarpPause)
	if err != nil || len(plain) != 1 || plain[0] != resume {
		t.Fatalf("%#v %v", plain, err)
	}
	if _, err := warpCommands(strings.Repeat("a", maxLinkCode+1), id, defaultWarpPause); err == nil {
		t.Fatal("length")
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

func TestLinkCommandUsesSavedCode(t *testing.T) {
	setup(t)
	id := "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1"
	addSession(t, "/root/projects/plannr", id, "Keep", "2026-01-01T00:00:00Z")
	if _, err := SaveLinks("ssh root@host.example", nil); err != nil {
		t.Fatal(err)
	}
	server := httptest.NewServer(Server{Version: "1.4", Port: 18090}.Handler())
	defer server.Close()
	payload, _ := json.Marshal(map[string]string{
		"id":   id,
		"user": "root",
		"host": "host.example",
		"code": "echo ignored",
	})
	response, err := http.Post(server.URL+"/api/link-command", "application/json", bytes.NewReader(payload))
	if err != nil {
		t.Fatal(err)
	}
	defer response.Body.Close()
	if response.StatusCode != http.StatusOK {
		t.Fatal(response.StatusCode)
	}
	var body map[string]string
	if err := json.NewDecoder(response.Body).Decode(&body); err != nil {
		t.Fatal(err)
	}
	resume := "grok --resume " + id
	want := "command ssh -tt root@host.example " + singleQuote(warpKeyboardSetup+"; sleep 0.3 && exec "+resume)
	if body["command"] != want {
		t.Fatalf("%q", body["command"])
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
	own, _ := http.NewRequest(http.MethodPost, "http://manager.example/api/link-command", nil)
	own.Host = "manager.example:18090"
	own.Header.Set("Origin", "https://manager.example")
	if !warpOriginAllowed(own) {
		t.Fatal("own host")
	}
}

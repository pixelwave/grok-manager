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

func TestWarpResumeCommand(t *testing.T) {
	got, err := warpResumeCommand("root", "area52", "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1")
	if err != nil {
		t.Fatal(err)
	}
	want := "ssh -t root@area52 'grok --resume aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1'"
	if got != want {
		t.Fatalf("%s", got)
	}
	if _, err := warpResumeCommand("ro ot", "area52", "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1"); err == nil {
		t.Fatal("user")
	}
	if _, err := warpResumeCommand("root", "area52;rm", "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1"); err == nil {
		t.Fatal("host")
	}
	if _, err := warpResumeCommand("root", "bad..host", "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1"); err == nil {
		t.Fatal("dots")
	}
}

func TestWriteWarpTab(t *testing.T) {
	dir := t.TempDir()
	t.Setenv("GROK_WARP_DIR", dir)
	command := "ssh -t root@area52 'grok --resume aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1'"
	if err := writeWarpTab(command); err != nil {
		t.Fatal(err)
	}
	body, err := os.ReadFile(dir + "/grok_manager_resume.toml")
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(body), `commands = ["`+command+`"]`) {
		t.Fatalf("%s", body)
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

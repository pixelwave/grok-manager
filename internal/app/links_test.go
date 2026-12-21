package app

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"testing"
)

func TestLinkSettingsDefaultAndSave(t *testing.T) {
	setup(t)
	if got := LoadLinks(); !got.ShiftClick || got.Code != "" {
		t.Fatalf("%#v", got)
	}
	saved, err := SaveLinks("ssh root@host.example\r\n")
	if err != nil {
		t.Fatal(err)
	}
	if !saved.ShiftClick || saved.Code != "ssh root@host.example" {
		t.Fatalf("%#v", saved)
	}
	if got := LoadLinks(); !got.ShiftClick || got.Code != saved.Code {
		t.Fatalf("%#v", got)
	}
	if err := os.WriteFile(linksPath(), []byte("{\"shiftClick\":false,\"code\":\"ssh root@host.example\"}\n"), 0o644); err != nil {
		t.Fatal(err)
	}
	if got := LoadLinks(); !got.ShiftClick || got.Code != "ssh root@host.example" {
		t.Fatalf("%#v", got)
	}
	if _, err := SaveLinks(string(bytes.Repeat([]byte("x"), maxLinkCode+1))); err == nil {
		t.Fatal("length")
	}
	server := httptest.NewServer(Server{Version: "1.4", Port: 18090}.Handler())
	defer server.Close()
	response, err := http.Post(server.URL+"/api/links", "application/json", bytes.NewReader([]byte(`{"shiftClick":false,"code":"pwd"}`)))
	if err != nil {
		t.Fatal(err)
	}
	defer response.Body.Close()
	if response.StatusCode != http.StatusOK {
		t.Fatal(response.StatusCode)
	}
	var body LinkSettings
	if err := json.NewDecoder(response.Body).Decode(&body); err != nil {
		t.Fatal(err)
	}
	if !body.ShiftClick || body.Code != "pwd" {
		t.Fatalf("%#v", body)
	}
}

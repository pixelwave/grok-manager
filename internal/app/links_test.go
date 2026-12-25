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
	if got := LoadLinks(); !got.ShiftClick || got.Code != "" || got.Pause != defaultWarpPause {
		t.Fatalf("%#v", got)
	}
	saved, err := SaveLinks("ssh root@host.example\r\n", nil)
	if err != nil {
		t.Fatal(err)
	}
	if !saved.ShiftClick || saved.Code != "ssh root@host.example" || saved.Pause != defaultWarpPause {
		t.Fatalf("%#v", saved)
	}
	if got := LoadLinks(); !got.ShiftClick || got.Code != saved.Code || got.Pause != defaultWarpPause {
		t.Fatalf("%#v", got)
	}
	quarter := 0.25
	saved, err = SaveLinks("ssh root@host.example", &quarter)
	if err != nil || saved.Pause != 0.25 {
		t.Fatalf("%#v %v", saved, err)
	}
	if _, err := SaveLinks("ssh root@host.example", floatPtr(11)); err == nil {
		t.Fatal("pause")
	}
	if err := os.WriteFile(linksPath(), []byte("{\"shiftClick\":false,\"code\":\"ssh root@host.example\"}\n"), 0o644); err != nil {
		t.Fatal(err)
	}
	if got := LoadLinks(); !got.ShiftClick || got.Code != "ssh root@host.example" || got.Pause != defaultWarpPause {
		t.Fatalf("%#v", got)
	}
	if _, err := SaveLinks(string(bytes.Repeat([]byte("x"), maxLinkCode+1)), nil); err == nil {
		t.Fatal("length")
	}
	server := httptest.NewServer(Server{Version: "1.4", Port: 18090}.Handler())
	defer server.Close()
	response, err := http.Post(server.URL+"/api/links", "application/json", bytes.NewReader([]byte(`{"shiftClick":false,"code":"pwd","pause":0.5}`)))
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
	if !body.ShiftClick || body.Code != "pwd" || body.Pause != 0.5 {
		t.Fatalf("%#v", body)
	}
}

func floatPtr(value float64) *float64 {
	return &value
}

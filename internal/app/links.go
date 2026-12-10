package app

import (
	"errors"
	"strings"
	"unicode/utf8"
)

var errLinkCode = errors.New("That code is too long.")

const (
	maxLinkCode  = 8000
	maxLinkLines = 40
	maxLinkRunes = 500
)

// LinkSettings is the Session Links section. Shift-click starts enabled.
type LinkSettings struct {
	ShiftClick bool   `json:"shiftClick"`
	Code       string `json:"code"`
}

type linkFile struct {
	ShiftClick *bool  `json:"shiftClick"`
	Code       string `json:"code"`
}

func linksPath() string { return configFile("GROK_LINKS_PATH", "links.json") }

func LoadLinks() LinkSettings {
	var file linkFile
	if err := readJSON(linksPath(), &file); err != nil {
		return LinkSettings{ShiftClick: true}
	}
	enabled := true
	if file.ShiftClick != nil {
		enabled = *file.ShiftClick
	}
	code, err := normalizeLinkCode(file.Code)
	if err != nil {
		code = ""
	}
	return LinkSettings{ShiftClick: enabled, Code: code}
}

func SaveLinks(enabled bool, code string) (LinkSettings, error) {
	normalized, err := normalizeLinkCode(code)
	if err != nil {
		return LinkSettings{}, err
	}
	file := linkFile{ShiftClick: &enabled, Code: normalized}
	if err := writeFileJSON(linksPath(), file); err != nil {
		return LinkSettings{}, err
	}
	return LinkSettings{ShiftClick: enabled, Code: normalized}, nil
}

func normalizeLinkCode(code string) (string, error) {
	if strings.Contains(code, "\x00") || len(code) > maxLinkCode {
		return "", errLinkCode
	}
	code = strings.ReplaceAll(code, "\r\n", "\n")
	code = strings.ReplaceAll(code, "\r", "\n")
	raw := strings.Split(code, "\n")
	if len(raw) > maxLinkLines {
		return "", errLinkCode
	}
	kept := make([]string, 0, len(raw))
	for _, line := range raw {
		line = strings.TrimSpace(line)
		if line == "" {
			continue
		}
		if utf8.RuneCountInString(line) > maxLinkRunes {
			return "", errLinkCode
		}
		kept = append(kept, line)
	}
	return strings.Join(kept, "\n"), nil
}

// warpCommands is the custom code, one line each, with grok --resume added last.
func warpCommands(code, id string) ([]string, error) {
	if !idRE.MatchString(id) {
		return nil, errLinkCode
	}
	normalized, err := normalizeLinkCode(code)
	if err != nil {
		return nil, err
	}
	commands := []string{}
	if normalized != "" {
		commands = append(commands, strings.Split(normalized, "\n")...)
	}
	commands = append(commands, "grok --resume "+id)
	return commands, nil
}

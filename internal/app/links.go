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

// warpKeyboardSetup makes Grok ask Warp for the Kitty keyboard protocol.
// Ctrl+M stays distinct from Enter, which a remote command otherwise collapses.
const warpKeyboardSetup = "export TERM_PROGRAM=WarpTerminal COLORTERM=truecolor GROK_KITTY_KEYBOARD=query"

// warpCommands is the custom code, with grok --resume added last.
// An ssh line becomes one command ssh -tt invocation. The resume replaces
// the remote shell, so Warp does not have to type a second line.
func warpCommands(code, id string) ([]string, error) {
	if !idRE.MatchString(id) {
		return nil, errLinkCode
	}
	normalized, err := normalizeLinkCode(code)
	if err != nil {
		return nil, err
	}
	lines := []string{}
	if normalized != "" {
		lines = append(lines, strings.Split(normalized, "\n")...)
	}
	resume := "grok --resume " + id
	lines = append(lines, resume)
	for i, line := range lines {
		prefix, remote, ok := splitSSH(line)
		if !ok {
			continue
		}
		parts := []string{}
		if remote != "" {
			parts = append(parts, remote)
		}
		for _, later := range lines[i+1:] {
			if later == resume {
				later = "exec " + later
			}
			parts = append(parts, later)
		}
		if len(parts) == 0 {
			continue
		}
		out := append([]string{}, lines[:i]...)
		script := warpKeyboardSetup + "; " + strings.Join(parts, " && ")
		return append(out, prefix+" "+singleQuote(script)), nil
	}
	return lines, nil
}

// splitSSH separates a connection line from a remote command already on it.
// prefix is command ssh through the destination, with -tt when no TTY flag was present.
func splitSSH(line string) (string, string, bool) {
	spans := shellWordSpans(line)
	sshAt := sshTokenIndex(spans)
	if sshAt < 0 {
		return "", "", false
	}
	hostIndex := -1
	for i := sshAt + 1; i < len(spans); i++ {
		token := spans[i].text
		if strings.HasPrefix(token, "-") && token != "-" {
			if sshOptionTakesValue(token) {
				i++
			}
			continue
		}
		hostIndex = i
		break
	}
	if hostIndex < 0 {
		return "", "", false
	}
	var remote []string
	for _, span := range spans[hostIndex+1:] {
		remote = append(remote, span.text)
	}
	return commandSSH(spans, sshAt, hostIndex), strings.Join(remote, " "), true
}

func sshTokenIndex(spans []shellSpan) int {
	if len(spans) == 0 {
		return -1
	}
	if isSSH(spans[0].text) {
		return 0
	}
	if spans[0].text == "command" && len(spans) > 1 && isSSH(spans[1].text) {
		return 1
	}
	return -1
}

func isSSH(token string) bool {
	return token == "ssh" || strings.HasSuffix(token, "/ssh")
}

func commandSSH(spans []shellSpan, sshAt, hostIndex int) string {
	words := []string{"command", spans[sshAt].text}
	hasTTY := false
	for i := sshAt + 1; i <= hostIndex; i++ {
		if spans[i].text == "-t" || spans[i].text == "-tt" {
			hasTTY = true
		}
		words = append(words, spans[i].text)
	}
	if !hasTTY {
		withTTY := make([]string, 0, len(words)+1)
		withTTY = append(withTTY, words[:2]...)
		withTTY = append(withTTY, "-tt")
		withTTY = append(withTTY, words[2:]...)
		words = withTTY
	}
	return strings.Join(words, " ")
}

func sshOptionTakesValue(token string) bool {
	if len(token) != 2 || token[0] != '-' {
		return false
	}
	switch token[1] {
	case 'b', 'c', 'D', 'E', 'e', 'F', 'I', 'i', 'J', 'L', 'l', 'm', 'O', 'o', 'p', 'Q', 'R', 'S', 'W', 'w':
		return true
	default:
		return false
	}
}

func singleQuote(value string) string {
	return "'" + strings.ReplaceAll(value, "'", `'\''`) + "'"
}

type shellSpan struct {
	text string
	end  int
}

func shellWordSpans(line string) []shellSpan {
	var spans []shellSpan
	var current strings.Builder
	var quote rune
	flush := func(end int) {
		if current.Len() == 0 {
			return
		}
		spans = append(spans, shellSpan{text: current.String(), end: end})
		current.Reset()
	}
	for index, r := range line {
		if quote != 0 {
			if r == quote {
				quote = 0
				continue
			}
			current.WriteRune(r)
			continue
		}
		if r == '\'' || r == '"' {
			quote = r
			continue
		}
		if r == ' ' || r == '\t' {
			flush(index)
			continue
		}
		current.WriteRune(r)
	}
	flush(len(line))
	return spans
}

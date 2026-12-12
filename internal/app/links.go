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

// warpCommands is the custom code, with grok --resume added last.
// A bare ssh stays interactive so Warp can attach its input editor.
// typed is entered at that prompt. An ssh that already has a remote command
// keeps the following lines on that command, because Warp will not attach.
func warpCommands(code, id string) ([]string, string, error) {
	if !idRE.MatchString(id) {
		return nil, "", errLinkCode
	}
	normalized, err := normalizeLinkCode(code)
	if err != nil {
		return nil, "", err
	}
	lines := []string{}
	if normalized != "" {
		lines = append(lines, strings.Split(normalized, "\n")...)
	}
	lines = append(lines, "grok --resume "+id)
	for i, line := range lines {
		_, remote, ok := splitSSH(line)
		if !ok {
			continue
		}
		if remote != "" {
			return foldSSH(lines), "", nil
		}
		typed := strings.Join(lines[i+1:], " && ")
		if typed == "" {
			break
		}
		out := append([]string{}, lines[:i+1]...)
		return out, typed, nil
	}
	return lines, "", nil
}

func foldSSH(lines []string) []string {
	for i, line := range lines {
		prefix, remote, ok := splitSSH(line)
		if !ok {
			continue
		}
		parts := []string{}
		if remote != "" {
			parts = append(parts, remote)
		}
		if i+1 < len(lines) {
			parts = append(parts, lines[i+1:]...)
		}
		if len(parts) == 0 {
			continue
		}
		out := append([]string{}, lines[:i]...)
		return append(out, prefix+" "+singleQuote(strings.Join(parts, " && ")))
	}
	return lines
}

// splitSSH separates a connection line from a remote command already on it.
// prefix is that line through the destination, with -t when it was missing.
func splitSSH(line string) (string, string, bool) {
	spans := shellWordSpans(line)
	if len(spans) == 0 || (spans[0].text != "ssh" && !strings.HasSuffix(spans[0].text, "/ssh")) {
		return "", "", false
	}
	hostIndex := -1
	for i := 1; i < len(spans); i++ {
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
	prefix := strings.TrimSpace(line[:spans[hostIndex].end])
	var remote []string
	for _, span := range spans[hostIndex+1:] {
		remote = append(remote, span.text)
	}
	return withForcedTTY(prefix, spans[0].text), strings.Join(remote, " "), true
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

func withForcedTTY(line, command string) string {
	for _, word := range shellWords(line) {
		if word == "-t" || word == "-tt" {
			return line
		}
	}
	rest := strings.TrimSpace(strings.TrimPrefix(line, command))
	if rest == "" {
		return command + " -t"
	}
	return command + " -t " + rest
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

func shellWords(line string) []string {
	spans := shellWordSpans(line)
	words := make([]string, len(spans))
	for i, span := range spans {
		words[i] = span.text
	}
	return words
}

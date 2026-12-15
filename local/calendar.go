package main

import (
	"crypto/sha1"
	"encoding/hex"
	"fmt"
	"net/http"
	"regexp"
	"strings"
	"time"
)

var isoDateRange = regexp.MustCompile(`(\d{4}-\d{2}-\d{2})\s*(?:to|until|–|—|-)\s*(\d{4}-\d{2}-\d{2})`)

func parseSportDate(raw string, now time.Time) (time.Time, bool) {
	raw = strings.TrimSpace(strings.Trim(raw, ",."))
	if raw == "" {
		return time.Time{}, false
	}
	for _, layout := range []string{"2006-01-02", "Jan 2, 2006", "January 2, 2006", "2 Jan 2006", "2 January 2006"} {
		if parsed, err := time.Parse(layout, raw); err == nil {
			return parsed, true
		}
	}
	for _, layout := range []string{"Jan 2", "January 2", "2 Jan", "2 January"} {
		if parsed, err := time.Parse(layout, raw); err == nil {
			year := now.Year()
			date := time.Date(year, parsed.Month(), parsed.Day(), 0, 0, 0, 0, time.UTC)
			if date.Before(now.UTC().AddDate(0, 0, -45)) {
				date = date.AddDate(1, 0, 0)
			}
			return date, true
		}
	}
	return time.Time{}, false
}

// parseSportDateRange turns the loose dates returned by the esports feed
// ("Feb 20 – Mar 1", "2026-03-01 - 2026-03-15") into an inclusive all-day range.
func parseSportDateRange(raw string, now time.Time) (time.Time, time.Time, bool) {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return time.Time{}, time.Time{}, false
	}
	if match := isoDateRange.FindStringSubmatch(raw); len(match) == 3 {
		start, err1 := time.Parse("2006-01-02", match[1])
		end, err2 := time.Parse("2006-01-02", match[2])
		if err1 == nil && err2 == nil {
			if end.Before(start) {
				end = start
			}
			return start.UTC(), end.UTC(), true
		}
	}
	parts := strings.FieldsFunc(raw, func(r rune) bool { return r == '–' || r == '—' })
	if len(parts) == 1 {
		// Split a spaced hyphen range without breaking ISO or "2 Jan" pieces.
		if index := strings.Index(raw, " - "); index > 0 {
			parts = []string{raw[:index], raw[index+3:]}
		} else if index := strings.Index(raw, " to "); index > 0 {
			parts = []string{raw[:index], raw[index+4:]}
		}
	}
	if len(parts) == 1 {
		start, ok := parseSportDate(parts[0], now)
		if !ok {
			return time.Time{}, time.Time{}, false
		}
		return start, start, true
	}
	start, ok := parseSportDate(parts[0], now)
	if !ok {
		return time.Time{}, time.Time{}, false
	}
	endRaw := strings.TrimSpace(strings.Join(parts[1:], " "))
	// If only the end carries a year and the start did not, borrow it.
	if !strings.ContainsAny(parts[0], "0123456789") || (!strings.Contains(parts[0], "20") && strings.Contains(endRaw, "20")) {
		if match := regexp.MustCompile(`\b(20\d{2})\b`).FindString(endRaw); match != "" {
			start, _ = parseSportDate(parts[0]+", "+match, now)
		}
	}
	end, ok := parseSportDate(endRaw, now)
	if !ok {
		end = start
	}
	if end.Before(start) {
		end = end.AddDate(1, 0, 0)
	}
	return start, end, true
}

func icsEscape(value string) string {
	replacer := strings.NewReplacer("\\", "\\\\", ";", "\\;", ",", "\\,", "\r\n", "\\n", "\n", "\\n", "\r", "\\n")
	return replacer.Replace(strings.TrimSpace(value))
}

func icsFold(line string) string {
	if len(line) <= 73 {
		return line
	}
	var out strings.Builder
	first := true
	runes := []rune(line)
	for len(runes) > 0 {
		limit := 72
		if !first {
			out.WriteString("\r\n ")
			limit = 71
		}
		if len(runes) <= limit {
			out.WriteString(string(runes))
			break
		}
		cut := limit
		for cut > 1 && runes[cut]&0xC0 == 0x80 {
			cut--
		}
		out.WriteString(string(runes[:cut]))
		runes = runes[cut:]
		first = false
	}
	return out.String()
}

// buildICS exports upcoming and active esports events as an all-day calendar.
// Events whose dates can't be parsed are skipped rather than exported as today.
func buildICS(events []sportEvent, now time.Time) string {
	var out strings.Builder
	out.WriteString("BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Valvet//VCT Calendar//EN\r\nCALSCALE:GREGORIAN\r\nMETHOD:PUBLISH\r\n")
	out.WriteString("X-WR-CALNAME:Valvet VCT events\r\n")
	stamp := now.UTC().Format("20060102T150405Z")
	for _, event := range events {
		name := strings.TrimSpace(event.Name)
		if name == "" {
			continue
		}
		start, end, ok := parseSportDateRange(event.Dates, now)
		if !ok {
			continue
		}
		sum := sha1.Sum([]byte(name + "|" + start.Format("2006-01-02") + "|" + end.Format("2006-01-02")))
		uid := hex.EncodeToString(sum[:12]) + "@valvet"
		description := []string{}
		if event.Status != "" {
			description = append(description, "Status: "+event.Status)
		}
		if event.Prize != "" {
			description = append(description, "Prize: "+event.Prize)
		}
		if event.URL != "" {
			description = append(description, event.URL)
		}
		out.WriteString("BEGIN:VEVENT\r\n")
		out.WriteString(icsFold("UID:"+uid) + "\r\n")
		out.WriteString("DTSTAMP:" + stamp + "\r\n")
		out.WriteString("DTSTART;VALUE=DATE:" + start.Format("20060102") + "\r\n")
		out.WriteString("DTEND;VALUE=DATE:" + end.AddDate(0, 0, 1).Format("20060102") + "\r\n")
		out.WriteString(icsFold("SUMMARY:"+icsEscape(name)) + "\r\n")
		if len(description) > 0 {
			out.WriteString(icsFold("DESCRIPTION:"+icsEscape(strings.Join(description, "\n"))) + "\r\n")
		}
		if event.URL != "" {
			out.WriteString(icsFold("URL:"+event.URL) + "\r\n")
		}
		out.WriteString("BEGIN:VALARM\r\nACTION:DISPLAY\r\nTRIGGER:-P1D\r\nDESCRIPTION:" + icsEscape(name+" starts tomorrow") + "\r\nEND:VALARM\r\n")
		out.WriteString("END:VEVENT\r\n")
	}
	out.WriteString("END:VCALENDAR\r\n")
	return out.String()
}

func handleCalendarICS(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "method", http.StatusMethodNotAllowed)
		return
	}
	page, _, _ := loadEsportPage()
	w.Header().Set("Content-Type", "text/calendar; charset=utf-8")
	w.Header().Set("Content-Disposition", `attachment; filename="valvet-vct.ics"`)
	w.Header().Set("Cache-Control", "no-store")
	_, _ = fmt.Fprint(w, buildICS(page.Events, time.Now()))
}

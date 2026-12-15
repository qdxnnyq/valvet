package main

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"os"
	"runtime"
	"strings"
	"testing"
	"time"
)

func testDiagnosticCapture(t *testing.T) *diagnosticCapture {
	t.Helper()
	capture := newDiagnosticCapture()
	capture.duration = 10 * time.Minute
	capture.maxBytes = 1 << 20
	capture.enable(true)
	if _, err := capture.startIn(t.TempDir()); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { capture.stop("test") })
	return capture
}

func TestDiagnosticErrorClass(t *testing.T) {
	tests := []struct {
		name string
		err  error
		want string
	}{
		{name: "none", want: ""},
		{name: "deadline", err: context.DeadlineExceeded, want: "timeout"},
		{name: "cancelled", err: context.Canceled, want: "cancelled"},
		{name: "other", err: errors.New("sensitive URL and token"), want: "network"},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			if got := diagnosticErrorClass(test.err); got != test.want {
				t.Fatalf("diagnosticErrorClass() = %q, want %q", got, test.want)
			}
		})
	}
}

func TestDiagnosticDownloadRequiresDeveloperUnlock(t *testing.T) {
	capture := newDiagnosticCapture()
	if _, _, err := capture.openLast(); !errors.Is(err, os.ErrPermission) {
		t.Fatalf("openLast() error = %v, want permission denied while locked", err)
	}
}

func TestDiagnosticRouteNameOmitsDynamicPath(t *testing.T) {
	if got := diagnosticRouteName("/api/state"); got != "state" {
		t.Fatalf("diagnosticRouteName() = %q, want state", got)
	}
	for _, path := range []string{
		"/api/player/private-puuid",
		"/api/private-puuid",
		"/api/state?puuid=private",
		"/api/",
		"/assets/app.css",
	} {
		if got := diagnosticRouteName(path); got != "other" {
			t.Errorf("diagnosticRouteName(%q) = %q, want other", path, got)
		}
	}
}

func TestDiagnosticEndpointNameIsSpecificButRedactsDynamicIDs(t *testing.T) {
	const secret = "private-party-id-123"
	if got := diagnosticEndpointName("riot_api", "/parties/v1/players/"+secret); got != "party_player" {
		t.Fatalf("party player endpoint name = %q, want party_player", got)
	}
	if got := diagnosticEndpointName("riot_api", "/parties/v1/parties/"+secret); got != "party_roster" {
		t.Fatalf("party endpoint name = %q, want party_roster", got)
	}
	if got := diagnosticEndpointName("riot_local", "/chat/v4/presences"); got != "client_presence" {
		t.Fatalf("presence endpoint name = %q, want client_presence", got)
	}
	if got := diagnosticEndpointName("riot_api", "/unknown/"+secret); got != "riot_api" {
		t.Fatalf("unknown endpoint name = %q, want generic client name", got)
	}
}

func TestDiagnosticTransportDoesNotWriteRequestOrResponseData(t *testing.T) {
	const secret = "private-user-token-937"
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusBadGateway)
		_, _ = w.Write([]byte(secret))
	}))
	defer server.Close()

	capture := testDiagnosticCapture(t)
	request, err := http.NewRequest(http.MethodGet, server.URL+"/parties/v1/parties/"+secret+"?token="+secret, nil)
	if err != nil {
		t.Fatal(err)
	}
	request.Header.Set("Authorization", secret)
	response, err := (diagnosticTransport{
		base:    http.DefaultTransport,
		name:    "riot_api",
		capture: capture,
	}).RoundTrip(request)
	if err != nil {
		t.Fatal(err)
	}
	response.Body.Close()
	capture.stop("test")

	file, _, err := capture.openLast()
	if err != nil {
		t.Fatal(err)
	}
	defer file.Close()
	raw, err := os.ReadFile(capture.lastPath)
	if err != nil {
		t.Fatal(err)
	}
	text := string(raw)
	if strings.Contains(text, secret) || strings.Contains(text, "/matches/") || strings.Contains(text, "Authorization") {
		t.Fatalf("diagnostic log contains request or response data: %s", text)
	}
	if !strings.Contains(text, `"category":"upstream"`) ||
		!strings.Contains(text, `"name":"party_roster"`) ||
		!strings.Contains(text, `"status":502`) {
		t.Fatalf("diagnostic log is missing safe request metadata: %s", text)
	}
}

func TestDiagnosticMiddlewareRecordsSafeRouteTiming(t *testing.T) {
	capture := testDiagnosticCapture(t)
	old := diagnosticLog
	diagnosticLog = capture
	t.Cleanup(func() { diagnosticLog = old })

	handler := diagnosticMiddleware(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusServiceUnavailable)
		_, _ = w.Write([]byte("private response body"))
	}))
	request := httptest.NewRequest(http.MethodGet, "/api/state?player=private-puuid", nil)
	handler.ServeHTTP(httptest.NewRecorder(), request)
	capture.stop("test")

	raw, err := os.ReadFile(capture.lastPath)
	if err != nil {
		t.Fatal(err)
	}
	text := string(raw)
	if strings.Contains(text, "private-puuid") || strings.Contains(text, "private response body") {
		t.Fatalf("diagnostic log contains query or response data: %s", text)
	}
	if !strings.Contains(text, `"category":"app_api"`) ||
		!strings.Contains(text, `"name":"state"`) ||
		!strings.Contains(text, `"status":503`) {
		t.Fatalf("diagnostic log is missing safe API metadata: %s", text)
	}
}

func TestDiagnosticCaptureStopsAtTimeAndSizeLimits(t *testing.T) {
	t.Run("time", func(t *testing.T) {
		capture := newDiagnosticCapture()
		current := time.Now()
		capture.now = func() time.Time { return current }
		capture.duration = time.Hour
		capture.maxBytes = 1 << 20
		capture.enable(true)
		if _, err := capture.startIn(t.TempDir()); err != nil {
			t.Fatal(err)
		}
		current = current.Add(time.Hour + time.Second)
		capture.record(diagnosticEvent{Category: "ui", Name: "history"})
		status := capture.status()
		if status.Active || status.StopReason != "time_limit" {
			t.Fatalf("capture status = %#v, want a stopped time-limited capture", status)
		}
	})

	t.Run("size", func(t *testing.T) {
		capture := newDiagnosticCapture()
		capture.duration = time.Hour
		capture.maxBytes = 256
		capture.enable(true)
		if _, err := capture.startIn(t.TempDir()); err != nil {
			t.Fatal(err)
		}
		for i := 0; i < 10; i++ {
			capture.record(diagnosticEvent{Category: "upstream", Name: "rank_api", DurationMS: 100})
		}
		status := capture.status()
		if status.Active || status.StopReason != "size_limit" || status.SizeBytes > capture.maxBytes {
			t.Fatalf("capture status = %#v, want a size-limited capture within %d bytes", status, capture.maxBytes)
		}
	})
}

func TestDiagnosticDetailSanitizesAndStaysBounded(t *testing.T) {
	raw := "hello\nworld\t" + strings.Repeat("x", 300)
	got := safeDiagnosticDetail(raw)
	if strings.ContainsAny(got, "\n\r\t") || len(got) > diagnosticDetailMax {
		t.Fatalf("safeDiagnosticDetail() = %q (len %d), want single-line and bounded", got, len(got))
	}
	if got := diagnosticLabel("button:<img src=x> player=Alice"); got != "button:img src=x player=Alice" {
		t.Fatalf("diagnosticLabel() = %q, want only label characters", got)
	}
}

func TestDiagnosticHostNameLabels(t *testing.T) {
	tests := map[string]string{
		"api.github.com":            "github",
		"raw.githubusercontent.com": "github",
		"ntfy.sh":                   "ntfy",
		"discord.com":               "discord",
		"formsubmit.co":             "feedback",
		"media.valorant-api.com":    "valorant_api",
		"playvalorant.com":          "valorant_web",
		"tracker.gg":                "tracker",
		"vlr.gg":                    "vlr",
		"127.0.0.1":                 "local_device",
		"some.unknown.example":      "internet",
	}
	for host, want := range tests {
		if got := diagnosticHostName(host); got != want {
			t.Fatalf("diagnosticHostName(%q) = %q, want %q", host, got, want)
		}
	}
}

func TestDiagnosticCaptureStartsWithSeqAndRuntimeInfo(t *testing.T) {
	capture := testDiagnosticCapture(t)
	capture.record(diagnosticEvent{Category: "ui", Name: "tab", Detail: "history"})
	capture.stop("test")
	raw, err := os.ReadFile(capture.lastPath)
	if err != nil {
		t.Fatal(err)
	}
	lines := strings.Split(strings.TrimSpace(string(raw)), "\n")
	if len(lines) < 3 {
		t.Fatalf("expected started, event, and stopped lines, got %d: %s", len(lines), raw)
	}
	for i, line := range lines[:len(lines)-1] {
		if !strings.Contains(line, `"seq":`+string(rune('1'+i))) {
			t.Fatalf("line %d missing expected seq: %s", i+1, line)
		}
	}
	if !strings.Contains(lines[0], runtime.GOOS+"/"+runtime.GOARCH) || !strings.Contains(lines[0], "max_bytes=") {
		t.Fatalf("started line missing runtime or limits: %s", lines[0])
	}
	if strings.Contains(string(raw), "private") {
		t.Fatalf("unexpected private data in log: %s", raw)
	}
}

func TestDiagnosticUpstreamTransportUsesHostLabelAndMethod(t *testing.T) {
	const secret = "private-url-secret-55"
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		_, _ = w.Write([]byte(secret))
	}))
	defer server.Close()
	capture := testDiagnosticCapture(t)
	request, err := http.NewRequest(http.MethodPost, server.URL+"/hook/"+secret+"?key="+secret, strings.NewReader("body-secret"))
	if err != nil {
		t.Fatal(err)
	}
	response, err := (diagnosticTransport{base: http.DefaultTransport, name: "upstream", capture: capture}).RoundTrip(request)
	if err != nil {
		t.Fatal(err)
	}
	response.Body.Close()
	capture.stop("test")
	raw, err := os.ReadFile(capture.lastPath)
	if err != nil {
		t.Fatal(err)
	}
	text := string(raw)
	if strings.Contains(text, secret) || strings.Contains(text, "body-secret") {
		t.Fatalf("upstream log contains URL or body: %s", text)
	}
	for _, want := range []string{`"category":"upstream"`, `"name":"local_device"`, `"method":"POST"`, `"status":200`} {
		if !strings.Contains(text, want) {
			t.Fatalf("upstream log missing %s: %s", want, text)
		}
	}
}

func TestDevtoolsRecordsSanitizedUIEventsAndWiderTimings(t *testing.T) {
	capture := testDiagnosticCapture(t)
	old := diagnosticLog
	diagnosticLog = capture
	t.Cleanup(func() { diagnosticLog = old })
	mux := http.NewServeMux()
	registerDiagnosticRoutes(mux)
	post := func(body string) {
		request := httptest.NewRequest(http.MethodPost, "/api/devtools", strings.NewReader(body))
		recorder := httptest.NewRecorder()
		mux.ServeHTTP(recorder, request)
		if recorder.Code != http.StatusOK {
			t.Fatalf("devtools POST %s = %d: %s", body, recorder.Code, recorder.Body.String())
		}
	}
	post(`{"action":"unlock"}`)
	post(`{"action":"start"}`)
	post(`{"action":"ui_event","name":"tab","detail":"settings:about"}`)
	post(`{"action":"ui_event","name":"api_fail","detail":"GET /api/state status=500 <token=secret-123>"}`)
	post(`{"action":"ui_event","name":"badname","detail":"x\ny"}`)
	post(`{"action":"ui_timing","name":"settings","duration_ms":42}`)
	capture.stop("test")
	raw, err := os.ReadFile(capture.lastPath)
	if err != nil {
		t.Fatal(err)
	}
	text := string(raw)
	for _, want := range []string{
		`"category":"ui","name":"tab","detail":"settings:about"`,
		`"category":"ui","name":"api_fail","detail":"GET /api/state status=500 token=secret-123"`,
		`"category":"ui","name":"client","detail":"x y"`,
		`"category":"ui","name":"settings","duration_ms":42`,
	} {
		if !strings.Contains(text, want) {
			t.Fatalf("devtools log missing %s: %s", want, text)
		}
	}
	if strings.Contains(text, "<token") || strings.Contains(text, "secret-123>") {
		t.Fatalf("devtools log kept disallowed characters: %s", text)
	}
}

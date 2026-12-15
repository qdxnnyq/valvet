package main

import (
	"net/http"
	"time"
)

// Outbound HTTP clients live here so every third-party call has a timeout
// and a single place to adjust it. Riot transports are built in client.go
// and riot_transport.go; these cover the rest of the network surface.

func newHTTPClient(timeout time.Duration) *http.Client {
	return &http.Client{Timeout: timeout, Transport: diagnosticTransport{name: "upstream"}}
}

func newRiotLocalClient(port int, timeout time.Duration) *http.Client {
	return &http.Client{Timeout: timeout, Transport: localRiotTransport(port)}
}

var (
	// imageHTTP fetches remote artwork through /api/art.
	imageHTTP = newHTTPClient(12 * time.Second)
	// shortHTTP is for small local-network devices such as WLED.
	shortHTTP = newHTTPClient(1200 * time.Millisecond)
	// ntfyHTTP covers room and rate-board pub/sub.
	ntfyHTTP = newHTTPClient(10 * time.Second)
	// feedbackHTTP sends feedback through the form relay.
	feedbackHTTP = newHTTPClient(15 * time.Second)
	// quietLocal polls the local Riot client without blocking the UI.
	quietLocal = newRiotLocalClient(2, 1200*time.Millisecond)
)

package main

import (
	"context"
	"crypto/tls"
	"errors"
	"fmt"
	"net"
	"net/http"
	"time"
)

// localRiotTransport is for Riot Client's local API (https://127.0.0.1:<port>).
// That API serves a self-signed certificate, so verification is intentionally
// skipped. The dialer only accepts loopback addresses, so this transport can
// never be reused to reach a remote host even if a URL is built from bad input.
func localRiotTransport(conns int) *http.Transport {
	dialer := &net.Dialer{Timeout: 2 * time.Second, KeepAlive: 30 * time.Second}
	return &http.Transport{
		TLSClientConfig:     &tls.Config{InsecureSkipVerify: true}, // self-signed Riot Client cert on loopback
		MaxConnsPerHost:     conns,
		MaxIdleConnsPerHost: conns,
		DialContext: func(ctx context.Context, network, addr string) (net.Conn, error) {
			host, _, err := net.SplitHostPort(addr)
			if err != nil {
				return nil, err
			}
			ip := net.ParseIP(host)
			if ip == nil || host != "127.0.0.1" {
				return nil, fmt.Errorf("local Riot client refuses non-loopback address %q", host)
			}
			if !ip.IsLoopback() {
				return nil, errors.New("local Riot client refuses non-loopback address")
			}
			return dialer.DialContext(ctx, network, addr)
		},
	}
}

package main

import (
	"os"
	"path/filepath"
	"testing"
	"time"
)

func TestWaitForRiotOpensWhenLockfileAppears(t *testing.T) {
	calls := 0
	got := waitForRiotOrShow(func() bool { calls++; return calls >= 3 }, "", 2*time.Second, time.Millisecond)
	if !got || calls != 3 {
		t.Fatalf("got %v after %d checks, want true after 3", got, calls)
	}
}

func TestWaitForRiotOpensOnManualLaunchFlag(t *testing.T) {
	flag := filepath.Join(t.TempDir(), "show.flag")
	stale := flag + ".stale"
	_ = os.WriteFile(stale, []byte("1"), 0o600)
	go func() {
		time.Sleep(15 * time.Millisecond)
		_ = os.WriteFile(flag, []byte("1"), 0o600)
	}()
	start := time.Now()
	got := waitForRiotOrShow(func() bool { return false }, flag, 5*time.Second, 2*time.Millisecond)
	if !got {
		t.Fatalf("manual launch flag did not wake the wait")
	}
	if time.Since(start) > 2*time.Second {
		t.Fatalf("wait took %v, flag should wake it quickly", time.Since(start))
	}
	if _, err := os.Stat(flag); !os.IsNotExist(err) {
		t.Fatalf("flag should be consumed, stat err = %v", err)
	}
}

func TestWaitForRiotGivesUpAfterMax(t *testing.T) {
	start := time.Now()
	got := waitForRiotOrShow(func() bool { return false }, filepath.Join(t.TempDir(), "show.flag"), 30*time.Millisecond, 5*time.Millisecond)
	if got {
		t.Fatalf("should time out when Riot never opens")
	}
	if time.Since(start) > time.Second {
		t.Fatalf("wait overran: %v", time.Since(start))
	}
}

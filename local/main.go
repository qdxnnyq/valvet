package main

import (
	"fmt"
	"net"
	"net/http"
	"time"
)

func validPUUID(id string) bool {
	if len(id) != 36 {
		return false
	}
	for i, c := range id {
		switch i {
		case 8, 13, 18, 23:
			if c != '-' {
				return false
			}
		default:
			if !((c >= '0' && c <= '9') || (c >= 'a' && c <= 'f')) {
				return false
			}
		}
	}
	return true
}

func main() {
	if wantsUninstall() {
		uninstallValvet()
		return
	}
	migrateAppDirs()
	if !claimSingleInstance() {
		return
	}
	registerInstalled()
	token := loadAPIToken(valvetBase())
	app := newRiotClient()
	mux := http.NewServeMux()
	setCurrentAPIToken(token)
	registerDiagnosticRoutes(mux)
	registerSecurityRoutes(mux)
	registerShellRoutes(mux, app, token)
	registerLiveRoutes(mux, app, token)
	registerLeagueRoutes(mux)
	registerProfileRoutes(mux, app, token)
	registerStoreRoutes(mux, app, token)
	registerSocialRoutes(mux, app, token)
	registerToolsRoutes(mux, app, token)
	registerExtraRoutes(mux)
	registerLineupsRoutes(mux)
	startBackupLoop()
	port := 47823
	var listener net.Listener
	var err error
	for i := 0; i < 8; i++ {
		listener, err = net.Listen("tcp", fmt.Sprintf("127.0.0.1:%d", port+i))
		if err == nil {
			port += i
			break
		}
	}
	if listener == nil {
		maybeWaitForRiot()
		openApp("http://127.0.0.1:47823/")
		return
	}
	url := fmt.Sprintf("http://127.0.0.1:%d/", port)
	go func() {
		guard := newLocalGuard(token, port)
		setActiveGuard(guard)
		server := &http.Server{Handler: guard.middleware(diagnosticMiddleware(mux)), ReadHeaderTimeout: 5 * time.Second}
		_ = server.Serve(listener)
	}()
	maybeWaitForRiot()
	openApp(url)
}

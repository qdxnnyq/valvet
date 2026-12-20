package main

import (
	"fmt"
	"log"
	"net"
	"net/http"
	"os"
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
	// Read the previous run's stderr.log before this run's capture takes it
	// over: a Go fatal error or native exception left there is the verdict.
	prevStderrCrash = previousStderrCrash()
	startStdioCapture()
	startLog()
	notePreviousRun()
	defer func() {
		if r := recover(); r != nil {
			crashLog("main", r)
			exitLog("panic", fmt.Sprintf("unhandled panic in main: %v", r))
			os.Exit(3)
		}
	}()
	if wantsUninstall() {
		uninstallValvet()
		return
	}
	migrateAppDirs()
	if !claimSingleInstance() {
		exitLog("main", "another Valvet is already running")
		return
	}
	registerInstalled()
	token := loadAPIToken(valvetBase())
	app := newRiotClient()
	mux := http.NewServeMux()
	setCurrentAPIToken(token)
	registerDiagnosticRoutes(mux)
	registerCrashRoutes(mux)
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
	registerLeagueTabRoutes(mux)
	registerLeagueSocialRoutes(mux)
	registerLeaguePaneRoutes(mux)
	registerLeagueBuildRoutes(mux)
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
		exitLog("main", "no free port, handed over to the running copy")
		return
	}
	url := fmt.Sprintf("http://127.0.0.1:%d/", port)
	go func() {
		active := newLocalGuard(token, port)
		setActiveGuard(active)
		server := &http.Server{Handler: active.middleware(diagnosticMiddleware(mux)), ReadHeaderTimeout: 5 * time.Second, ErrorLog: log.New(crashLogWriter{}, "", 0)}
		defer func() {
			if r := recover(); r != nil {
				crashLog("http serve", r)
			}
		}()
		if err := server.Serve(listener); err != nil {
			appLog("http server stopped: " + err.Error())
		}
	}()
	maybeWaitForRiot()
	openApp(url)
}

package main

import (
	"bytes"
	_ "embed"
)

//go:embed index.html
var indexHTML []byte

//go:embed app.css
var appCSS []byte

//go:embed app-live.css
var appLiveCSS []byte

//go:embed app-history.css
var appHistoryCSS []byte

//go:embed app-maps.css
var appMapsCSS []byte

//go:embed app-league.css
var appLeagueCSS []byte

//go:embed app-lineups.css
var appLineupsCSS []byte

//go:embed app-find.css
var appFindCSS []byte

//go:embed js/app.js
var jsApp []byte

// appJS is the single concatenated script built from js/manifest.json by
// js/build.mjs. Sources stay separate so each module can still be checked on its own.
var appJS []byte

func init() {
	appJS = append([]byte(nil), jsApp...)
	appJS = bytes.ReplaceAll(appJS, []byte("__VALVET__"), []byte(appLabel))
	appJS = bytes.ReplaceAll(appJS, []byte("__MAPS__"), mapNamesJSON())
	indexHTML = bytes.ReplaceAll(indexHTML, []byte("__VALVET__"), []byte(appLabel))
}

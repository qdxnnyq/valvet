//go:build !windows

package main

func wantsUninstall() bool { return false }

func registerInstalled() {}

func uninstallValvet() {}

func startUninstall() string { return "Uninstall is only available on Windows." }

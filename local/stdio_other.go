//go:build !windows

package main

func startStdioCapture() {}

func stderrLogPath() string { return "" }

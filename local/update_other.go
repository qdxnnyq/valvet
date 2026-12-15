//go:build !windows

package main

import "errors"

func installUpdate(raw, wantSHA string) error {
	return errors.New("updates install from the Windows app")
}

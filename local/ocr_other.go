//go:build !windows

package main

import "errors"

func ocrImageFile(string) (string, error) {
	return "", errors.New("Screenshot OCR uses Windows built-in OCR. Fill the fields manually on this PC.")
}

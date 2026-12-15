package main

import (
	"encoding/base64"
	"errors"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strconv"
	"strings"
)

func saveUserFile(name, dataURL string, video, reveal bool) (string, error) {
	comma := strings.Index(dataURL, ",")
	if comma < 0 {
		return "", errors.New("expected a data URL")
	}
	prefix := strings.ToLower(dataURL[:comma])
	raw := dataURL[comma+1:]
	if !strings.HasPrefix(prefix, "data:") {
		return "", errors.New("expected a data URL")
	}
	buf, err := base64.StdEncoding.DecodeString(raw)
	if err != nil {
		return "", err
	}
	sniffed := http.DetectContentType(buf)
	if video {
		if !isMP4(buf) && !isWebM(buf) {
			return "", errors.New("unsupported video type")
		}
	} else {
		switch sniffed {
		case "image/png", "image/jpeg", "image/gif", "image/webp":
		default:
			return "", errors.New("unsupported image type")
		}
	}
	var dir string
	if video {
		dir, err = roundVideoDir()
	} else {
		dir, err = userPictureDir()
	}
	if err != nil {
		return "", err
	}
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return "", err
	}
	clean := strings.Map(func(r rune) rune {
		if r == '-' || r == '_' || r == '.' || (r >= 'a' && r <= 'z') || (r >= 'A' && r <= 'Z') || (r >= '0' && r <= '9') {
			return r
		}
		return '-'
	}, name)
	if clean == "" || clean == "." {
		if video {
			clean = "valvet-round.mp4"
		} else {
			clean = "valvet.png"
		}
	}
	if video {
		clean = videoFileName(clean, buf)
	}
	path := filepath.Join(dir, clean)
	if err := os.WriteFile(path, buf, 0o644); err != nil {
		return "", err
	}
	if video && isWebM(buf) {
		if next, convErr := transcodeToMP4(path); convErr == nil && next != "" {
			path = next
		}
	}
	if reveal {
		revealFile(path)
	}
	return path, nil
}

func userPictureDir() (string, error) {
	if dir := knownPictures(); dir != "" {
		return filepath.Join(dir, "Valvet"), nil
	}
	home, err := os.UserHomeDir()
	if err != nil {
		return "", err
	}
	return filepath.Join(home, "Pictures", "Valvet"), nil
}

func roundVideoDir() (string, error) {
	home, err := os.UserHomeDir()
	if err != nil {
		return "", err
	}
	dir := filepath.Join(home, "Videos", "Valvet")
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return "", err
	}
	collectRoundVideos(dir, home)
	return dir, nil
}

func collectRoundVideos(dst, home string) {
	roots := []string{
		filepath.Join(home, "Videos", "Velvet"),
		filepath.Join(home, "Pictures", "Valvet"),
		filepath.Join(home, "Pictures", "Velvet"),
	}
	if app := os.Getenv("APPDATA"); app != "" {
		roots = append(roots, filepath.Join(app, "Valvet"), filepath.Join(app, "Velvet"))
	}
	if base := velvetBase(); base != "" {
		roots = append(roots, base)
	}
	for _, root := range roots {
		if root == "" || sameDir(root, dst) {
			continue
		}
		_ = filepath.Walk(root, func(path string, info os.FileInfo, err error) error {
			if err != nil || info == nil {
				return nil
			}
			if info.IsDir() {
				switch strings.ToLower(info.Name()) {
				case "webview", "cache", "code cache", "gpucache", "shadercache":
					return filepath.SkipDir
				}
				return nil
			}
			ext := strings.ToLower(filepath.Ext(info.Name()))
			if ext != ".mp4" && ext != ".webm" {
				return nil
			}
			name := strings.ToLower(info.Name())
			if !strings.Contains(name, "valvet") && !strings.Contains(name, "velvet") && !strings.Contains(name, "round") {
				return nil
			}
			target := filepath.Join(dst, info.Name())
			if _, statErr := os.Stat(target); statErr == nil {
				target = filepath.Join(dst, strings.TrimSuffix(info.Name(), ext)+"-"+strconv.FormatInt(info.ModTime().Unix(), 10)+ext)
			}
			if err := os.Rename(path, target); err != nil {
				raw, readErr := os.ReadFile(path)
				if readErr != nil {
					return nil
				}
				if writeErr := os.WriteFile(target, raw, 0o644); writeErr == nil {
					_ = os.Remove(path)
				}
			}
			return nil
		})
	}
}

// videoFileName gives a clip the extension that matches its bytes. WebM is
// saved as .webm first; if ffmpeg is available saveUserFile transcodes it to
// MP4 and removes the WebM. Without ffmpeg the file stays an honest .webm
// instead of WebM bytes sitting in a file named .mp4.
func videoFileName(clean string, buf []byte) string {
	lower := strings.ToLower(clean)
	if isMP4(buf) && !strings.HasSuffix(lower, ".mp4") {
		return strings.TrimSuffix(clean, filepath.Ext(clean)) + ".mp4"
	}
	if isWebM(buf) && !strings.HasSuffix(lower, ".webm") {
		return strings.TrimSuffix(clean, filepath.Ext(clean)) + ".webm"
	}
	return clean
}

func isWebM(buf []byte) bool {
	return len(buf) >= 4 && buf[0] == 0x1A && buf[1] == 0x45 && buf[2] == 0xDF && buf[3] == 0xA3
}

func isMP4(buf []byte) bool {
	return len(buf) >= 8 && string(buf[4:8]) == "ftyp"
}

func transcodeToMP4(src string) (string, error) {
	ffmpeg, err := exec.LookPath("ffmpeg")
	if err != nil {
		return "", err
	}
	dst := strings.TrimSuffix(src, filepath.Ext(src)) + ".mp4"
	tmp := dst + ".part.mp4"
	cmd := exec.Command(ffmpeg, "-y", "-i", src, "-c:v", "libx264", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", tmp)
	if err := cmd.Run(); err != nil {
		_ = os.Remove(tmp)
		return "", err
	}
	if !strings.EqualFold(src, dst) {
		_ = os.Remove(dst)
	}
	if err := os.Rename(tmp, dst); err != nil {
		_ = os.Remove(tmp)
		return "", err
	}
	if !strings.EqualFold(src, dst) {
		_ = os.Remove(src)
	}
	return dst, nil
}

func revealFolder(path string) {
	if runtime.GOOS != "windows" || path == "" {
		return
	}
	_ = os.MkdirAll(path, 0o700)
	cmd := exec.Command("explorer", path)
	_ = cmd.Start()
}

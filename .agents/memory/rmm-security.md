---
name: RMM Security Rules
description: Security constraints for the RMM monitor checker — injection prevention, TLS, UDP semantics
---

- **ICMP**: Use `execFile("/bin/ping", [...args])` — never `exec()` with string interpolation. Target is already validated before reaching checkIcmp.
- **Target validation**: `validateTarget()` in checker.ts blocks private/loopback/link-local IPs and enforces safe hostname regex before ANY network call. This prevents SSRF.
- **TLS**: `rejectUnauthorized: true` is the default for HTTPS checks. Never set it to false globally.
- **UDP timeout**: Resolves as `status: "down"` — not "up". Timeout = unreachable or filtered, not open.
- **SMTP HELO injection**: Strip `\r\n` from smtpHelo before writing to socket.

**Why:** Code review flagged critical RCE (command injection via exec), SSRF via internal IP probing, TLS cert bypass, and UDP false positives. All fixed in checker.ts.

**How to apply:** Any future change to checker.ts must preserve execFile usage for ICMP and the validateTarget() guard at the top of performCheck().

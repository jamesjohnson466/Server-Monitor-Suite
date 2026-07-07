---
name: RMM security rules
description: Security constraints and probe implementation details for the NEXUS RMM checker
---

# RMM Security Rules

## ICMP implementation
- Raw ICMP sockets (`SOCK_RAW` / `CAP_NET_RAW`) and DGRAM ICMP (`net.ipv4.ping_group_range` sysctl) are both blocked in the Replit container.
- The checker uses lazy, promise-cached detection (`resolveIcmpMethod`) that runs once on the first ICMP check. A single shared `Promise` prevents concurrent detection races.
- Detection probes `1.1.1.1` via the ping binary; socket-level errors (regex: `SOCK_|socket.*[Pp]rotocol|[Pp]ermission|[Oo]peration not permitted`) are classified as "blocked" vs. network-level failures (host unreachable — ping still works).
- When ping is blocked, falls back to multi-port TCP probes: ports 80, 443, 53 in parallel. ECONNREFUSED = host is UP (port just closed). Any port that connects or refuses = UP. All timeout = DOWN.
- iputils is installed via `installSystemDependencies({ packages: ["iputils"] })` — the binary lands on PATH but the container still blocks ICMP sockets.

**Why:** CAP_NET_RAW is not granted to containers in the Replit NixOS environment; DGRAM ICMP also requires a sysctl (`net.ipv4.ping_group_range`) that is not set.

**How to apply:** Do not attempt to add SOCK_RAW or SOCK_DGRAM ICMP in the checker. The TCP fallback is the correct long-term approach for this environment.

## ICMP target validation
- `validateTarget()` blocks private IPs and localhost via `BLOCKED_PREFIXES` before any probe.
- `execFile` (not `exec`) used with fixed binary path — no shell injection possible.

## TLS
- TLS validation on by default for HTTPS monitors (`rejectUnauthorized: true`).

## UDP
- UDP timeout = DOWN (not UP) — connectionless protocol, timeout means unreachable or filtered.

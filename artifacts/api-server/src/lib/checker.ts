import * as https from "https";
import * as http from "http";
import * as net from "net";
import * as dgram from "dgram";
import { execFile } from "child_process";
import { promisify } from "util";
import { logger } from "./logger";

const execFileAsync = promisify(execFile);

export interface CheckOutcome {
  status: "up" | "down";
  responseTimeMs: number | null;
  errorMessage: string | null;
  metadata: Record<string, unknown> | null;
}

export interface MonitorCheckConfig {
  type: "https" | "tcp" | "icmp" | "udp" | "smtp" | "imap";
  target: string;
  port?: number | null;
  timeoutMs: number;
  config?: {
    expectedStatusCode?: number | null;
    keyword?: string | null;
    followRedirects?: boolean | null;
    smtpHelo?: string | null;
    tlsEnabled?: boolean | null;
  } | null;
}

// Strict hostname/IP validation — prevents command injection and SSRF against
// localhost / link-local / private ranges.
const SAFE_HOSTNAME_RE = /^(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}$|^(?:\d{1,3}\.){3}\d{1,3}$/;
const BLOCKED_PREFIXES = ["0.", "10.", "127.", "169.254.", "172.16.", "172.17.", "172.18.", "172.19.", "172.20.", "172.21.", "172.22.", "172.23.", "172.24.", "172.25.", "172.26.", "172.27.", "172.28.", "172.29.", "172.30.", "172.31.", "192.168.", "::1", "fc", "fd"];

function extractHostname(target: string): string {
  try {
    const url = target.startsWith("http") ? new URL(target) : null;
    return url ? url.hostname : target;
  } catch {
    return target;
  }
}

function validateTarget(target: string): string | null {
  const hostname = extractHostname(target);
  if (!SAFE_HOSTNAME_RE.test(hostname)) {
    return `Invalid hostname format: ${hostname}`;
  }
  for (const prefix of BLOCKED_PREFIXES) {
    if (hostname.startsWith(prefix)) {
      return `Target hostname is in a blocked range: ${hostname}`;
    }
  }
  return null; // valid
}

export async function performCheck(m: MonitorCheckConfig): Promise<CheckOutcome> {
  // Validate target before performing any network call
  const validationError = validateTarget(m.target);
  if (validationError) {
    return { status: "down", responseTimeMs: null, errorMessage: validationError, metadata: null };
  }

  const start = Date.now();
  try {
    switch (m.type) {
      case "https":
        return await checkHttps(m, start);
      case "tcp":
        return await checkTcp(m, start);
      case "icmp":
        return await checkIcmp(m, start);
      case "udp":
        return await checkUdp(m, start);
      case "smtp":
        return await checkSmtp(m, start);
      case "imap":
        return await checkImap(m, start);
      default:
        return { status: "down", responseTimeMs: null, errorMessage: "Unknown monitor type", metadata: null };
    }
  } catch (err) {
    return {
      status: "down",
      responseTimeMs: Date.now() - start,
      errorMessage: err instanceof Error ? err.message : String(err),
      metadata: null,
    };
  }
}

async function checkHttps(m: MonitorCheckConfig, start: number): Promise<CheckOutcome> {
  const url = m.target.startsWith("http") ? m.target : `https://${m.target}`;
  const expectedCode = m.config?.expectedStatusCode ?? null;
  const keyword = m.config?.keyword ?? null;
  const followRedirects = m.config?.followRedirects ?? true;
  // TLS validation is on by default; only disable if explicitly configured
  const rejectUnauthorized = true;

  return new Promise((resolve) => {
    const isHttps = url.startsWith("https");
    const mod = isHttps ? https : http;
    let settled = false;

    const settle = (outcome: CheckOutcome) => {
      if (!settled) {
        settled = true;
        resolve(outcome);
      }
    };

    const timeoutId = setTimeout(() => {
      req.destroy();
      settle({ status: "down", responseTimeMs: m.timeoutMs, errorMessage: "Request timed out", metadata: null });
    }, m.timeoutMs);

    const options: https.RequestOptions = {
      timeout: m.timeoutMs,
      rejectUnauthorized,
    };

    const req = mod.get(url, options, (res) => {
      const statusCode = res.statusCode ?? 0;

      // Handle redirects manually if followRedirects is false
      if (!followRedirects && statusCode >= 300 && statusCode < 400) {
        clearTimeout(timeoutId);
        res.resume(); // drain
        settle({ status: "down", responseTimeMs: Date.now() - start, errorMessage: `Redirect not followed: ${statusCode}`, metadata: { statusCode } });
        return;
      }

      let body = "";
      res.on("data", (chunk) => { body += chunk; });
      res.on("end", () => {
        clearTimeout(timeoutId);
        const elapsed = Date.now() - start;
        const codeOk = expectedCode !== null
          ? statusCode === expectedCode
          : statusCode >= 200 && statusCode < 400;
        const keywordOk = !keyword || body.includes(keyword);

        if (!codeOk) {
          settle({ status: "down", responseTimeMs: elapsed, errorMessage: `Expected status ${expectedCode ?? "2xx/3xx"}, got ${statusCode}`, metadata: { statusCode } });
        } else if (!keywordOk) {
          settle({ status: "down", responseTimeMs: elapsed, errorMessage: `Keyword "${keyword}" not found in response`, metadata: { statusCode } });
        } else {
          settle({ status: "up", responseTimeMs: elapsed, errorMessage: null, metadata: { statusCode } });
        }
      });
    });

    req.on("error", (err) => {
      clearTimeout(timeoutId);
      settle({ status: "down", responseTimeMs: Date.now() - start, errorMessage: err.message, metadata: null });
    });
  });
}

async function checkTcp(m: MonitorCheckConfig, start: number): Promise<CheckOutcome> {
  const port = m.port ?? 80;
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let settled = false;
    const settle = (outcome: CheckOutcome) => {
      if (!settled) { settled = true; resolve(outcome); }
    };

    const timeoutId = setTimeout(() => {
      socket.destroy();
      settle({ status: "down", responseTimeMs: m.timeoutMs, errorMessage: "Connection timed out", metadata: { port } });
    }, m.timeoutMs);

    socket.connect(port, m.target, () => {
      clearTimeout(timeoutId);
      socket.destroy();
      settle({ status: "up", responseTimeMs: Date.now() - start, errorMessage: null, metadata: { port } });
    });

    socket.on("error", (err) => {
      clearTimeout(timeoutId);
      settle({ status: "down", responseTimeMs: Date.now() - start, errorMessage: err.message, metadata: { port } });
    });
  });
}

// Resolve the ping binary at module load time, checking common paths.
// On NixOS the binary ends up in ~/.nix-profile/bin after `nix-env -i iputils`.
const PING_CANDIDATES = [
  "/run/wrappers/bin/ping",
  "/usr/bin/ping",
  "/bin/ping",
  `${process.env["HOME"] ?? "/root"}/.nix-profile/bin/ping`,
];
import * as fs from "fs";
const PING_BIN: string | null = PING_CANDIDATES.find((p) => {
  try { fs.accessSync(p, fs.constants.X_OK); return true; } catch { return false; }
}) ?? null;

async function checkIcmp(m: MonitorCheckConfig, start: number): Promise<CheckOutcome> {
  if (!PING_BIN) {
    return {
      status: "down",
      responseTimeMs: null,
      errorMessage: "ping binary not found on this host — ICMP checks unavailable",
      metadata: null,
    };
  }
  // Use execFile (not exec) with a fixed binary path to prevent shell injection.
  // Target is already validated as a safe hostname/IP before reaching here.
  const timeoutSec = Math.max(1, Math.floor(m.timeoutMs / 1000));
  try {
    const { stdout } = await execFileAsync(PING_BIN, ["-c", "1", "-W", String(timeoutSec), m.target], {
      timeout: m.timeoutMs + 1000,
    });
    const elapsed = Date.now() - start;
    // Parse "time=X ms" or "time=X" from ping output
    const match = stdout.match(/time[=<](\d+(?:\.\d+)?)/);
    const pingMs = match ? Math.round(parseFloat(match[1])) : elapsed;
    return { status: "up", responseTimeMs: pingMs, errorMessage: null, metadata: { method: "icmp" } };
  } catch (err) {
    return {
      status: "down",
      responseTimeMs: Date.now() - start,
      errorMessage: err instanceof Error ? err.message : "Ping failed",
      metadata: null,
    };
  }
}

async function checkUdp(m: MonitorCheckConfig, start: number): Promise<CheckOutcome> {
  // UDP is connectionless; a timeout means the port is unreachable or filtered.
  // We treat timeout as DOWN to avoid false positives.
  const port = m.port ?? 53;
  return new Promise((resolve) => {
    const client = dgram.createSocket("udp4");
    let settled = false;
    const settle = (outcome: CheckOutcome) => {
      if (!settled) {
        settled = true;
        try { client.close(); } catch {}
        resolve(outcome);
      }
    };

    const timeoutId = setTimeout(() => {
      settle({ status: "down", responseTimeMs: m.timeoutMs, errorMessage: "UDP check timed out — port unreachable or filtered", metadata: { port } });
    }, m.timeoutMs);

    client.on("error", (err) => {
      clearTimeout(timeoutId);
      // ECONNREFUSED means ICMP port-unreachable — port is closed
      settle({ status: "down", responseTimeMs: Date.now() - start, errorMessage: err.message, metadata: { port } });
    });

    client.on("message", () => {
      // Got a response — port is open and responding
      clearTimeout(timeoutId);
      settle({ status: "up", responseTimeMs: Date.now() - start, errorMessage: null, metadata: { port } });
    });

    // Send a minimal UDP packet; for DNS port 53 we could send a real query,
    // but a zero-byte probe is sufficient for basic reachability.
    const msg = Buffer.alloc(0);
    client.send(msg, 0, msg.length, port, m.target, (err) => {
      if (err) {
        clearTimeout(timeoutId);
        settle({ status: "down", responseTimeMs: Date.now() - start, errorMessage: err.message, metadata: { port } });
      }
    });
  });
}

async function checkSmtp(m: MonitorCheckConfig, start: number): Promise<CheckOutcome> {
  const port = m.port ?? (m.config?.tlsEnabled ? 465 : 25);
  const helo = m.config?.smtpHelo ?? "healthcheck.local";
  // Validate helo to prevent SMTP injection (no CRLF)
  const safeHelo = helo.replace(/[\r\n]/g, "").substring(0, 64);

  return new Promise((resolve) => {
    const socket = new net.Socket();
    let banner = "";
    let settled = false;
    const settle = (outcome: CheckOutcome) => {
      if (!settled) { settled = true; socket.destroy(); resolve(outcome); }
    };

    const timeoutId = setTimeout(() => {
      settle({ status: "down", responseTimeMs: m.timeoutMs, errorMessage: "SMTP connection timed out", metadata: null });
    }, m.timeoutMs);

    socket.connect(port, m.target, () => { /* wait for 220 banner */ });

    socket.on("data", (data) => {
      banner += data.toString();
      if (banner.includes("220")) {
        clearTimeout(timeoutId);
        socket.write(`EHLO ${safeHelo}\r\n`);
        settle({ status: "up", responseTimeMs: Date.now() - start, errorMessage: null, metadata: { banner: banner.split("\n")[0]?.trim(), port } });
      } else if (banner.length > 500) {
        clearTimeout(timeoutId);
        settle({ status: "down", responseTimeMs: Date.now() - start, errorMessage: `Unexpected SMTP banner: ${banner.substring(0, 80)}`, metadata: null });
      }
    });

    socket.on("error", (err) => {
      clearTimeout(timeoutId);
      settle({ status: "down", responseTimeMs: Date.now() - start, errorMessage: err.message, metadata: null });
    });
  });
}

async function checkImap(m: MonitorCheckConfig, start: number): Promise<CheckOutcome> {
  const port = m.port ?? (m.config?.tlsEnabled ? 993 : 143);
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let banner = "";
    let settled = false;
    const settle = (outcome: CheckOutcome) => {
      if (!settled) { settled = true; socket.destroy(); resolve(outcome); }
    };

    const timeoutId = setTimeout(() => {
      settle({ status: "down", responseTimeMs: m.timeoutMs, errorMessage: "IMAP connection timed out", metadata: null });
    }, m.timeoutMs);

    socket.connect(port, m.target, () => { /* wait for * OK banner */ });

    socket.on("data", (data) => {
      banner += data.toString();
      if (/\* OK/i.test(banner)) {
        clearTimeout(timeoutId);
        socket.write("a1 LOGOUT\r\n");
        settle({ status: "up", responseTimeMs: Date.now() - start, errorMessage: null, metadata: { banner: banner.split("\n")[0]?.trim(), port } });
      } else if (banner.length > 500) {
        clearTimeout(timeoutId);
        settle({ status: "down", responseTimeMs: Date.now() - start, errorMessage: `Unexpected IMAP banner: ${banner.substring(0, 80)}`, metadata: null });
      }
    });

    socket.on("error", (err) => {
      clearTimeout(timeoutId);
      settle({ status: "down", responseTimeMs: Date.now() - start, errorMessage: err.message, metadata: null });
    });
  });
}

logger.debug("Checker module loaded");

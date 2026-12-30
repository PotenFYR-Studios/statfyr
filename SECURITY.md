# Security Policy

## Supported Versions

| Version        | Supported |
|----------------|-----------|
| 1.0.0 (master) | ✅ |

## Reporting a Vulnerability

**Please do not report security vulnerabilities through public GitHub issues.**

Use GitHub's **private vulnerability reporting** for this repository:

1. Go to the **Security** tab of [PotenFYR-Studios/statfyr](https://github.com/PotenFYR-Studios/statfyr/security)
2. Click **Report a vulnerability**
3. Describe the issue and how to reproduce it

If private vulnerability reporting is not available, contact the maintainers directly through [PotenFYR Studios](https://potenfyr.in).

<!-- TODO(owner): replace/add a monitored security contact address here -->

Please include as much of the following as you can:

- The plugin version (`/statfyr status` or the jar name)
- Server software and version (Paper/Spigot/Purpur)
- A minimal reproduction (config, request, and response)
- Your assessment of severity and impact

## What to Expect

We will acknowledge reports as soon as possible, work with you to understand and reproduce the issue, and credit you in the fix release if you'd like.

## Scope Notes

Statfyr exposes an HTTP API on your server. Keep these in mind when assessing a report:

- Fresh installs listen on loopback. Existing installations keep their configured address and CORS policy. Review both before upgrading. Require authentication and TLS before exposing player statistics to a network.
- Rotate any API key previously embedded in the dashboard. Peer reporting requires a separate shared key.
- Reports about the plugin's own code (auth bypass, injection into responses, rate-limit or whitelist bypass, path traversal, etc.) are exactly what we want.

## Website admin and API credentials

See the [website security and customization reference](website/README.md#security-and-privacy). The Node service publishes player information using a server-side API credential. Use a separate admin token and an exact HTTPS admin origin. Keep the API port private. Rotate either credential immediately if exposed and restart the affected services.

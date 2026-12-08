# Security Policy — Project Musubi

## Supported Versions

Only the latest release on the `main` branch (**Project Musubi 1.0+**) receives security updates.

| Version | Supported |
| --- | --- |
| `1.0.x` (`main`) | Yes |
| `< 1.0` | No |

## Reporting a Vulnerability

**Please do NOT report security vulnerabilities through public GitHub Issues or Pull Requests.**

Instead, report vulnerabilities privately via:
1. **GitHub Private Vulnerability Reporting** (`Security` tab → `Report a vulnerability` on this repository), or
2. Contacting the repository maintainer directly via the email listed on their GitHub profile (`@ronnguyen579`).

Please include:
- A clear description of the vulnerability and affected endpoint/component.
- Steps to reproduce or a minimal proof of concept.
- Potential impact (e.g., auth bypass, XSS, SSRF, session leakage).

We aim to acknowledge reports within **72 hours** and coordinate disclosure once a fix is deployed.

## Security Architecture Highlights

- Password hashing uses Node.js `crypto.scryptSync` with per-user random salts and constant-time verification (`timingSafeEqual`).
- Sessions use `HttpOnly`, `SameSite=Lax`, `Secure` cookies (`animatch_sid`) stored as SHA-256 hashes in PostgreSQL; tokens are never stored in browser `localStorage`.
- Changing an account password automatically revokes all other active sessions for that account.
- Google Sign-In verifies JWT signatures cryptographically against Google's official JWKS keys (`RS256`), audience (`GOOGLE_CLIENT_ID`), issuer, expiry, and `email_verified`.
- Mutating API requests (`POST`, `PUT`, `PATCH`, `DELETE`) enforce Origin/Referer CSRF validation against `WEB_ORIGIN`.
- Strict MIME validation on avatar uploads blocks executable payloads such as `image/svg+xml`.

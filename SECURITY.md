# Security Policy

## Supported versions

Only the latest release of SpaceTodo receives security fixes. Please update before reporting.

| Version | Supported |
| ------- | --------- |
| 2.x     | ✅        |
| < 2.0   | ❌        |

## Reporting a vulnerability

Please **do not open a public issue** for security problems.

Report it privately through GitHub instead: go to the [Security tab](https://github.com/Ludoo0/spaceTodo/security) and click **Report a vulnerability**.

Please include:

- what the problem is and where (file, endpoint or setting)
- steps to reproduce it, or a proof of concept
- the impact you think it has
- the SpaceTodo version, and how you deploy it if relevant

You'll get an answer as soon as possible. Once a fix is released, the issue will be disclosed in the release notes, with credit if you like.

## Hardening your installation

SpaceTodo is self-hosted, so the security of a deployment depends on its operator. At minimum:

- serve it over HTTPS and set `COOKIE_SECURE=true`
- use a long, random `SESSION_SECRET` and a dedicated OIDC client
- never commit `.env` or other secrets
- don't expose PostgreSQL to the internet
- keep Docker images and dependencies up to date and back up regularly

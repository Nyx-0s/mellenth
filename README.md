# Mellenth — secure static starter

This repository contains a static landing page and a Vercel response-header configuration.

## Deploy

Import this repository into Vercel. Framework preset: Other. Build command: none. Output directory: repository root.

## Security configuration

Headers are defined in `vercel.json`: HSTS (one year, without preload), content-type protection, anti-framing, referrer policy, Content Security Policy and Permissions Policy.

The CSP permits Google reCAPTCHA frames and assets. Review and tighten it against the integrations actually used before adding application features. A static policy may require changes for analytics, external APIs, embedded media or authentication.

## Vulnerability disclosure

The disclosure file is at `/security.txt` at the site root. RFC 9116 specifies `/.well-known/security.txt`; Vercel's reserved path handling means this minimal static deployment does not claim that location is served. Configure a supported route/function or hosting setup before claiming RFC 9116 location compliance.

## Verification

After deployment, inspect response headers and test the live host with Mozilla Observatory, securityheaders.com and SSL Labs. Scanner grades are external test results, not guaranteed by this repository.

# vighnajith

Website and brand film for Vighnajith Advisories Private Limited, Bengaluru.

```
site/   the deployable website (static, no build step)
  index.html            the home page
  products/             products page
  style.css, app.js     shared by both pages
  img/                  logo and photos
  video/                brand film: web version (30 fps, ~9 MB), 1080p60 master, poster
  og-image.jpg          1200x630 share image
  robots.txt, sitemap.xml, _headers
contact-worker/   Cloudflare Worker that emails contact form enquiries
film/   source of the 60 s motion-graphics video (canvas film, rendered from code)
```

## Deploy on Cloudflare Pages

The live Pages project `vighnajith` is a direct-upload project (Cloudflare cannot convert it to Git-connected). Every push to `main` deploys `site/` via [.github/workflows/deploy.yml](.github/workflows/deploy.yml), which needs the repo secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. To deploy by hand from the repo root:

```
CLOUDFLARE_API_TOKEN=... CLOUDFLARE_ACCOUNT_ID=... npx wrangler pages deploy site --project-name vighnajith --branch main
```

- Always deploy the `site` folder (it must contain `index.html`) with `--branch main`; any other branch only makes a preview URL.
- A deploy never touches DNS or custom domains. The old GoDaddy "Launching Soon" page can only come back through DNS, never through a deploy.
- Keep the token in `.env` (git-ignored) as `CLOUDFLARE_API_TOKEN`; never paste it into commands or logs.

`site/_headers` allows scripts from this site only. Keep JavaScript in `site/app.js`; inline scripts are blocked.

## Contact form email

The form posts to `https://vighnajith.com/api/contact`, handled by the Cloudflare Worker in `contact-worker/`. It checks the fields, limits each visitor to 5 requests a minute (30 for the whole site), and emails vijay@vighnajith.com with reply-to set to the visitor. Nothing is stored. If the email cannot be sent, the page says so and offers a pre-filled email draft.

One-time setup in the Cloudflare dashboard, needed before any email is delivered:

1. Compute > Email Service > Email Sending > Onboard Domain > `vighnajith.com`. This adds records on the `cf-bounce` subdomain.
2. Email Routing > Destination Addresses > add `vijay@vighnajith.com`, then open the verification link sent to that inbox.

Do not enable Email Routing for the domain and do not change its MX records: mail is on Google Workspace.

Test with `node --test contact-worker`. Deploy by hand with `npx wrangler deploy` inside `contact-worker`; the API token needs Workers Scripts Edit and Workers Routes Edit.

## Photos

Photos in `site/img` are from Unsplash (Unsplash License), each kept in 960, 1920 and 3840 px widths. Unsplash IDs: hero `nApaSgkzaxg`, setup `HJckKnwCXxQ`, books `sW02MHv37yk`, tax `JhevWHCbVyw`, filings `snNHKZ-mGfE`, audit `k2eh5qyrce4`, about `Oexx7cEMKFA`, payroll `jpqyfK7GB4w` (Towfiqu barbhuiya), online `hpjSkU2UYSU` (Carlos Muza), onsite `GWe0dlVD9e0` (Benjamin Child), startups `Of_m3hMsoAA` (Jud Mackrill), city `XVyrHtQdNlk` (Priyansh Patidar, Bengaluru).

`straft-screenplay-*.webp` is the official Straft Studio screenshot from its [Microsoft Store listing](https://apps.microsoft.com/detail/9ngpjg8kzm52), in 1200 and 2400 px widths.

## Connect vighnajith.com (GoDaddy)

Simplest: move DNS to Cloudflare.
1. Cloudflare > Add a site > `vighnajith.com` (Free plan). Cloudflare shows two nameservers.
2. GoDaddy > My Products > Domains > vighnajith.com > DNS > Nameservers > Change > "I'll use my own nameservers" > paste the two Cloudflare nameservers > Save. Wait until Cloudflare shows the site as Active.
3. Pages project > Custom domains > Set up a custom domain > `vighnajith.com`, then again for `www.vighnajith.com`. Cloudflare adds the DNS records and HTTPS automatically.
4. Redirect rule (already configured; lives in Cloudflare, not in this repo): `www.vighnajith.com` -> `https://vighnajith.com` + path, 301, query string kept. Zone settings in place: Always Use HTTPS, minimum TLS 1.2, HSTS (30 days, no subdomains, no preload).

Note: GoDaddy keeps answering for the zone with its old parking records after the nameserver change. Resolvers that cached the old delegation keep getting them until that cache expires (up to 48 h after the change). Remove the stale GoDaddy DNS records so the old placeholder is no longer served.

If the domain also has email (vijay@vighnajith.com), copy its MX/TXT records from GoDaddy DNS into Cloudflare DNS before changing nameservers, or email will stop.

## Brand film

The finished film is in `film/renders` and is not published, because it shows a direct phone number.

## Rebuild the video (optional)

The film is `film/film.js` (a pure function of time, 120 bpm, 60 s) rendered with the motion-reel skill's `render.mjs`, `sfx.mjs` and `mix.mjs`.
`cd film && npm i && npx playwright install chromium`, then `node shots.mjs && node shots2.mjs` to re-capture the site UI into `assets/shots` (the capture scripts still target the previous site design and need new selectors first).
`audio/mix.m4a` is the mastered soundtrack.

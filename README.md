# E-Manuel Homes & Investments

Responsive real-estate marketplace and private owner dashboard for property listings, photos/videos, enquiries and inspection requests.

## Project
- Frontend: static HTML, CSS and JavaScript
- Backend: Supabase Auth, Postgres, Row Level Security and Storage
- Supabase project ref: `zozixmoglkweqaftuhnh`
- Supabase URL: https://zozixmoglkweqaftuhnh.supabase.co
- Storage bucket: `property-media`

The browser uses a Supabase publishable key only. Never place a Supabase secret/service-role key in frontend code.

## Database
The initial schema creates:
- `profiles` — customer and owner profiles
- `properties` — land, homes, shops, offices and commercial listings
- `property_media` — image/video references
- `enquiries` — customer enquiries
- `inspection_requests` — inspection requests

RLS is enabled on all five public tables. A private helper function restricts owner-only actions. Public visitors can view available properties and submit enquiries or inspection requests.

## Owner account
The owner email configured for the first owner role is `emmanuelikechukwuanih1@gmail.com`.
Create the account in Supabase Dashboard → Authentication → Users → Add user. Set a strong password and keep it private. The database signup trigger assigns the owner role only to that exact email. Other signups default to customer.

Then open the website and use **Owner login**.

## Publish with GitHub Pages
1. Open this repository's **Settings → Pages**.
2. Under Build and deployment, choose **Deploy from a branch**.
3. Select branch `main` and folder `/ (root)`, then Save.
4. Wait for GitHub Pages to publish the site.

## Local preview
Run a static web server from the repository root (ES modules require HTTP), for example:
`python -m http.server 8000`

## Important
Use real, owner-approved property photos, prices, descriptions and locations. Do not publish sample or placeholder listings as actual inventory.

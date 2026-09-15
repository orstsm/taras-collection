## September 2026 performance update

The current storefront uses lightweight CSS crystal animation, self-hosted fonts and WebP thumbnails. Earlier Three.js implementation notes below are historical. Run `npm test`, `npm run check` and `npm run seo` to validate and refresh the static sitemap. Hosting-only security headers are documented in [deployment/SECURITY-HEADERS.md](deployment/SECURITY-HEADERS.md); they are not applied by committing these files to GitHub Pages.

# Tara’s Collection

Mobile-first redesign of the supplied website. The full original ZIP was copied into this folder before editing. The storefront remains a static website and reads the existing Supabase project; no products or pictures need to be reuploaded.

## Open locally

Double-click **Start Preview.command**, then keep the preview window open. It starts the site at http://127.0.0.1:8766/ and opens a browser. Stop it with Control+C. Python 3 must be available (it is installed on the machine used for this work).

Do not open index.html directly as a file: the catalog loader needs a local web server. There is no dependency installation or build required.

## What changed

- New mobile-first homepage, catalog/search, product details, sizing, bag, and Messenger handoff.
- One bottom navigation bar; the product purchase bar replaces it when the inline controls are offscreen. No overlapping floating cart/chat controls.
- Continuously animated 3D quartz study with rotating beveled facets, studio reflections, gentle floating, and a unified deep-green hero. No hand or slideshow. Pause/play control, offscreen and background pausing, reduced-motion still rendering, and an image fallback when WebGL is unavailable. This is real-time browser animation, not an MP4.
- Decorative arrows removed from customer links and calls to action; simplified category cards. Functional previous/next gallery controls remain.
- Natural rectangular product photography, quieter color/type hierarchy, a maker story, ordering guidance, size help, care information, and delivery/payment FAQs.
- Search across all categories, result counts, filters, sorting, incremental product display, and working product links.
- Saved bag, explicit size selection for products with multiple sizes, stock checks, and clear order-summary copying/opening in Messenger. Merely opening Messenger does not confirm an order.
- Native dialog focus handling, keyboard controls, image enlargement, accessible labels, enabled zoom, and reduced motion support.
- Automatic monthly promotion expiry shared by cards, detail pages, sale results, saved bags and order summaries.

## Existing Supabase products and photos

The storefront reads the existing `products` table in the existing Supabase project through its public read API. It preserves product IDs and every original `images` URL. Gallery images load directly from Supabase Storage. Fetching is paginated so a growing collection is not restricted to the first response page.

The reviewed catalog contained **106 visible products and 412 photo references**. Those numbers can change as you manage the catalog. Hidden products remain hidden; sold-out products remain discoverable with their state clearly shown.

`data/products.json` is a public catalog snapshot for immediate initial display and a connection fallback. `data/image-map.json` and `assets/catalog/` contain lightweight, local copies of existing primary images for fast card thumbnails. They do not require or create Supabase uploads. New image URLs absent from this map work automatically using their original Supabase URL. Product galleries always retain all original photos.

For best cache behavior, upload replacements under new image URLs, as the existing manager already does. If overwriting the contents of the exact same image URL, remove its entry from `data/image-map.json` or regenerate the local thumbnail so the card reflects the replacement too.

New items/edits in Supabase appear on page load, a refresh, or when the tab regains focus after a minute. The customer interface reads data only. The original management code retains its original write operations for signed-in management; no catalog mutations or photo uploads were performed during this work.

## Monthly sales

Dates are interpreted as a campaign **year and month**, in **Asia/Manila (UTC+08:00)**. A date anywhere in August 2026 corresponds to that August campaign, ending at September 1, 2026 at 00:00 Philippine time. August campaigns have no discount in September. Future monthly campaigns start at their month boundary. Missing/invalid dates do not produce permanent discounts.

The original discount/date fields are retained as campaign metadata; they are not destructively erased from Supabase. Displayed prices and order calculations use the shared rules in `js/pricing.js`. This avoids depending on a database cleanup job. Saved bags are recalculated, and a price-change message appears when necessary. Open pages recheck expiry at the boundary and when returning to the tab.

Confirm previously agreed orders in Messenger separately; storefront changes do not alter those agreements.

## Management and original files

- `index.html`, `css/shop.css`, `js/shop.js`: redesigned customer experience.
- `js/catalog.js`: read-only paginated Supabase adapter, preserving existing photos and field variants.
- `js/pricing.js`: monthly sale validity and pricing.
- `js/store.js`: original data/cart engine with sale and stock fixes and improved fallback behavior.
- `manage.html`: preserved original management interface, accessible through the footer. Uses the existing Supabase configuration and auth flow. A small form hint explains monthly sale behavior.
- `js/admin.js`, `css/styles.css`, `js/app.js`: original management/legacy interface support; the old renderer also uses the new pricing helper.
- `draft.html`, `insert_proofs.sh`, `test_sb.js`, original assets and repository metadata were retained from the ZIP. `draft.html` is an old draft, not the new site entry point.
- `CNAME` is preserved. No custom domain or hosting settings were changed.

Customer account registration is not advertised in the new storefront. The old management page still contains its original account implementation and should be treated as legacy management functionality, not a new customer account service.

## Checks

Run `npm run check` for JavaScript syntax and `npm test` for the test suite; no npm packages are required. Node.js is required for these developer checks.

Validated:

- August boundary before/after midnight, Philippine/other timezone representations, December rollover, leap-year February, missing/invalid dates, future months, centavo calculations, and unavailable products.
- Expired saved-bag prices, new additions, stock limits across sizes, and removal.
- Paginated Supabase reading, lower server row caps, original image preservation, snake_case normalization, and API failures.
- Browser shopping flow at phone widths, desktop presentation, correct search heading, sale results, explicit size selection, saved-bag update, Messenger summary, gallery thumbnails/enlargement, and Back dismissing the bag.

The review used responsive browser viewports, not physical iOS/Android devices. No Messenger message, purchase, registration, management write, or deployment was performed. Test the external Messenger handoff on actual phones before publishing; the on-site copy fallback is included for apps/browsers that do not prefill a message.

## Content and publication

Shipping costs, payment methods, delivery promises, and return terms have not been invented. The site directs customers to Leslie for those details. It also does not fabricate testimonials, ratings, or reviews. The homepage displays existing customer transaction images from the Supabase proofs table, with original-post links where provided. Local original proofs provide an offline fallback. These are seller-shared transaction records, not independent authenticity certification. Only upload customer-approved screenshots with private details removed.

No analytics tracker was added. Measure actual completed Messenger orders separately from intent/handoff clicks. Production Core Web Vitals need validation after hosting.

This project is prepared locally. Upload the updated static files through the store’s existing hosting workflow when ready. Review management access and exclude obsolete drafts/utilities from public hosting if they are not needed. Keep existing Supabase permissions in place; this redesign does not require a new project, table, storage bucket, or product reupload.

## Crystal animation update

`js/hero-crystals.js` renders original quartz geometry using locally bundled Three.js 0.180.0 (MIT license included in `js/vendor/three/LICENSE`). The scene targets 30 fps and caps pixel density at 1.5. The library initializes when the hero enters view. No external video or graphics CDN is needed. Performance on physical phones should still be checked before publishing.

The crystals are editorial artwork, not exact representations of items for sale. Existing Supabase product photography remains unchanged. The fallback `assets/editorial/crystal-study.jpg` was generated with OpenAI image generation and converted to JPEG; it shows while the renderer loads or is unavailable.

Fallback prompt: “A sophisticated studio composition of exactly 3 translucent natural quartz points: one main clear smoky/pale sea-green quartz tilted diagonally, and two smaller clear crystal points. Sharp hexagonal facets, natural subtle inclusions, restrained softbox reflections. Seamless dark deep evergreen background, color #102c26. Wide landscape 1536x1024; crystals concentrated in the center/right, quiet dark negative space on the left. Entirely crystal focused. Refined, calm, atmospheric, soft studio light with controlled bright facet edges and realistic translucent refraction. Avoid hands, people, bracelet, text, logos, watermarks, sparkles, extra objects.”

Verified in responsive browser views at 390px and 1440px: canvas renders, animation continues beyond 45 seconds, pause holds its frame, mobile page width matches viewport, decorative arrows are absent, and bracelet navigation loads 73 pieces. Physical iOS/Android testing remains a pre-publication check.

## Management and trust signals update

Store management now has a dedicated matching header, sign-in presentation, and return-to-shop link. Existing authentication and management operations remain intact. The available management session was used for read-only navigation and preview checks; no live management writes were performed.

Product cards and detail pages show positive whole-number `soldCount` / `sold_count` values already recorded in the catalog. Missing or zero counts are omitted; stock status is never used to invent a sold quantity.

The customer transaction section reads the existing Supabase `proofs` table with pagination and displays the original images and source links. The browser loaded 17 records during verification.

`design-preview.html` is a clearly labeled, non-orderable example of the discount styling (Serene at a sample 20% off) and a recorded sold quantity (Yellow Jade: 2 sold in the snapshot). This page does not change the live catalog, prices, or sales counts. It is linked from Store management.

## Customer stories carousel

Transaction proofs now appear as one continuously moving horizontal row on desktop and mobile. Original captions provide short card titles; numbered placeholder labels are removed. The carousel starts automatically on a fresh page, as requested. Only the viewer’s play/pause button sets a lasting pause; dragging temporarily suspends movement and resumes on release. Offscreen and background movement stops. Loop copies are excluded from screen-reader and keyboard order; original-post links remain available. The hero uses an icon-only play/pause control with accessible labels.

Recommended next management improvements: separate Overview, Products, Offers and Customer Stories sections; explicit saving/saved/failed status with retry; a confirmed Record sale flow updating stock and sold count together; month-based campaign scheduling and preview; a dedicated short public title and card preview for customer stories. These recommendations are implemented in the update below using the existing tables; no schema migration was performed.

## Storefront and management completion

- Natural stones and charms no longer have the item-level “Handcrafted by Leslie” or “Made by Leslie” attribution. Bracelet attribution remains.
- Four original Leslie YouTube videos appear between the maker story and customer feedback. Thumbnails load lazily; tapping opens a YouTube privacy-enhanced player. Closing the panel removes the player so playback stops.
- Management has Overview, Products, Offers and Customer Stories sections around the existing forms. Save operations report confirmed cloud success/failure. Product edit failures retain the form and roll back optimistic local changes. Product IDs remain stable when names change. Product saves stay in management instead of redirecting into the old storefront.
- Record completed sale changes stock and sold count in one conditional database update. It rejects insufficient stock and stale concurrent changes, and marks the final piece sold out. A failed or uncertain response asks the admin to refresh before retrying; no sale is recorded simply because a customer opens Messenger.
- Offers use a campaign-month picker, discounted-price preview and Scheduled/Active/Ended state. Zero discount disables an offer. Existing month-end expiry remains.
- Customer stories retain the existing upload/link/caption form with a public card preview. A caption becomes the public title.
- 23 automated tests pass, including sale recording, concurrency conflicts, write failure, quantity validation, catalog pagination, cart and promotion expiry. Browser checks cover stone wording, autoplay movement, four video controls/player cleanup, management section navigation, offer preview and 390px page width. Live database mutations were not used for testing.

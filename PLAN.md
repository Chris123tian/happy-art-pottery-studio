# Website Improvements: Performance, Admin Features, Reviews & Layout Fixes

## Summary
Seven improvements to the Happy Art pottery studio website covering performance, admin tools, booking UX, reviews, and layout.

---

### 1. 🚀 Faster Image Loading
- [x] Add optimized image sizes (smaller thumbnails for gallery grids, medium for cards)
- [x] Use lower-resolution image URLs with width parameters where possible
- [x] Add placeholder backgrounds so content doesn't jump while images load
- [x] Enable progressive loading with blur-up effect on hero and gallery images

### 2. 🛠 Fix Admin Event Upload/Update Issues
- [x] Fix the event creation and update flow to handle image uploads more reliably
- [x] Add better error messages when uploads fail
- [x] Show a loading spinner overlay during image upload to prevent double-taps
- [x] Ensure form data is properly preserved when switching between create and edit modes

### 3. 📅 Date Picker for Booking
- [x] Replace the plain text "Date" field with a proper calendar date picker
- [x] Tapping the date field opens a calendar popup where customers pick a date
- [x] The selected date automatically fills in both the date and the day of the week
- [x] Remove the separate "Day" text field since it will be auto-calculated
- [x] Works on both web and mobile

### 4. 💰 Admin Price List Management
- [x] Add a new "Price List" section in the admin dashboard
- [x] Admin can edit all pricing categories: Pot Making (weekday/weekend, group sizes, amounts, durations) and Pot Painting prices
- [x] Admin can update payment notes (Momo number, deposit percentage, etc.)
- [x] Price changes appear instantly on the booking page for customers
- [x] Prices are stored in the database so they persist across sessions

### 5. ⭐ Customer Reviews System
- [x] Add a "Leave a Review" button on the home page in the testimonials section
- [x] Customers fill in their name, rating (1–5 stars), and review text
- [x] Submitted reviews go into a "pending" state and are not shown until approved
- [x] Admin gets a new "Reviews" management page to approve, reject, or delete reviews
- [x] Admin can also manually add reviews
- [x] Approved reviews display in the testimonials section on the home page

### 6. ↔️ "How It Works" Horizontal Layout
- [x] Change the 3 steps (Choose Your Class → Book Your Session → Create & Enjoy) from stacking vertically to displaying side by side in a horizontal row
- [x] Each step card takes equal width, reducing white space on the screen
- [x] Cleaner, more compact look that fills the screen width

### 7. 🖼 Service Images
- [x] Add an image above each service in the "Our Services" section on the home page
- [x] Each service (Wheel Throwing, Pot Painting, Free Hand Modeling, Pottery Sales) gets its own image
- [x] Admin can upload custom images for each service from the admin settings
- [x] Services section will look more visual and engaging with images alongside text
- [x] Images stored in the database and manageable from admin panel

---

## Update (December 2026)
- [x] Service and class images shown whole (contain)
- [x] Paystack 30% deposit + receipt sent to WhatsApp
- [x] Blog removed
- [x] Disclaimer added (booking page + home page)
- [x] New activities: Pot Designing, Lamp & Shade Painting, Textured Art
- [x] "Pottery Studio" renamed to "Art Studio"
- [x] About text rewritten
- [x] Instructor delete/photo update fixed
- [x] Cloudflare Durable Object backend + data migration (preview done; production needs publish, then `scripts/migrate.ts`)
- [x] Security hardening: login lockout, upload validation, CORS allowlist, booking/review validation, security headers (scan: 0 findings)
- [x] Email changed to happyartghana@gmail.com (admin login + site)
- [x] Real disclaimer text from PDF; price list updated to the flyer (Lamp & Shade GHS 600, Textured Art GHS 290, Pot Designing/Pot Painting GHS 200+, Paint your own pots GHS 150)
- [x] Faster images: ~900KB uploads, ETag/304 + immutable caching
- [x] Service charge added on top of 30% deposit (covers Paystack 1.95% fee; customer pays deposit + service charge, Happy Art receives full 30%) — shown on receipt/WhatsApp
- [x] Backend published live (web-happy-art-api) with data copied over; verified live_current
- [x] Backend CORS: main website domain happyartghana.com (+ www) allowed — backend was blocked in browsers on the live site; fixed and republished, verified with Origin checks
- [x] "More at Happy Art" cards: photos fill the card (cover)
- [x] Images: Cloudinary resized copies (much smaller), dead Firebase links show a placeholder instead of endless loading; 2 class photos replaced with real service photos
- [x] TikTok removed, replaced with Snapchat (Admin field + home/contact buttons; link left empty until admin pastes the real Snapchat URL)
- [x] Pay button now reads "Pay 30% Deposit with Paystack" ("+ Service Charge" removed from the button; charge and receipt breakdown unchanged)
- [x] Class + service images fill the full card width (cover)
- [x] Upgraded Expo SDK 54 -> 58 (React Native 0.88); fixed removed StyleSheet.absoluteFillObject and a typing error; static checks pass
- [x] Service + class images now show the whole photo: the frame takes each photo's own shape (no cropping, no empty bars)
- [x] Disclaimer redesigned: titled sections with icons, numbered alternatives, closing note (same wording); shared on home + booking
- [x] Netlify npm build fixed: TypeScript pinned to ~5.9.3 (surrealdb peer needs ^5), react overrides written as explicit 19.3.0 instead of Bun-only $react, stale SDK54 package-lock removed
- [x] Event images now show the whole photo (home Upcoming Events + Events page + admin preview): fixed heights removed, frame takes each photo's own shape
- [x] Pay button wording restored: 'Pay 30% Deposit + Service Charge with Paystack'
- [x] Visa/card payments: Paystack channels set to card (Visa/Mastercard), mobile money, bank transfer (card must also be enabled on the Paystack account)
- [x] "Studio" removed from brand text -> "Happy Art" (header, SEO, WhatsApp, receipt, admin, live settings)
- [x] Price list: "POT PAINTING" title removed; activities shown as highlighted rows with prices
- [x] Admin can edit, delete and add home page services
- [x] Pay button now reads "Pay 30% Deposit" (service charge still in amount charged and receipt)
- [x] Event bookings now pay the same 30% deposit via Paystack as class bookings: email + disclaimer on the event form, price taken from the event (server-checked), receipt + WhatsApp on return; events with no price set fall back to WhatsApp booking
- [x] Admin Events form now has a "Price per person (GHS)" field (it was missing, so every event was saved at GHS 0)
- [x] Verified live on production with temporary events: GHS 100 x 2 persons -> total 200, deposit 60, charge 61.20; unpriced event rejected; test records deleted
- [x] Services show two-across on phones too (were one-across below 480px)
- [x] Pay button wording changed to "Pay 30% to Reserve Your Slot"
- [x] Correction: Paystack checkout restored on class + event forms (customer pays the 30% deposit there as before); after payment the receipt is sent automatically to Happy Art on WhatsApp with no extra step, and the disclaimer tick-box yes/no step was removed from both forms (disclaimer text still shown)
- [x] Admin-managed closed days: Admin -> Closed Days to add/edit/delete closed dates with a customer message (Jan 1, 2027 seeded closed); those days are blocked in the booking calendar, shown in a notice on Home/Book a Class/Events, and refused by the backend at booking and at Paystack initialize so no 30% deposit can be taken

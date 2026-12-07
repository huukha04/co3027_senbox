Read all file .md in Project

## Frontend localization

- Keep page- and component-specific copy in a local `translations: PageTranslations` map beside the page or component that uses it. Do not collect feature copy in a global translation catalog or the language provider.
- Use `useTranslations(translations)` to translate visible text, accessible labels, placeholders, status/error messages, and interpolated values.
- Provide both `en` and `vi` entries for every key. Keep the source-language text as the key and preserve interpolation placeholders in both translations.
- Use `useLanguage()` only when a component needs the current language or needs to change it; do not use it as a translation catalog.
- Keep `LanguageProvider` responsible for language state, persistence, and updating the document language. Do not add page-specific copy there.

## shadcn/ui

- Reuse existing primitives from `frontend/src/components/ui` before creating a new UI component. Add missing shadcn components with the project's CLI/configuration (`cd frontend; npm exec shadcn add <component>`).
- Keep generated shadcn primitives in `components/ui`; put app-specific compositions in the relevant page, layout, or `components/common`.
- Follow `frontend/components.json`, existing component APIs, and project aliases. Avoid hand-rolling a replacement for an available shadcn component.
- Use semantic theme tokens (for example, `bg-background`, `text-foreground`, and `border-border`) instead of fixed light-only colors so components work in both light and dark modes.

## Grooming booking

- Keep grooming feature documentation in this section, not in README files. The generated OpenAPI snapshot remains the API reference.
- Services, branches, schedules, customer profiles, and bookings use backend APIs and database records; do not hardcode or startup-seed demo data in the application.
- Admin grooming navigation has separate pages for bookings, services, branches, and open schedules.
- Service APIs: `GET /grooming/services`; admin CRUD via `/admin/grooming/services`. Services have fixed VND prices, active/draft status, display order, an image URL with attribution/source, and an admin audit field. The customer booking page renders the image URL and source credit stored on each service.
- Branch APIs: customer list at `GET /grooming/branches`; admin list/create/update at `/admin/grooming/branches`.
- Schedule APIs: admin reads `/admin/grooming/schedule`, lists date states through `/admin/grooming/schedule/days`, opens/closes days through `/admin/grooming/schedule/day`, and updates existing service slots through `PATCH /admin/grooming/schedule/slot/{slot_id}`.
- The admin schedule page shows a five-day horizontal window starting today, with past dates excluded and each date marked open/closed; selecting a date reveals its slot setup.
- Opening a day creates and enables the fixed 08:00, 10:00, 12:00, 14:00, and 16:00 slots for every active service. Each starts at capacity 1; admins may change capacity or lock/unlock an individual service-time slot. Do not expose a UI/API to add arbitrary times.
- Customer booking APIs include availability dates/slots, booking creation/history, and guest lookup. Admins list bookings and update booking status through `/admin/grooming/bookings`.
- Customer contact details for signed-in bookings are managed through `/customer/profile`; guests provide their name and phone at booking time.
- A booking day with no schedule record is closed. New service time slots are disabled until an admin opens the day and enables each slot.
- Pending and confirmed bookings reserve slot capacity. Guests provide their name and phone; signed-in customers use contact details saved in Account Overview.
- Grooming appointments may be added to the shared cart as drafts; create the booking and reserve its slot only inside the atomic checkout transaction. A checkout can create separate `RETAIL`, `SUBSCRIPTION`, and `GROOMING` orders, link them to one `Payment`, and store each line in `OrderDetail`.
- Keep branch/day/slot administration and booking status changes in sync through the existing grooming booking API helpers.
- The local development database currently has three clearly named sample branches for UI/testing only. Do not copy those rows into production or add automatic seeding.
- The currently configured development database has five manually added active grooming services: Tắm và sấy chó (150,000 VND), Tắm và sấy mèo (180,000 VND), Cắt tỉa lông chó (350,000 VND), Cắt móng thú cưng (60,000 VND), and Vệ sinh tai và mắt (70,000 VND). These are ordinary database records, not startup seed data; check existing records before adding more and never copy them to production.


## Brand identity

- The brand guide lives in `.docs/brand_identity/` (`README.md` for rules, `brand-guidelines.html` for the visual presentation, `assets/` for logo, pattern, and icon SVGs).
- Use the brand tokens from `frontend/src/index.css` instead of hex values: `bg-primary text-primary-foreground` for buttons, `text-primary` for orange text and links, `border-brand`/`ring-brand` for accents, `bg-brand-ink` for dark brand surfaces, `bg-brand-blush` for tinted highlights, `text-brand-leaf` for success.
- Render the logo with `SenBoxLogo`/`SenBoxMark` from `frontend/src/components/common/senbox-logo.tsx`; do not type "SENBOX" as a logo.
- Headings use Be Vietnam Pro (`font-heading`, applied to h1–h3), body text uses Inter.

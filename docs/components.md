# Component registry

Every component under `src/components` is listed here with its purpose, its states and the test files that mention it. AGENTS.md section 8: no undocumented components. `src/components/components-doc.test.ts` fails when a component is missing from this file, or when this file lists one that no longer exists.

How to read it: **States** are the states the component renders, taken from its code. **Tests** are the test files in `src/components` whose text names the component; "none" means no test file names it (it may still run inside a screen that is tested). **Sample data** sections hold screens that run on invented data in the browser and are not wired to the API; they are older than this registry and their wording is not all in `src/components/copy`.

Copy lives in `src/components/copy` (interim home: the frontend lane cannot write `src/content`).

Add a component: add its row under its folder, then run `pnpm vitest run src/components/components-doc.test.ts`.


## App shell (`src/components/shell`)

| Component | Purpose | States | Tests |
|---|---|---|---|
| `AppErrorView` | A headline, a retry, a link home and an error ID for support. | error | none |
| `AppLoadingView` | Skeleton shaped like PageHeader and a Card, so nothing shifts when content arrives. | loading | none |
| `AppShell` | Page frame for signed-in screens: bottom tabs below lg, a 240px sidebar from lg, skip link and one main landmark. | creator, founder | `shell.render.test.tsx` |
| `BottomTabs` | Phone navigation for the role's tabs; the current tab is marked with aria-current. | creator, founder, current tab | none |
| `FirstRunPage` | A first-run empty state: a reason, a promise and one action. | empty | `shell.render.test.tsx` |
| `NavIcon` | The icon for one tab, chosen by name. | search, briefcase, receipt, user, tag, bar-chart, sliders | none |
| `PageHeader` | The h1 of a screen with an optional single action beside it. | with action, without | none |
| `Sidebar` | Desktop navigation for the same tabs as BottomTabs. | creator, founder, current tab | none |
| `Wordmark` | The product name as a link home. The name comes from BRAND.name. | n/a | none |

## Kit (`src/components/kit`)

| Component | Purpose | States | Tests |
|---|---|---|---|
| `CardTitle` | The heading of a Card, at the level the page needs (`as`). | h2, h3 | none |
| `Card` | Flat surface with a hairline border and no shadow. | n/a | `primitives.render.test.tsx` |
| `ChoiceCards` | Large radio cards for one choice among a few; native radios. | unselected, selected, disabled, invalid | none |
| `CopyButton` | Copies text and confirms inline for 1.5 s. If the browser refuses, nothing is claimed. | idle, copied, refused | none |
| `CurrencyInput` | A dollar field that only emits integer cents or null. | empty, valid, invalid, disabled | none |
| `EmptyState` | A reason, a promise and one action, with one quiet icon. | n/a | `primitives.render.test.tsx` |
| `FormField` | Label above, helper under the label, error replaces the helper; wires ids and aria-describedby for its control. | helper, error, counter, disabled, loading | `primitives.render.test.tsx` |
| `InlineNotice` | A short message in one of four tones with an icon. | info, warn, error, success | `primitives.render.test.tsx` |
| `Money` | Integer cents in, "$1,250.00" out, in tabular numerals with the decimals muted. | neutral and toned amounts, several sizes | none |
| `NumberStepper` | A whole-number field with plus and minus buttons. A blank field reads as 0, which fails validation. | valid, invalid, at minimum, at maximum, disabled | none |
| `OfflineBanner` | A slim persistent notice while the browser is offline. | offline | none |
| `StatusBadge` | A status chip (icon, label and colour; never colour alone). A custom label of more than three words falls back to the tone's own. | Verified, Provisional, Disputed | `primitives.render.test.tsx` |

## UI primitives (`src/components/ui`)

| Component | Purpose | States | Tests |
|---|---|---|---|
| `Button` | The one button (primary is ink), with a loading state that keeps its width and announces its busy label. | primary, secondary, ghost, destructive; sizes md and sm; disabled; loading | `primitives.render.test.tsx` |
| `Input` | A text input with the shared field style; invalid sets aria-invalid. | default, invalid, disabled | `primitives.render.test.tsx` |
| `Skeleton` | A neutral loading block; callers give it the shape of the content it stands for. | loading | none |
| `Textarea` | A multi-line input with the shared field style. | default, invalid, disabled | `primitives.render.test.tsx` |

## Status (`src/components/status`)

| Component | Purpose | States | Tests |
|---|---|---|---|
| `StatusIcon` | The icon for a status tone. | check-circle, clock, alert-triangle | none |

## Icons (`src/components/icons`)

| Component | Purpose | States | Tests |
|---|---|---|---|
| `AlertCircleIcon` | The alert circle glyph on the shared Icon base. | decorative, labelled | none |
| `AlertTriangleIcon` | The alert triangle glyph on the shared Icon base. | decorative, labelled | none |
| `CheckCircleIcon` | The check circle glyph on the shared Icon base. | decorative, labelled | none |
| `ClockIcon` | The clock glyph on the shared Icon base. | decorative, labelled | none |
| `Icon` | The base SVG every glyph uses: size, stroke, decorative by default. | decorative, labelled | none |
| `InboxIcon` | The inbox glyph on the shared Icon base. | decorative, labelled | none |
| `InfoIcon` | The info glyph on the shared Icon base. | decorative, labelled | none |
| `LockIcon` | The lock glyph on the shared Icon base. | decorative, labelled | none |
| `MinusIcon` | The minus glyph on the shared Icon base. | decorative, labelled | none |
| `PlusIcon` | The plus glyph on the shared Icon base. | decorative, labelled | none |
| `SpinnerIcon` | The spinner glyph on the shared Icon base. | decorative, labelled | none |

## Board and offer pages (`src/components/offers`)

| Component | Purpose | States | Tests |
|---|---|---|---|
| `BoardHero` | The top of the public board: outcome first; the pay-range line comes only from live offers and is absent below three. | with range, without | none |
| `FilterBar` | Board filters held in the URL, so a filtered board can be shared and Back works. | closed, open, filtered | none |
| `FilterChip` | A filter toggle that works without JavaScript (a GET form carrying the next filter state). | on, off | none |
| `OfferCard` | One offer on the board: pay, then what, then who, then slots. One link covers the card. | live, full, ended | `offer-builder.render.test.tsx` |
| `OfferDetail` | The offer page body. The builder preview and the public page render this same component. | live, full, ended | `offer-builder.render.test.tsx` |
| `OffersLoading` | Skeleton cards with the geometry of OfferCard. | loading | `discover.render.test.tsx` |
| `OfferBoard` | The public board: reads live offers from `/api/v1/offers` in the browser, with the hero, filters and cards. | loading, ready, filtered empty, first empty, error | `discover.render.test.tsx` |

## Dashboards (`src/components/dashboard`)

| Component | Purpose | States | Tests |
|---|---|---|---|
| `DealList` | Applications and deals as one list with who has the next move always visible. | empty, populated | `dashboard.render.test.tsx` |
| `NextThingCard` | The one dominant region of a dashboard with the screen's ink button; with nothing to do it says so calmly. | has next thing, nothing to do | `dashboard.render.test.tsx` |
| `TaskList` | The quiet list under the next-thing card: at most five, then a link to all. | empty, up to five, more | `dashboard.render.test.tsx` |

## Deliverables and evidence (`src/components/deliverables`)

| Component | Purpose | States | Tests |
|---|---|---|---|
| `DeliverableDetails` | What the creator owes for one deliverable: what to show, what to avoid, the disclosure rule and the tracking link. | n/a | none |
| `DeliverableList` | Every deliverable in a deal with what it needs, when, and where it stands. | one state per deliverable | none |
| `DeliverableStatus` | The screen for a deliverable that waits on the founder or is finished. | waiting on the founder, finished | none |
| `DraftForm` | Paste a private draft link; the founder is told and can approve or ask for changes. | idle, submitting, error, offline | `deliverables.forms.test.tsx` |
| `EvidenceForm` | Views the platform cannot give us, entered by the creator with up to five screenshots; stored as creator-reported. | idle, invalid, submitting, error | `deliverables.forms.test.tsx` |
| `EvidenceLabel` | Says where each fact came from. "Live on YouTube" only ever belongs to a YouTube post with a live-check verdict; everything else reads "Reported by creator". | live, not live, unchecked, pending, reported | none |
| `EvidencePanel` | One screen per evidence state: still measuring, read from the API, the API failing, and the ways the creator is asked for their own numbers. | measuring, from API, API failing, ask for numbers | `deliverables.render.test.tsx` |
| `DoneView` | Replaces a deliverable form once it has gone: a heading that takes focus, a line, and the way back. | done | none |
| `LockedView` | The deliverable moved on while the creator was working: nothing was sent. | locked | none |
| `FounderEvidenceReview` | The founder's read-only review of one deliverable's posts and evidence. | see the file | `founder-evidence-review.test.tsx` |
| `FounderPostList` | Every logged post with its platform, link and where the "is it live" answer came from. | no posts, live, not live, unchecked, pending, reported | `founder-post-list.test.tsx` |
| `PostForm` | Paste the live post link, choose the platform and, when the offer asks, confirm the disclosure. | idle, invalid, submitting, error, offline | `deliverables.forms.test.tsx` |
| `TrackingLink` | The creator's tracking link, shown as its path and copied as the full address. | idle, copied | none |

## Apply flow (`src/components/flows/apply`)

| Component | Purpose | States | Tests |
|---|---|---|---|
| `ApplyClosed` | An offer that cannot take an application (full, ended or closed while the creator wrote); nothing typed is lost. | full, ended, closed meanwhile | `apply.render.test.tsx` |
| `ApplyExisting` | A second application is never created: shows the one already sent. | existing | none |
| `ApplyFlow` | The application, start to finish, against sample data until the endpoint is wired. | form, sent, existing, closed, loading | `apply-flow.render.test.tsx` |
| `Tick` | A labelled checkbox with an error line; used by the apply form and the invite screen. | unchecked, checked, error, disabled | `apply-flow.render.test.tsx`, `apply.render.test.tsx`, `deliverables.forms.test.tsx` |
| `ApplyForm` | The application form: name (first application only), work links, why, terms, 18+ line. | idle, invalid, submitting, error, offline | `apply.render.test.tsx` |
| `ApplyLoading` | Skeleton with the form's geometry. | loading | `apply.render.test.tsx` |
| `ApplySent` | What happens next and when, after an application is sent. | sent | `apply.render.test.tsx` |
| `TermsCard` | Read-only restatement of the offer's terms above the application form. | n/a | none |
| `WorkLinksField` | One or more links to the creator's work, up to the endpoint's limit. | valid, invalid rows | none |

## Sign-in flow (`src/components/flows/auth`)

| Component | Purpose | States | Tests |
|---|---|---|---|
| `CheckEmailView` | "Check your email" after the link is sent. | sent | `auth.render.test.tsx` |
| `SignInFlow` | The sign-in screen: the form and the confirmation swap in place. | form, sent, unavailable | none |
| `SignInForm` | One email field and one ink button. | idle, submitting | `auth.render.test.tsx` |
| `SignInLoading` | Skeleton with the sign-in form's geometry. | loading | `auth.render.test.tsx` |
| `SignInUnavailable` | Shown when sign-in is not configured; a visitor never sees which part. | unavailable | `flag-dead-ends.test.tsx` |

## Offer builder (`src/components/flows/offer-builder`)

| Component | Purpose | States | Tests |
|---|---|---|---|
| `DeliverableRows` | Rows of format, quantity and due date, with a soft cap of five. | valid, invalid, at cap | none |
| `OfferBuilderFlow` | The offer builder against mock data: guided sections, preview, publish. | editing, preview, published | `offer-builder.render.test.tsx` |
| `OfferBuilderLoading` | Skeleton shaped like the section stack. | loading | none |
| `PreviewPane` | A live creator's-eye preview with the same OfferDetail and OfferCard the public pages use. | n/a | none |
| `PreviewStep` | The last step before publishing, with the authority tick the PRD requires. | unchecked, checked, error | `offer-builder.render.test.tsx` |
| `ProgressRail` | One segment per required field; a segment fills when its field is valid. | n/a | none |
| `PublishedStep` | The screen after publishing. | published | `offer-builder.render.test.tsx` |
| `SectionCard` | One section of the guided stack with a heading and aria-expanded. | collapsed, expanded, done | none |

## Offer builder sections (`src/components/flows/offer-builder/sections`)

| Component | Purpose | States | Tests |
|---|---|---|---|
| `AudienceSection` | Builder section: who the audience is. | valid, invalid | none |
| `AvoidSection` | Builder section: what to avoid. | valid, invalid | none |
| `ContentSection` | Builder section: what to show. | valid, invalid | none |
| `DisclosureSection` | Builder section: the disclosure line, locked on. | locked | none |
| `GoalSection` | Builder section: the goal. | valid, invalid | none |
| `PaySection` | Builder section: flat fee only; the bonus ladder waits on the settlement engine. | valid, invalid | none |
| `ProductSection` | Builder section: the product. | valid, invalid | none |
| `RightsSection` | Builder section: usage rights. | valid, invalid | none |

## Pricing (`src/components/pricing`)

| Component | Purpose | States | Tests |
|---|---|---|---|
| `MoneyText` | Fills a copy template so every amount is a Money and every other placeholder is plain text. | n/a | none |
| `PassCard` | One pass: name (h2), price with unit, detail, per-deal examples. Selectable (native radio over the whole card) or read-only. | read-only, unselected, selected, disabled, invalid | none |
| `PricingPreview` | Review aid for /preview/pricing: a checkout stub that always answers "not open". | n/a | none |
| `PricingView` | /pricing: two equal passes, neither chosen for you, no timers. The buy button exists only in the two open states. | pilot (closed), ready, annual sold out, owned, loading, availability unknown, error, denied, offline | `pricing.render.test.tsx` |

## Invites (`src/components/invites`)

| Component | Purpose | States | Tests |
|---|---|---|---|
| `AcceptView` | The creator's invite screen, phone first. Full terms above one ink Accept button. | loading, valid (signed in, signed out, wrong account), sign-in link sent, accepted, already accepted, declined, closed, expired (founder), revoked (founder), unavailable, changed, error, offline | `accept.render.test.tsx` |
| `FounderInviteView` | The founder's send-invite screen: form, terms summary, invite list with status, copy link, send again, cancel. | loading, empty offer, denied, not live, could not load, ready, no capacity, needs promo code, sending, created, sent, delivery pending, delivery not sent, delivery failed, duplicate, error, offline | `founder-invite.render.test.tsx`, `invite-status.test.ts` |
| `FounderInviteScreen` | Binds the founder invite screen to the real invite routes (create, send again, cancel); the private link lives only in the reply that made it. | as `FounderInviteView` | `founder-invite-api.test.ts`, `founder-invite-contract.test.ts`, `load-founder-invite.test.ts`, `page.test.tsx` |
| `OfferTermsSummary` | The founder's summary of their own offer: base fee, maximum total, deliverables, rights, bonus conditions. States the creator sees the payment schedule. | no bonus, bonus, rights none/some | `founder-invite.render.test.tsx` |
| `TermsBlock` | All frozen terms in the open: fees, deliverables, dates, rights, payment, every bonus condition. | UGC production (no ladders), no bonus, views, conversions, customers, revenue | `invite-terms.test.ts`, `accept.render.test.tsx` |
| `AcceptPreview` | Review aid for /preview/invite: sample actions that change nothing. | n/a | none |
| `FounderInvitePreview` | Review aid for /preview/founder-invite: sample actions that change nothing. | n/a | none |
| `InviteScreen` | The browser half of /invite/[token]: the server's answer plus the accept and decline actions that call /api/v1/invites. | as AcceptView | none |

## Tracking-link page (`src/components/wrapper`)

| Component | Purpose | States | Tests |
|---|---|---|---|
| `DemoPlayer` | A poster and a play button; nothing from another host loads until the visitor presses play. | poster, playing | `wrapper-interaction.render.test.tsx` |
| `ReportSheet` | "Report this page": reason chips and an optional note in a plain HTML form. | closed, open | none |
| `WrapperView` | The tracking-link page in every state; server-rendered, with only the demo player and copy button as client code. | published, ended, paused, revoked, unknown | `flag-dead-ends.test.tsx`, `wrapper-interaction.render.test.tsx`, `wrapper.render.test.tsx` |

## Alert preferences (sample data) (`src/components/alert-preferences`)

| Component | Purpose | States | Tests |
|---|---|---|---|
| `FounderAlertPreferences` | Founder alert settings (results emails). Sample data: nothing is saved. | off, on, saved | `alert-preferences.test.tsx` |
| `CreatorAlertPreferences` | Creator alert consent and request. Sample data: nothing is saved. | not consented, consent error, requested | `alert-preferences.test.tsx` |

## Creator kit (sample data) (`src/components/creator-kit`)

| Component | Purpose | States | Tests |
|---|---|---|---|
| `CreatorKitView` | The creator kit for an offer. Sample data. | n/a | none |

## Creator profile (sample data) (`src/components/creator-profile`)

| Component | Purpose | States | Tests |
|---|---|---|---|
| `CreatorProfileScreen` | The creator's own profile editor. Sample data. | editing, handle error, formats error, saved | none |
| `PublicCreatorProfile` | The public proof page (level, receipts, average). Sample receipts, not real. | fewer than three receipts, three or more | none |

## Disputes (sample data) (`src/components/disputes`)

| Component | Purpose | States | Tests |
|---|---|---|---|

## Payment handshake (sample data) (`src/components/payment-handshake`)

| Component | Purpose | States | Tests |
|---|---|---|---|

## Rebook (sample data) (`src/components/rebook`)

| Component | Purpose | States | Tests |
|---|---|---|---|
| `FounderRebookFlow` | The founder's rebook form. Sample data. | form, invalid, sent | `rebook-flow.test.tsx` |
| `CreatorRebookInvitation` | The creator's answer to a rebook invitation. Sample data. | invited, accepted, declined | `rebook-flow.test.tsx` |

## Receipts (`src/components/receipts`)

Built against a proposed contract (`contract.ts`) that Backend has not confirmed. Until the routes exist the real pages show the error state.

| Component | Purpose | States | Tests |
|---|---|---|---|
| `ReceiptView` | One screen for the private founder and creator receipts and the public `/r/[id]` page. Receipt card, share tools, sharing toggles, feedback. | loading, issued (creator, creator public, founder, founder showing spend), no receipt (unacknowledged, disputed, not settled), public (with amount, without, creator unnamed), withdrawn, not found, signed out, not yours, error, offline | `receipt.render.test.tsx`, `receipt-model.test.ts`, `receipt-api.test.ts` |
| `ReceiptCard` | The receipt itself: parties, dates, itemised results with their sources, payment record, confirmation, hash line, limitation. No controls. | with and without amount, with and without results, creator named or not, paid on time, late or unknown | `receipt.render.test.tsx` |
| `ReceiptScreenClient` | Connects `ReceiptView` to the real sharing and feedback routes. | n/a | `receipt-api.test.ts` |
| `ReceiptPreview` | Review-aid wrapper with sample actions that change nothing. | n/a | `receipt-states.test.ts` |

## Results (`src/components/results`)

Built against a PROPOSED contract (`results-contract.ts`, zod) that Backend 2 has not confirmed. The pages call the proposed routes and show the error state until they exist.

| Component | Purpose | States | Tests |
|---|---|---|---|
| `ResultsView` | Campaign results (FES-001 17.6): cost per signup first, six levels each with a source line, lower-bound note, leak finder, compare table, Mark winner, notes, rebook link. Only a verified YouTube API count is called a platform number. | ready, winner marked, no signups, measuring (empty), loading, error, denied, expired, offline, saving, save failed | `results.render.test.tsx`, `results-model.test.ts` |
| `ResultsLive` | Reads results through an injected client (default: the proposed routes) and renders `ResultsView`. | loading, error with retry, denied, expired, ready | `results.render.test.tsx`, `results-api.test.ts` |
| `ResultsPreview` | Review-aid wrapper with sample actions that change nothing. | n/a | n/a |

## Statements (sample data) (`src/components/statements`)

| Component | Purpose | States | Tests |
|---|---|---|---|

## PWA (`src/components/pwa`)

| Component | Purpose | States | Tests |
|---|---|---|---|
| `RegisterServiceWorker` | Registers the service worker and offers an update when a new one is waiting. | none, update waiting | none |

## dashboard/founder (`src/components/dashboard/founder`)

| Component | Purpose | States | Tests |
|---|---|---|---|
| `FounderOfferList` | The founder's own offers: mine, drafts, published. | empty, populated | none |

## Measurement (`src/components/measurement`)

| Component | Purpose | States | Tests |
|---|---|---|---|
| `IngestView` | Measurement setup (FES-001 17.10, PRD S-13): public-key snippet with copy, allowed domains, Check installation / Check again, events counted and events turned away with reasons. | not connected, waiting for first event, verified, verified with dropped events, snippet unavailable, loading, error, denied, expired, offline, checking, check not seen, check seen, check failed | `ingest.render.test.tsx` |
| `IngestLive` | Reads the measurement status through an injected client and renders `IngestView`. | loading, error with retry, denied, ready | `ingest.render.test.tsx`, `results-api.test.ts` |
| `IngestPreview` | Review-aid wrapper whose check answers "not seen" once, then "seen". | n/a | n/a |

## Payment handshake (`src/components/money`)

Replaces the sample-data StatementView, PaymentHandshake and DisputeResolution. The live client follows the B1 contract documented in PR #187 (`docs/api/`). Receipt links require an issued receipt returned by the API; that read endpoint is pending #178 and is not available on main.

| Component | Purpose | States | Tests |
| --- | --- | --- | --- |
| `HandshakeLive` | Mounted by the six real deal routes. Loads the documented statement response and sends supported payment actions; receipt links wait for an issued receipt response. | n/a | `handshake-client.test.ts` |
| `HandshakeScreen` | Owns loading, action outcomes, receipt availability check and the help line. It draws only fields returned by the API. | loading, not issued, issued, paid marked, disputed, completed, no receipt, rate limited, error, permission, expired, offline | `handshake-screen.render.test.tsx` |
| `StatementPanel` | Itemised lines, total and version history; an empty `versions` list is a not-issued state. No local acknowledgement action. | no statement yet, issued, revised, acknowledged, complete | `handshake-screen.render.test.tsx` |
| `MarkPaidForm` | Founder enters amount, method and reference; review repeats "Marked paid: $X. Statement total: $Y." and requires the amount typed back. Preserves input and field errors from the API. | form, review, mismatch, sending, failed, rate limited, offline | `handshake-model.test.ts`, `handshake-screen.render.test.tsx` |
| `DisputeForm` | Creator selects `not_received`, `wrong_amount` or `other` and may add a note up to 300 characters. Preserves values on API errors. | idle, invalid, sending, failed, rate limited | `handshake-screen.render.test.tsx` |
| `DisputePanel` | Shows dispute details. Resolution controls remain preview-only because no resolution route exists on main. | open, resolved | `handshake-screen.render.test.tsx` |
| `HelpLine` | "Need help? Email" link from one constant (`support.ts`). | n/a | `handshake-screen.render.test.tsx` |
| `MoneyPreview` | Review-aid wrapper with a sample client that changes nothing. | n/a | n/a |

Silence never produces a receipt: unacknowledged completion is shown as such.

## Routes and review aids

Public: `/pricing` (purchases closed unless the checkout gate is open), `/invite/[token]` (private; never indexed, no referrer, never cached). Founder: `/founder/deals/[dealId]/deliverables/[n]`. Non-production review aids, which 404 in production and are labelled as samples: `/preview/pricing/[state]`, `/preview/invite/[state]`, `/preview/founder-invite/[state]`.

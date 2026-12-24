EDUSCOPE KERALA — VERSION 2.0
24 December 2026, IST

OPEN: double-click index.html in Chrome or Edge. The site is standalone and self-contained, with embedded Malayalam font and approved logo; external textbook/paper/video links require internet access. For deployment, upload index.html to a static host you control. This package does not modify or publish the original Gemini Notebook artifact.

DATA: 153 exact calendar rows from the approved 153-record schedule; 78 chapter/unit study guides, 75 separate paper PDF links with year/set/cohort/marks/answer-key evidence. ES27-001 Scheduled at 17:00 IST per 24 Dec snapshot; ES27-002 Planned until confirmed. Promo is separate and verified public. Schedule values are a dated snapshot, not a live publishing feed.

LEARNING: 49 original evidence-grounded Malayalam-first MCQ variants plus 49 flashcards, 43 guides with worked practice, 35 with missing worked-answer evidence clearly flagged. Four existing interactive labs retained (AP, lenses, Charles law, blood-test concepts), with valid-input checks and learning-only wording. Students should verify material against the actual official textbook and paper; examples are not copied official answer keys.

TESTED: actual cloud browser navigation across all 9 sections, counts 153/78/75/78, calendar track and status filters, exact ICT lookup, legacy/optional/year paper filter, individual PDF link, global search, AP term 399, Malayalam question correct answer, flashcard flip, 90-minute planner and CSV export (78 data records; 90 total planned minutes), local progress surviving reload and resetting to zero, mobile layout in 390px frame / 375px content width, no page-level horizontal overflow; calendar scroll is contained.

LIMITATIONS: Not a complete video library and no live server/account integration. Browser-local progress only; browser storage can be cleared. Exam subject schedule should be checked against the official notice and school. If sharing publicly, use the standalone website rather than sharing the production Gemini notebook. This is an educational study aid, not official exam predictions or medical advice.

## V2.1 full-screen website and public video library
The responsive site uses full viewport width, with normal safe internal padding. Serve `index.html` and `videos.json` from the same static host; use `python3 -m http.server 8000` for local preview. Open an episode, or browse the public channel playlists; click Play to load the privacy-enhanced YouTube embed. No autoplay and no account credentials or private scheduled video IDs stored.

The workflow queries YouTube's public Atom feed after the usual release slots (09:20, 17:20, 20:20 IST), plus manual dispatch. It preserves previous confirmed matches, rejects ambiguous duplicate IDs, and never marks uploads before their planned slot. Include the exact `ES27-xxx` or `ES27-Pxxx` in each YouTube title or a separate description line such as `Episode ID: ES27-002`. Unique exact lesson-title segments only are accepted as a secondary match. Paper walkthroughs require an episode ID. Existing public promo is separate; official subject playlists update natively as new videos are added.

The feed is limited to recent entries; historical matches are last observed public, not a guarantee of continued availability. A network or malformed feed error preserves the previous manifest. The YouTube fallback links are always available. No paid API key required, but private GitHub Actions uses the account's included runner minutes; there are no paid runners. This repository is private. External website publication is a separate step. Before public hosting, assess YouTube's child-directed site requirements and review public data/credits. The portal does not require sharing the private Notebook.

Tests: `python3 -m unittest -v test_sync_videos`. Public feed specification: https://developers.google.com/youtube/data/guides/push_notifications ; embedding: https://support.google.com/youtube/answer/171780 .

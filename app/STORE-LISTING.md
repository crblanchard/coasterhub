# App Store listing (draft, 2026-10-30; push notifications added 2026-11-29)

Everything App Store Connect asks for, ready to paste. Character limits in
brackets; each field below is inside its limit.

## App information

- **Name** [30]: `Coaster Hub`
  (If Apple says the name is taken: `Coaster Hub: Ride Tracker`.)
- **Subtitle** [30]: `Track, rank & log coasters`
- **Bundle ID**: `org.coasterhub.app`
- **SKU**: `coasterhub-ios`
- **Primary category**: Entertainment
- **Secondary category**: Travel
- **Age rating**: answer the questionnaire honestly. The one "yes" is
  **user-generated content** (profiles, names, bios, pictures). Our terms
  say 13+, so pick 13+ if Apple offers the choice.
- **Content rights**: does not contain third-party content needing rights.

## URLs

- **Privacy Policy URL**: https://coasterhub.org/privacy
- **Support URL**: https://coasterhub.org/terms
- **Marketing URL**: https://coasterhub.org

## Promotional text [170]

Track every coaster you've ridden in one place. Log a park day in seconds, rank your favorites one question at a time, and see how your count stacks up with friends.

## Description [4000]

Coaster Hub is the home to track your roller coaster count, rank your favorite rides, and compare stats with your friends.

LOG A PARK DAY IN SECONDS
Open the app at the park and it already knows where you are. Tap + once per ride, rerides included, and your day is saved, even with no signal. It sends itself when you're back online.

RANK YOUR FAVORITE COASTERS
No dragging 500 rides into order. Rank more asks one question at a time: which was better? Each answer narrows down where the coaster goes, until it lands in exactly one spot. Near-identical rides like Boomerangs and SLCs share one spot, so you rank the design once.

SEE WHAT EVERYONE THINKS
Every rider's list combines into the Global rankings, weighted to reflect the world's top coasters.

FOLLOW YOUR FRIENDS
See who rode what, where you agree, and where your lists split. Compare counts side by side. Notifications tell you when someone follows you.

EVERY COASTER, EVERY PARK
Height, speed, length, inversions, opening dates, manufacturer and model for each ride, with photos, maps of where you've been and which coasters are nearest. Every model has its own page, so you can see every B&M Hyper or Vekoma Boomerang in the world and which ones you've done.

PLAN YOUR NEXT TRIP
Add parks to a trip and see how many new credits each one adds for everyone going, with the drive between stops and parks worth a detour nearby.

YOUR COUNT, YOUR WAY
- Credits, rides, parks, states and countries, counted automatically
- Every park day saved, including all-time ride counts
- Import an existing list or spreadsheet
- A map of everywhere you've ridden
- Light and dark mode that follows your phone

Free, no ads, no tracking.

## Keywords [100]

`rollercoaster,roller,theme park,amusement park,count,credits,ride tracker,thrill,parks,trip planner`

(The name and subtitle are already searchable, so "coaster", "hub", "track", "rank" and "log" are left out here.)

## App Review information

- **Sign-in required**: yes. Make a reviewer account before submitting:
  sign up at coasterhub.org with an email you control, log a park day and
  rank a few rides so the screens aren't empty, and put the email and
  password here. Never put the password in a chat or in this repo.
- **Notes for the reviewer** (paste):

  Coaster Hub lets roller coaster fans log the rides they've been on, rank them, and follow friends. To try it: sign in with the account above, tap Log to record a ride, and open Rankings to rank. Account deletion: Me → Account → Change password → Delete account (bottom of the form). To report or block a rider: open any other rider's profile and tap ⋯ at the top right. Profile names and bios are filtered for objectionable words, and reports are emailed to the developer, who acts on them within 24 hours. Location is used only on the device, to pick the park you're at.

## App Privacy ("nutrition label")

**Data used to track you:** none.

**Data linked to you** (all for *App Functionality*, none for tracking,
advertising or analytics):
- Contact Info → Email Address
- User Content → Photos or Videos (profile picture)
- User Content → Other User Content (rides, rankings, bio)
- Identifiers → User ID (your username)
- Identifiers → Device ID (the push notification token, through Firebase
  Cloud Messaging, only if notifications are turned on)

**Not collected:** Location (the app uses it on the phone only and never
sends it), Usage Data, Diagnostics, Purchases, Browsing History, Health,
Financial info, Contacts, Sensitive info.

## Before submitting (checklist, 2026-11-29)

1. Build: TestFlight build **15** (2026-11-26) has every app/ change, push
   notifications included. Select it for version 1.0; no new build needed.
2. Reviewer account: made, with a park day logged and a few rides ranked;
   email and password typed into App Review information only.
3. App Privacy answers as above (Device ID is new since the first draft).
4. Screenshots (below).
5. Pricing: Free; Availability: all countries.
6. Submit for review. Most reviews take a day or two.

## Screenshots

Required: the 6.9" iPhone size, 1320 × 2868 (or 1290 × 2796), 3 to 10 of
them. The best ones are taken in the real app on TestFlight, signed in with
a real count: Home, your profile, your rankings, Log a day, a coaster page,
the map. If your iPhone is a 6.9" model (Pro Max / Plus), its own screenshots
are already the right size.

## 1.0.2 release notes (2026-12-23)

- **App Store, What's New**: `Share photos to Coaster Hub right from your Photos app, plus a new light app icon.`
- **Google Play, release notes** (first public release):
  `<en-US>Coaster Hub is on Google Play! Track every coaster you've ridden, rank your favorites and follow your friends.</en-US>`

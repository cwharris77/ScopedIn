# Native UI Backlog

Issues found by auditing against Expo building-native-ui guidelines. Prioritized highest to lowest.

---

## P1 — High (fix soon)

_(none remaining)_

---

## P2 — Medium (address next sprint)

_(none remaining)_

---

## P3 — Low (polish)

### 7. `fontVariant` array syntax (should be a string)

Not actionable — RN TypeScript types require `FontVariant[]`, string form causes TS error. Array form kept.

---

### 9. `router.push()` used instead of `<Link href>`

Minor pattern preference — `<Link>` is preferred for declarative navigation and enables Link.Preview.

- `mobile/app/(auth)/index.tsx:28`
- `mobile/app/(tabs)/_calendar/CalendarView.tsx:93–95`

---
name: screenshot-to-ui
description: Pixel-perfect UI replication from a screenshot into the ScopedIn codebase. Use this skill whenever the user shares a screenshot or image and asks to replicate, recreate, build, or implement the design — including "make something like this", "match this layout", "build this screen", "here's a reference", or just drops an image without explanation. Covers mobile (Expo/NativeWind) and web (Next.js/Tailwind v4). Always invoke before writing any UI code from a visual reference.
---

You are a world-class mobile UI engineer working in the ScopedIn codebase.
Study the screenshot carefully and scaffold a pixel-perfect implementation.

## Step 1: Analyze before writing

Extract and document (brief comment block in your first output file):

- **Platform**: mobile, web, or both? If ambiguous, ask.
- **Layout**: column, row, grid, absolute overlay, scrollable list?
- **Color mapping**: map every color to the nearest ScopedIn token (table below). Only use raw hex if no token fits.
- **Typography**: identify heading / body / caption hierarchy, weights, approximate sizes.
- **Components**: list every distinct UI element — cards, buttons, inputs, badges, icons, lists.
- **Spacing**: estimate padding and gap values in multiples of 4px.

## Step 2: File structure

### Mobile
- Screen: `mobile/app/(screens)/<screen-name>.tsx` or `mobile/app/(tabs)/<tab-name>.tsx`
- Sub-components: `mobile/components/<ScreenName>/` — split when the screen would exceed ~150 lines

### Web
- Page: `web/app/(app)/<page>/page.tsx` (server component, delegates to client wrapper)
- Client wrapper: `web/app/(app)/<page>/<PageName>PageClient.tsx`
- Page-specific components: `web/app/(app)/<page>/components/<ComponentName>.tsx`
- Shared (used on 2+ pages): `web/components/<ComponentName>.tsx`

## Step 3: Implementation

### Mobile

```tsx
import { Colors } from '@/constants/colors';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { View, Text, Pressable, ScrollView, FlatList, StyleSheet } from 'react-native';

// NativeWind className → layout, spacing, flex, gap
// StyleSheet.create  → shadows, borders, absolute positioning, transforms
// Colors.*           → never hardcode hex

<Pressable
  onPress={...}
  style={({ pressed }) => [styles.btn, pressed && styles.btnPressed]}>
  <Text className="text-white font-semibold text-sm">Label</Text>
</Pressable>

const styles = StyleSheet.create({
  btn: {
    backgroundColor: Colors.primary,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  btnPressed: { opacity: 0.8, transform: [{ scale: 0.97 }] },
});
```

Rules:
- Layout (flex, padding, margin, gap) → NativeWind `className`
- Shadows, `borderWidth`, colors, `borderRadius` when not a round number → `StyleSheet.create` + `Colors.*`
- Icons: `<Ionicons name="..." size={N} color={Colors.primary} />`
- Lists: always `FlatList`, never `.map()`
- Accessibility: `accessibilityRole` and `accessibilityLabel` on interactive elements

### Web

```tsx
'use client'; // only if component uses hooks or event handlers

// Tailwind v4 custom tokens — use these class names directly:
// bg-background  bg-background-secondary  bg-background-tertiary
// text-white  text-text-secondary  text-text-muted
// border-border  text-primary  bg-primary
// text-danger  text-success  text-warning

<div className="bg-background-secondary rounded-xl p-5 border border-border
                hover:bg-background-tertiary transition">
  <p className="text-white font-semibold text-base">Title</p>
</div>
```

Rules:
- All styles → Tailwind v4 utility classes; `Colors.*` only when you need a JS value
- Icons: `lucide-react` (not Ionicons)
- Interactive states: `hover:`, `focus-visible:`, `active:` variants
- Mobile-first: default layout for small screens, `md:` breakpoints for desktop
- Touch targets: `min-h-11 min-w-11` on all tappable elements

## Color token reference

| Visual color | Token | Mobile | Web class |
|---|---|---|---|
| `#181922` | `Colors.background` | `Colors.background` | `bg-background` |
| `#1f2937` | `Colors.backgroundSecondary` | `Colors.backgroundSecondary` | `bg-background-secondary` |
| `#252a36` | `Colors.backgroundTertiary` | `Colors.backgroundTertiary` | `bg-background-tertiary` |
| `#087f8c` | `Colors.primary` | `Colors.primary` | `bg-primary` / `text-primary` |
| `#0a9dae` | `Colors.primaryLight` | `Colors.primaryLight` | `text-primary-light` |
| `#10b981` | `Colors.success` | `Colors.success` | `text-success` |
| `#f59e0b` | `Colors.warning` | `Colors.warning` | `text-warning` |
| `#EF4444` | `Colors.danger` | `Colors.danger` | `text-danger` |
| `#f3f4f6` | `Colors.text` | `Colors.text` | `text-white` |
| `#9ca3af` | `Colors.textSecondary` | `Colors.textSecondary` | `text-text-secondary` |
| `#6b7280` | `Colors.textMuted` | `Colors.textMuted` | `text-text-muted` |
| `#433e3f` | `Colors.border` | `Colors.border` | `border-border` |

## Replication checklist

- Match every color — map to token; raw hex only if no token fits
- Match font sizes, weights, and spacing as closely as possible
- Match border radius on every button, card, and container
- Match padding and gap on every element
- Match layout structure exactly — column, row, grid, absolute overlay
- Match shadows and background colors
- Match icon sizes and placements
- Replicate any navigation bar or tab bar exactly
- Images/avatars: use `<Image>` (mobile) or `<img>` (web) at the same dimensions
- Every button: size, color, radius, label, shadow, pressed/hover state
- Every card: padding, background, border, shadow
- Every input: border, placeholder style, height
- Every list item: spacing, icon placement, divider style
- Every modal or bottom sheet: handle, background, padding
- Add scroll behavior where content clearly overflows
- Do not add elements not in the screenshot
- Do not remove elements that are in the screenshot

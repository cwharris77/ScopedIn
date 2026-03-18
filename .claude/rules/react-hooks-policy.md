# React Hooks Policy: No useEffect

**Agents:** When implementing or reviewing React code, follow this policy. It is enforced by ESLint (`no-restricted-syntax` on `useEffect`).

**Origin:** [Alvin Sng's pattern](https://gist.github.com/alvinsng/5dd68c6ece355dbdbd65340ec2927b1d) · [React: You Might Not Need an Effect](https://react.dev/learn/you-might-not-need-an-effect)

## Rule

**Never call `useEffect` directly.** Use derived state, event handlers, data-fetching libraries, or `useMountEffect` instead.

## Quick Reference

| Instead of useEffect for... | Use |
|----------------------------|-----|
| Deriving state from other state/props | Inline computation (Rule 1) |
| Fetching data | `useQuery` / data-fetching library (Rule 2) |
| Responding to user actions | Event handlers (Rule 3) |
| One-time external sync on mount | `useMountEffect` (Rule 4) |
| Resetting state when a prop changes | `key` prop on parent (Rule 5) |

## The Escape Hatch: useMountEffect

For the rare case where you need to sync with an external system on mount (browser API, native module, third-party SDK):

```ts
import { useMountEffect } from '@shared/hooks/useMountEffect';

function LoggerIntegration() {
  useMountEffect(() => {
    posthog.init(key, { ... });
    return () => posthog.shutdown();
  });
}
```

`useMountEffect` wraps `useEffect` with an empty dependency array and encapsulates the eslint-disable. Use it when the behavior is naturally "setup on mount, cleanup on unmount."

### When to use useMountEffect

- DOM integration (focus, scroll)
- Third-party widget lifecycles
- Browser API subscriptions (`addEventListener`, `IntersectionObserver`)
- Native platform APIs (expo-notifications, NetInfo)
- Analytics SDK init (PostHog, Sentry)

### When NOT to use useMountEffect

- Data fetching → use React Query
- Derived state → compute during render
- Event-driven logic → put in event handler
- Reset on prop change → use `key={id}` on parent

## Replacement Patterns

### Rule 1: Derive state, do not sync it

```ts
// BAD: Two render cycles
const [filtered, setFiltered] = useState([]);
useEffect(() => setFiltered(items.filter(p => p.inStock)), [items]);

// GOOD: Compute inline
const filtered = items.filter(p => p.inStock);
```

**Smell test:** You are about to write `useEffect(() => setX(deriveFromY(y)), [y])`.

### Rule 2: Use data-fetching libraries

```ts
// BAD: Race condition risk
useEffect(() => fetchProduct(id).then(setProduct), [id]);

// GOOD: React Query handles cancellation/caching
const { data: product } = useQuery({ queryKey: ['product', id], queryFn: () => fetchProduct(id) });
```

**Smell test:** Your effect does `fetch(...)` and then `setState(...)`.

### Rule 3: Event handlers, not effects

```ts
// BAD: Effect as action relay
const [liked, setLiked] = useState(false);
useEffect(() => { if (liked) postLike(); }, [liked]);
return <button onClick={() => setLiked(true)}>Like</button>;

// GOOD: Direct event-driven action
return <button onClick={() => postLike()}>Like</button>;
```

**Smell test:** State is used as a flag so an effect can do the real action.

### Rule 4: useMountEffect for one-time external sync

```ts
// BAD: Guard inside effect
useEffect(() => { if (!isLoading) playVideo(); }, [isLoading]);

// GOOD: Mount only when preconditions met
function Wrapper({ isLoading }) {
  if (isLoading) return <Loading />;
  return <VideoPlayer />;
}
function VideoPlayer() {
  useMountEffect(() => playVideo());
}
```

### Rule 5: Reset with key, not dependency choreography

```ts
// BAD: Effect to reset when id changes
useEffect(() => loadVideo(videoId), [videoId]);

// GOOD: key forces clean remount
function Wrapper({ videoId }) {
  return <VideoPlayer key={videoId} videoId={videoId} />;
}
```

**Smell test:** You want the component to behave like a brand-new instance for each entity.

## Component structure convention

Computed values come after hooks and local state, never via `useEffect`:

```ts
export function FeatureComponent({ featureId }) {
  // Hooks first
  const { data, isLoading } = useQueryFeature(featureId);
  const [isOpen, setIsOpen] = useState(false);

  // Computed values (NOT useEffect + setState)
  const displayName = user?.name ?? 'Unknown';

  // Event handlers
  const handleClick = () => setIsOpen(true);

  if (isLoading) return <Loading />;
  return <Flex>...</Flex>;
}
```

## Agent checklist

Before adding `useEffect` or `useMountEffect`:

1. Can this run during render? (derived values) → Rule 1
2. Can this run in an event handler? (user action) → Rule 3
3. Can React Query handle this? (data fetching) → Rule 2
4. Can `key` reset this? (prop change) → Rule 5
5. Is this one-time external sync on mount? → `useMountEffect` (Rule 4)

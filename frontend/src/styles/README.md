# 🎨 Recovery Copilot — Design System Tokens & Guidelines

> **Design Philosophy:** Linear × Stripe × Vercel — Restrained, Editorial, Confident.  
> **Aesthetic Tone:** Technical precision without neon halos, gradient text, or emoji-driven UI elements.

---

## 🎨 1. Color Palette & Tokens

### Base & Surface Hierarchy (Dark Mode Primary)
| Token | Hex / RGBA | Role / Usage |
| :--- | :--- | :--- |
| `--bg-base` | `#0A0A0B` | Near-black root application background |
| `--surface-1` | `#111113` | Primary cards, panels, feed containers |
| `--surface-2` | `#17171A` | Elevated cards, secondary badges, search inputs |
| `--surface-3` | `#1D1D21` | Interactive hover states, scrollbar thumbs |

### Borders & Dividers
| Token | Hex / RGBA | Role / Usage |
| :--- | :--- | :--- |
| `--border-subtle` | `rgba(255, 255, 255, 0.06)` | Secondary card dividers & nested borders |
| `--border-default` | `rgba(255, 255, 255, 0.09)` | Standard panel and card boundaries |
| `--border-strong` | `rgba(255, 255, 255, 0.14)` | Hover states, active controls, modals |

### Text & Content
| Token | Hex | Role / Usage |
| :--- | :--- | :--- |
| `--text-primary` | `#EDEDEE` | Primary headlines, metric values, body |
| `--text-secondary` | `#9E9EA7` | Subheadings, section titles, timestamps |
| `--text-tertiary` | `#6B6B75` | Input placeholders, muted labels, legends |
| `--text-disabled` | `#4A4A52` | Inactive controls, disabled buttons |

### Functional Accents *(Max 1 accent per screen region)*
| Token | Hex | Role / Usage |
| :--- | :--- | :--- |
| `--accent-primary` | `#3B82F6` | Single primary CTA button & active tab indicators |
| `--accent-success` | `#10B981` | Recovery confirmations, passed guardrails |
| `--accent-warning` | `#F59E0B` | PTP delays, cooldown timers, soft retries |
| `--accent-danger` | `#EF4444` | Hard decline firewall blocks, kill switch |
| `--accent-info` | `#64748B` | General telemetry, baseline comparison |

---

## 🔤 2. Typography & Font Stacks

- **Sans-Serif Font Stack:** `'Inter', system-ui, -apple-system, sans-serif` (Weights: 400, 500, 600)
- **Monospace Font Stack:** `'JetBrains Mono', 'SF Mono', monospace` (Weights: 400, 500)
- **Numeric Tabular Rules:** `font-feature-settings: 'tnum' 1, 'ss01' 1;` (applied to all tabular currency and timestamp numbers)
- **Monospace Usage Restriction:** Strictly restricted to transaction IDs (`txn_...`), error codes (`ERR_51`), raw gateway payloads, and numeric currency amounts in comparison tables.

### Type Scale
| Token | Size | Line Height | Role |
| :--- | :--- | :--- | :--- |
| `--font-size-xs` | `11px` | `1.3` | Badges, chips, metadata tags |
| `--font-size-sm` | `12px` | `1.4` | Table cells, button labels, search text |
| `--font-size-base` | `14px` | `1.5` | Standard body copy, dialogue transcripts |
| `--font-size-md` | `16px` | `1.4` | Section headers, card titles |
| `--font-size-lg` | `20px` | `1.3` | Modal titles, column group headers |
| `--font-size-xl` | `28px` | `1.2` | Hero metric values (`56.7%`) |
| `--font-size-2xl` | `40px` | `1.1` | Master scorecard statistics |
| `--font-size-3xl` | `56px` | `1.0` | Large presentation display |

---

## 📐 3. Spacing, Radii & Shadows

### 4px Base Spacing Grid
`4px` (`--space-1`), `8px` (`--space-2`), `12px` (`--space-3`), `16px` (`--space-4`), `20px` (`--space-5`), `24px` (`--space-6`), `32px` (`--space-8`), `40px` (`--space-10`), `48px` (`--space-12`), `64px` (`--space-16`), `80px` (`--space-20`).

### Strict Radii
- **Inputs & Dropdowns:** `4px` (`--radius-input`)
- **Buttons & Chips:** `6px` (`--radius-button`)
- **Cards & Feed Containers:** `8px` (`--radius-card`)
- **Modals & Drawers:** `12px` (`--radius-modal`)

### Subtle Shadows
- **sm:** `0 1px 2px rgba(0, 0, 0, 0.30)` (Cards, buttons)
- **md:** `0 4px 12px rgba(0, 0, 0, 0.35)` (Flyouts, tooltips)
- **lg:** `0 12px 32px rgba(0, 0, 0, 0.40)` (Modal overlays, drawers)

---

## ⏱️ 4. Motion & Micro-Interactions

- **Micro-interactions:** `120ms ease-out` (`--motion-micro`) for hover transitions, button state changes, and border highlights.
- **Panel transitions:** `200ms cubic-bezier(0.16, 1, 0.3, 1)` (`--motion-panel`) for modal slide-ins and drawer reveals.
- **Anti-Distraction Rule:** Strictly zero bouncy or spring physics; no hover scale exceeding `1.02`.

---

## 🚫 5. Governance & Design Rules

1. **No Emojis in UI:** All status indicators, buttons, and badges must use clean, vector `lucide-react` icons.
2. **No Gradient Text or Glowing Halos:** Solid, accessible color tokens only.
3. **Single Primary CTA:** No more than one high-contrast primary CTA button visible in a viewport simultaneously.
4. **Editorial Restraint:** Information hierarchy driven by font weight, opacity, and subtle border contrast rather than bright backgrounds.

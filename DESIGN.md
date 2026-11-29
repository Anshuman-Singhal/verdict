# Verdict: Design Specification

Version 1.0. Status: build ready. This document is the single source of truth for the visual design of Verdict. A builder should implement it literally. If a visual choice is not specified here, use the closest specified token, rule, or component pattern rather than inventing a new style.

Product in one line: Verdict is an AI research analyst for everyday decisions. A team of AI agents researches a decision, then issues a structured verdict: the call, a confidence score, key tradeoffs, what would change the answer, with citations.

---

## 1. Visual Identity and Mood

Verdict looks like a special report from a serious financial newspaper, cross referenced with a modern intelligence briefing. The page is ink on paper: a warm off white ground, near black text, hairline rules instead of boxes, and type that does the hierarchical work that color and shadow do in lesser products. Nothing glows, nothing floats, nothing performs. Every element sits flat on the page in a strict column, the way a printed dossier sits on a desk, because the product is asking to be trusted with consequential choices: a laptop, a job offer, an apartment, a sum of money the user cannot afford to waste. Authority comes from restraint, precision, and consistency, not from decoration.

The emotional register is calm competence. Reading a Verdict report should feel like reading a well edited briefing before a meeting: the answer is at the top, the evidence is underneath it, the doubts are stated plainly, and the reader can check any claim in one click. The interface during research feels like a log being typed by professionals, not a performance by characters. When the report arrives, it arrives as a document, complete and still, ready to be printed, saved, or shared.

Five adjectives that define it:

1. Authoritative
2. Editorial
3. Precise
4. Restrained
5. Composed

Five adjectives it must never be:

1. Playful
2. Futuristic
3. Cozy
4. Loud
5. Whimsical

Design test for any new element: would this look at home on the front page of a broadsheet newspaper or in a printed intelligence briefing? If not, it does not ship.

---

## 2. Typography

### 2.1 Typefaces

Display and headline serif:

- Primary: Fraunces (Google Fonts, variable font, optical sizing on)
- Weights used: 400, 500, 600. Weight 600 is the maximum weight anywhere in the product.
- Google Fonts loading: family Fraunces, axes opsz 9 to 144, wght 400 to 600, style normal and italic.
- Fallback stack, in this exact order: "Fraunces", "Source Serif 4", Georgia, "Times New Roman", Times, serif
- Use for: the masthead wordmark, page headlines, the verdict call, report section headlines, the decision prompt text inside the input, pull quotes and the large confidence numeral is NOT set in Fraunces (see 2.4).

UI and body grotesque:

- Primary: Inter (Google Fonts, variable font)
- Weights used: 400, 500, 600. Weight 600 is used only for labels, buttons, and table headers, never for body copy.
- Google Fonts loading: family Inter, wght 400 to 600.
- Fallback stack, in this exact order: "Inter", -apple-system, BlinkMacSystemFont, "Helvetica Neue", Helvetica, Arial, sans-serif
- Use for: all body text, UI controls, tables, tags, buttons, captions, the agent activity log, and citation text.

Monospace, supporting face only:

- Primary: IBM Plex Mono (Google Fonts)
- Weights used: 400, 500 only.
- Fallback stack, in this exact order: "IBM Plex Mono", "SF Mono", Consolas, "Liberation Mono", Menlo, monospace
- Use for, and only for: timestamps in the activity log, the report reference number, the date line in the masthead, source domains in citations, and numeric data in the tradeoffs table when it appears inside a table cell shorter than 6 characters (prices, dates, durations).
- Never set a headline, paragraph, or button in the monospace face.

Offline rule: if Google Fonts fails to load, the fallback stacks above must still produce a coherent page. Do not use any layout that depends on Fraunces metrics, such as text fitted to a container width. All headline containers must allow wrapping.

### 2.2 Type Scale

Base font size: 16px on the html element. All sizes below are absolute. Use these sizes only. Do not introduce intermediate sizes.

| Token | Size | Line height | Weight | Face | Use |
|---|---|---|---|---|---|
| display-1 | 48px | 1.04 | 600 Fraunces | Serif | The verdict call only, desktop |
| display-2 | 36px | 1.08 | 600 Fraunces | Serif | Page headline, report title, desktop |
| display-3 | 28px | 1.15 | 500 Fraunces | Serif | Section headline inside a report |
| headline-1 | 22px | 1.25 | 500 Fraunces | Serif | Card headline, decision title in lists |
| headline-2 | 18px | 1.35 | 500 Fraunces | Serif | Subsection headline, tradeoff row title |
| body-large | 18px | 1.60 | 400 Inter | Grotesque | Report summary paragraph, the lede |
| body-1 | 16px | 1.60 | 400 Inter | Grotesque | Default body copy, claim text |
| body-2 | 14px | 1.55 | 400 Inter | Grotesque | Secondary copy, table cells, log entries |
| caption | 13px | 1.50 | 400 Inter | Grotesque | Captions, citation source lines, footnotes |
| label | 11px | 1.30 | 600 Inter | Grotesque | Small caps labels, see 2.3 |
| label-small | 10px | 1.30 | 600 Inter | Grotesque | Tags, table column headers, log agent names |
| mono-1 | 13px | 1.50 | 400 IBM Plex Mono | Mono | Timestamps, reference numbers |
| mono-2 | 11px | 1.40 | 400 IBM Plex Mono | Mono | Source domains, table data cells |

Mobile scale adjustments (viewport width 767px and below, see Section 9):

- display-1 becomes 34px, line height 1.08
- display-2 becomes 28px, line height 1.12
- display-3 becomes 24px, line height 1.20
- All other tokens are unchanged.

### 2.3 Letter Spacing and Small Caps Labels

- Headlines in Fraunces: letter spacing -0.01em for display-1 and display-2, 0 for all smaller serif sizes.
- Body text in Inter: letter spacing 0. No exceptions.
- Small caps labels (label and label-small tokens): text is set in ALL CAPS using text-transform uppercase, letter spacing 0.09em, color ink-secondary (#57534B) unless a component specifies otherwise. This is a typographic label, not a headline. Never set a label in Fraunces. Never set a label larger than 11px.
- Every major section begins with a small caps label, followed by a hairline rule, followed by content. Example sequence: label "The Call", rule, then the call. This pattern repeats across the whole product and is the primary section marker. Do not use icons, numbers in circles, or colored bars as section markers.
- Button text: 14px Inter, weight 500, letter spacing 0.01em, sentence case. Never all caps buttons.

### 2.4 Numerals

Numerals are a design material in Verdict. Treat them with the same care as headlines.

- Enable tabular numerals everywhere a number appears in the UI: CSS font-feature-settings "tnum" 1, "lnum" 1 on body, tables, scores, and the activity log. Numbers must never shift width as they change.
- The confidence numeral: set in Fraunces, weight 500, with tabular and lining figures enabled, at the sizes specified in Section 5.6. It is a numeral only, no percent sign, no decimal, no slash. See Section 10 for the exact presentation.
- Prices and quantities in tables: tabular numerals, aligned right.
- Dates: written in editorial style, for example "October 20, 2026". Never in ISO format in visible UI. Timestamps in the activity log are the one exception, see Section 5.4.
- Percentages inside body copy: write the numeral followed directly by the percent sign, no space, for example "14%".
- Ranges: join with the word "to", for example "3 to 5 days". Never use a dash character to join numbers in visible copy.
- Ordinal and footnote numerals for citations: superscript, see Sections 5.5 and 10.

### 2.5 Text Rules

- Body copy color is ink (#171512) at body-1 and body-large sizes. Secondary copy uses ink-secondary (#57534B). Do not set body copy in ink-tertiary, it is for disabled and placeholder states only.
- Underline is reserved for links and citation markers. Do not underline for emphasis.
- Italic is Fraunces italic only, used for the report lede first sentence if the builder includes one, and for publication names inside citation source lines. Inter italic is not used anywhere.
- Bold inside body copy: Inter weight 600, used sparingly, maximum one bold phrase per paragraph. The builder template should not bold by default.

---

## 3. Color Palette

The palette is neutrals first. In a typical report view, at least 90 percent of pixels are paper, ink, or hairline colors. Accent color appears in small, deliberate places: the verdict stamp, citation markers, the primary button, focus states, and score fills. If a screen looks colorful, it is wrong.

### 3.1 Core Tokens

| Token | Hex | Role |
|---|---|---|
| paper | #FAF8F3 | Page background, the whole app ground |
| paper-raised | #FFFEFA | The report card surface, input surface, popover surface |
| paper-sunken | #F2EFE7 | Activity log background band, table header row, code and quote insets |
| ink | #171512 | Primary text, primary button background, masthead wordmark, top rules |
| ink-hover | #2A2723 | Primary button hover background and border only, never text or surfaces |
| ink-secondary | #57534B | Secondary text, labels, captions, log agent names |
| ink-tertiary | #8B877B | Placeholder text, disabled text, tertiary metadata only |
| hairline | #E2DED3 | Default 1px rules, row separators, card borders |
| hairline-strong | #C9C4B4 | Emphasized rules, input border, table outer border, the report card border |
| accent | #9E2B1E | Verdict stamp, citation markers, links, focus ring, primary accent moments |
| accent-hover | #7C2115 | Hover state for accent text and accent bordered elements |
| accent-tint | #F8ECE9 | Background for the verdict stamp block and citation popover header only |
| confidence-high | #205B35 | Confidence fills and text at 70 and above, success states |
| confidence-mid | #8C5A00 | Confidence fills and text from 40 to 69, caution states |
| confidence-low | #9E2B1E | Confidence fills and text below 40 (shares the accent hex by design, see 3.2) |
| critic | #9C3D12 | The Critic agent marker, dissent callouts, warning left rules |
| critic-tint | #FAF0E6 | Background for dissent and warning callouts only |
| success | #205B35 | Confirmation text and icons (shares confidence-high hex by design) |
| success-tint | #EAF1EB | Background for confirmation banners only |
| focus-ring | #9E2B1E | 2px outline on keyboard focus, offset 2px, same hex as accent |

### 3.2 Justification for Each Accent

- Accent, #9E2B1E: a deep printer red. It is the color of an editor correction mark, a wax seal, and a rubber stamp on a dossier. It earns attention because it is rare on the page, and it carries the two most important moments in the product: the stamp that marks a report as a Verdict, and the citation markers that prove a claim. Links use the same red so that "checkable" always looks the same.
- Confidence-high and success, #205B35: a deep editorial green, the green of ledger ink and financial newspaper charting. It signals a settled, well supported answer without brightness. It is used only for fills, small score text, and confirmation states, never as a background for large areas (success-tint is the background form).
- Confidence-mid, #8C5A00: a dark ochre, readable as text on paper, that reads as caution in print (a marginal note in brown ink) rather than alarm. It exists so that a middling score does not borrow the red that is reserved for the verdict stamp and for genuinely low confidence.
- Critic, #9C3D12: a burnt sienna, distinct from the verdict red so the reader never confuses institutional authority (the stamp) with internal dissent (the Critic). The Critic is a voice inside the process, so it gets a related but clearly separate warm tone, used only as a small square marker, a left rule on dissent callouts, and the word Critic in the log.
- There is no blue and no purple anywhere in the palette. There is no gradient anywhere in the palette. Color is flat, always.

### 3.3 Color Rules

- Flat color only. No gradients, no transparency washes over imagery, no colored shadows.
- No color with opacity below 1.0 for text. For overlays and scrims, see Section 5.9.
- Agent identities are NOT color coded with distinct hues. Agents are distinguished typographically, see Section 5.4. The single exception is the Critic marker in critic (#9C3D12).
- Score fills use exactly one of confidence-high, confidence-mid, or confidence-low based on the value, applied as a flat fill. Never blend or interpolate between them, never use a spectrum.
- Dark mode: there is none in version 1. Do not build or approximate one. The product is a paper document.
- Contrast: ink on paper is the default pairing and passes easily. Accent (#9E2B1E) on paper (#FAF8F3) is approved for large text, labels, and markers only, not for body paragraphs. Critic (#9C3D12) on paper follows the same restriction.

---

## 4. Spacing and Layout System

### 4.1 Base Unit and Spacing Scale

Base unit: 4px. Every margin, padding, and gap in the product is a multiple of 4px. Use only these steps:

4px, 8px, 12px, 16px, 20px, 24px, 32px, 40px, 48px, 64px, 80px, 96px

Named rhythm rules:

- Inside a component: 8px to 16px
- Between components in a column: 24px
- Between sections on a page: 48px desktop, 32px mobile
- Between the masthead and page content: 40px desktop, 24px mobile
- Paragraph spacing: 12px between paragraphs of body copy
- No element ever uses auto margins for internal spacing. Auto margins are only for centering the page column.

### 4.2 Page Grid

- Page max width: 1120px, centered, with side padding 24px desktop, 20px tablet, 16px mobile.
- The reading column (report body, log, long form text): max width 720px.
- The report card column: max width 800px, centered inside the page width. See 4.3.
- Grid: 12 columns, 24px gutters, used only for the two column report layout described in 5.6 and the home page decision list. Everything else is a single centered column. Do not build dashboard style multi panel layouts.
- Vertical page structure, in order, on every page: masthead, page headline block, content column, footer rule and footer line. No sidebars. No left navigation rail in version 1. Navigation lives in the masthead only.

### 4.3 Report Card Proportions

The report card is the hero artifact and must feel like a printed sheet placed on the paper background.

- Width: 100 percent of its column, max width 800px.
- Surface: paper-raised (#FFFEFA).
- Border: 1px solid hairline-strong (#C9C4B4) on all four sides.
- Top edge treatment: a 3px solid ink (#171512) rule sits directly above the 1px border, and a second 1px solid ink rule sits 3px below the 3px rule, forming the classic newspaper double rule. Implement as two stacked divs or a border plus a pseudo element. No other card in the product gets the double rule.
- Corner radius: 2px on all components in the product, including the report card. This is the only radius value. Nothing is pill shaped except tags, see 5.8.
- Shadow: one shadow only, and only on the report card: 0 1px 2px rgba(23, 21, 18, 0.06), 0 8px 24px rgba(23, 21, 18, 0.05). Every other element in the product has no shadow. See Section 8.
- Internal padding: 48px top, 48px left, 48px right, 40px bottom on desktop. 24px on all sides on mobile.
- Internal section spacing: 32px between report sections, each section opened by the label plus hairline pattern from 2.3.

### 4.4 The Agents Working Layout (Briefing Log, Not Chat)

The research phase is presented as a briefing log: a ruled ledger of timestamped entries, read top to bottom like minutes of a proceeding.

Layout specification:

- Container: full reading column width (max 720px), background paper-sunken (#F2EFE7), border 1px solid hairline (#E2DED3), radius 2px, padding 0. The log is a table like structure, not a stack of cards.
- Header row inside the container: padding 12px 20px, bottom border 1px solid hairline (#E2DED3). Left: small caps label "Research Log" in label style. Right: mono-2 text in ink-secondary showing elapsed time and entry count, for example "04:12, 18 entries".
- Each entry is a row with three columns and a hairline separator:
  - Column 1, timestamp: width 64px, mono-1, ink-secondary, format MM:SS elapsed, for example "01:47". Top aligned.
  - Column 2, agent: width 128px, label-small style, all caps, ink-secondary, with the agent marker described in 5.4 placed before the name.
  - Column 3, entry text: remaining width, body-2, ink, line height 1.55.
- Row padding: 12px 20px. Row separator: 1px solid hairline (#E2DED3) between every row. The last row has no bottom separator beyond the container border.
- No avatars, no bubbles, no alternating alignment, no indentation by speaker. Every row starts at the same left edge. The log reads as one continuous document.
- Status line: while research is running, a single status row sits below the last entry, same three column structure, with column 3 in ink-secondary italic free text is NOT allowed, so use plain body-2 ink-secondary, for example "Gathering pricing from 6 sources". A blinking cursor or pulsing dot in accent (#9E2B1E), 6px square (not a circle), is the only animated indicator, see Section 6.
- On completion, the log collapses to a summary band: height one row, text "Research complete. 18 entries, 11 sources, 2 dissents recorded." with a text link "View full log" that expands the log in place. The report card appears below the collapsed band, it does not replace the page.

---

## 5. Component Styles

### 5.1 Header and Masthead

The masthead identifies the product the way a newspaper nameplate identifies a paper.

- Structure, top to bottom: a 3px solid ink rule across the full page width, then the masthead row, then a 1px solid ink rule across the full page width. The two rules and the row between them are the masthead. This double rule treatment is shared only with the report card top edge.
- Masthead row height: 64px desktop, 56px mobile. Vertically centered content. No background color, background is paper (#FAF8F3).
- Left: the wordmark "Verdict" in Fraunces, weight 600, 26px, letter spacing -0.01em, color ink (#171512). To its right, 16px gap, a vertical hairline 20px tall in hairline-strong, then the descriptor "AI Research Analyst" in label style, ink-secondary. The descriptor hides on mobile.
- Center: nothing. The center of the masthead is empty whitespace.
- Right: navigation as plain text links, Inter 14px weight 500, ink, 24px gaps: "New Decision", "Reports", "About". No buttons, no icons, no underline at rest. Hover: underline 1px, underline offset 4px. On mobile, navigation collapses to a single text link "Menu" that opens a simple stacked list below the masthead rule, same text styles, 16px row padding, hairline separators.
- Below the masthead, on the report page only: a folio line, mono-2, ink-secondary, left aligned, for example "Report No. 0147, Prepared October 20, 2026". On the home page, the folio line is replaced by the date line "Tuesday, October 20, 2026" in the same style.
- Sticky behavior: the masthead is not sticky. It scrolls away. Documents do not follow the reader.

### 5.2 Decision Input

The decision input is the front door. It should feel like submitting a question to a research desk, not typing into a chat box.

- Container: max width 720px, centered. Above it, the page headline in display-2 Fraunces: a question format headline is set by copy, not by this spec. Below the headline, one line of body-large ink-secondary as the standfirst.
- Label: small caps label "Your Decision" above the field, 8px gap.
- Field: a textarea, surface paper-raised (#FFFEFA), border 1px solid hairline-strong (#C9C4B4), radius 2px, padding 20px. Text inside: Fraunces, weight 400, 20px, line height 1.45, color ink. The serif input text is deliberate: the user is writing a brief, not a search query. Placeholder text: same face and size, color ink-tertiary (#8B877B), example placeholder copy is set by content, not this spec.
- Field height: minimum 120px, grows with content to a maximum of 240px, then scrolls internally.
- Focus state: border becomes 1px solid ink (#171512), plus a 2px focus ring in focus-ring (#9E2B1E) offset 2px outside the border for keyboard focus only. No glow, no shadow change.
- Below the field, a single row, 16px gap above it: left, a helper line in caption ink-secondary, for example "Include budget, deadline, and constraints if you have them." Right, the primary button, see 5.7.
- Optional context fields (budget, deadline): if present, they appear as a two column row of standard text inputs above the button row. Standard input style: Inter 16px, padding 12px 16px, same border and surface as the textarea, label-small above each. No icons inside inputs. No floating labels.
- Error state: border 1px solid critic (#9C3D12), with an error line in caption, color critic, 8px below the field. Error text states the problem plainly. The field never shakes.

### 5.3 Agent Identity System

There are four agents. They are distinguished by typography and a small geometric marker, never by illustration, avatar, emoji, or bright color.

Agent marker: a 10px by 10px square outline, border 1.5px solid ink-secondary (#57534B), background transparent, radius 0, placed inline before the agent name with an 8px gap. Each agent fills the square differently:

- Planner: square outline only, empty inside.
- Gatherer: square with a centered filled inner square, 4px by 4px, ink-secondary.
- Critic: square outline in critic (#9C3D12), with a centered filled inner square, 4px by 4px, critic (#9C3D12). The Critic name text is also set in critic color. This is the only colored agent.
- Synthesizer: square completely filled, ink (#171512), no outline visible. The Synthesizer name text is ink, weight 600.

Agent names, always in label-small all caps with 0.09em tracking: PLANNER, GATHERER, CRITIC, SYNTHESIZER.

Role descriptors, used in the log header tooltip free zone and on the About page, set in caption ink-secondary next to the name in parentheses on first mention only: Planner (frames the question), Gatherer (collects evidence), Critic (tests the evidence), Synthesizer (issues the verdict). In log rows, names appear without descriptors.

### 5.4 Agent Activity Rows

Row anatomy follows the log grid in 4.4. Entry text patterns by agent:

- Planner entries: state the plan as plain statements, for example "Framing the decision around total cost over 3 years." Set in body-2 ink.
- Gatherer entries: state what was found, with source counts, for example "Found 6 current prices for the 14 inch model." Source domains mentioned inside an entry are set in mono-2. If an entry reports a specific claim, it carries a citation marker, see 5.5.
- Critic entries: state the objection plainly, prefixed in the text column by the word "Objection:" in Inter weight 600, followed by regular weight text. The whole row has a 2px left rule in critic (#9C3D12) inside the container padding, the only row level color treatment in the log.
- Synthesizer entries: appear only at the end of a run, stating that drafting has begun or completed, for example "Drafting the verdict from 11 sources." Set in body-2 ink, weight 500.
- Completed step indicator: when an agent finishes a discrete step, a small check mark icon (see Section 7) in success (#205B35), 14px, appears at the right end of column 3 on the same line. No other row decoration is permitted.
- Running step indicator: the square pulse from 4.4 in the status row only. Individual rows never spin, pulse, or show progress bars.
- Timestamps never show real clock time. They show elapsed time from the start of the run, MM:SS, mono-1, ink-secondary.

### 5.5 Claims and Citations

Claims are the unit of trust. Every load bearing claim in a report carries a citation, and the citation treatment is identical everywhere: in the report card, in tradeoff tables, and in log entries.

Claim text: body-1 or body-2 ink, regular weight, no highlight background, no underline. A claim is ordinary prose. Only its marker is special.

Citation marker, inline:

- Form: a superscript numeral in square brackets is NOT used. The marker is a bare superscript numeral, for example the numeral 3 raised above the baseline immediately after the claim and after any punctuation.
- Style: Inter, weight 600, 10px, superscript (vertical alignment raised 6px), color accent (#9E2B1E), letter spacing 0. No background, no border, no circle.
- Spacing: no space before the marker, 2px space after the marker before following text.
- Consecutive citations: numerals separated by a comma in the same superscript style, for example 2, 5 as one marker group.
- Hover (pointer devices): the numeral color changes to accent-hover (#7C2115) and gains a 1px underline, offset 2px. Cursor: pointer. No tooltip delay, no tooltip box on hover alone.
- Click or tap, and keyboard Enter when focused: a citation popover opens, anchored below the marker, see below. Only one popover is open at a time. Escape or a click outside closes it.

Citation popover:

- Surface: paper-raised (#FFFEFA). Border: 1px solid hairline-strong (#C9C4B4). Radius 2px. Shadow: the same restrained shadow as the report card (0 1px 2px rgba(23, 21, 18, 0.06), 0 8px 24px rgba(23, 21, 18, 0.05)). This is one of only two permitted shadow uses.
- Width: 320px desktop, full column width minus 32px on mobile. Padding: 16px.
- Header strip: background accent-tint (#F8ECE9), negative margins to the popover edges, padding 8px 16px, containing label-small text "Source 3" in accent (#9E2B1E).
- Body: source title in Inter 14px weight 600, ink, then the quoted passage in caption, ink, in quotation marks, then the source line: publisher name in caption ink, followed by the domain in mono-2 ink-secondary, followed by the access date in caption ink-secondary, for example "Accessed October 20, 2026".
- Footer: a text link "Open source" in 13px Inter weight 500, accent (#9E2B1E), with the arrow up right icon, 12px, see Section 7. Opens in a new tab.

Sources list: at the foot of every report, a numbered list under the label "Sources". Each entry: index numeral in Inter weight 600 ink, source title in body-2 ink as a link in accent on hover only (at rest, ink with a 1px hairline-strong underline, offset 3px), domain in mono-2 ink-secondary, date in caption ink-secondary. Entries separated by 8px, no rules between them.

### 5.6 The Verdict Report Card

The report card is one document with a fixed structure. Sections appear in this exact order, and a section is never reordered, floated, or turned into a tab.

1. Card masthead block
2. The Call
3. Confidence and criteria
4. Summary (the lede)
5. Key tradeoffs table
6. What would change this
7. Dissent (only when the Critic recorded an unresolved objection)
8. Sources
9. Card footer

Section by section:

1. Card masthead block: a row with three parts. Left: label-small "Verdict Report" in ink-secondary. Center: nothing. Right: mono-2 ink-secondary, the report reference number and date, for example "No. 0147, October 20, 2026". Below the row, 12px gap, a 1px hairline (#E2DED3). Below that, the decision restated as the report title in display-2 Fraunces, for example a job offer or purchase phrased as a statement. Below the title, 8px gap, the standfirst: body-large ink-secondary, one to two lines summarizing the situation.

2. The Call: opened by the label "The Call" plus hairline pattern. The call itself is one sentence set in display-1 Fraunces weight 600, ink, maximum two lines on desktop. It is a direct recommendation in plain words, for example "Buy the 14 inch model." Beside or below the call, the verdict stamp: a rectangular stamp block, display inline block, border 1.5px solid accent (#9E2B1E), background accent-tint (#F8ECE9), radius 2px, padding 8px 12px, containing label style text in accent: the word "Verdict" followed by the decision category in the same line, for example "Verdict: Proceed" or "Verdict: Do Not Proceed" or "Verdict: Proceed With Conditions". Stamp text is all caps, 11px, weight 600, letter spacing 0.09em. The stamp is rotated 0 degrees. It is never tilted, distressed, or textured. On desktop, the stamp sits to the right of the call, vertically centered, in a two column layout (call takes 8 of 12 columns, stamp takes 4, right aligned). On mobile, the stamp sits below the call, left aligned, 16px gap.

3. Confidence and criteria: opened by the label "Confidence" plus hairline pattern. Layout: two columns on desktop (5 and 7 of 12), single column on mobile.
   - Left column, the confidence display: the word "Confidence" is already in the section label, so the display itself is the numeral followed by the band word. The numeral set in Fraunces weight 500 at 64px, line height 1.0, color ink, tabular figures. Directly below it, 4px gap, the confidence band in label style: one of "High", "Moderate", or "Low", colored to match the band: confidence-high (#205B35), confidence-mid (#8C5A00), or confidence-low (#9E2B1E). Below the band, 8px gap, one line of caption ink-secondary explaining the band in plain words, for example "Strong agreement across 11 sources, one unresolved dissent."
   - Right column, criteria score bars: a stack of criteria rows, see 5.6a below. This column answers "confidence in what", the numeral answers "how much".

4. Summary (the lede): no label. Two to four paragraphs of body-large for the first paragraph and body-1 for the rest, ink. The first paragraph is the executive summary and carries citations for its load bearing claims. Maximum line length is the card content width minus padding, do not narrow it further.

5. Key tradeoffs table: opened by the label "Key Tradeoffs" plus hairline pattern. Table specification:
   - Full card content width. Outer border 1px solid hairline-strong (#C9C4B4). Radius 2px applied to the table wrapper only.
   - Header row: background paper-sunken (#F2EFE7), label-small all caps ink-secondary text, padding 10px 16px. Columns: "Factor" (30 percent), "Favors the Call" (35 percent), "Against the Call" (35 percent). On mobile the table converts to stacked blocks, see Section 9.
   - Body rows: body-2 ink, padding 12px 16px, vertical hairline separators between columns in hairline (#E2DED3), horizontal separators 1px hairline (#E2DED3) between rows. Factor cell text is Inter weight 600. Numeric cells use tabular numerals, right aligned within their cell when the cell is purely numeric.
   - Citations may appear in any cell using the standard marker from 5.5.
   - Row count: 3 to 5 rows. A tradeoffs table never exceeds 5 rows in version 1.
   - No zebra striping beyond the header row. No row hover state.

6. What would change this: opened by the label "What Would Change This" plus hairline pattern. A numbered list, numerals in Fraunces weight 500 ink at body-1 size, items in body-1 ink, 12px between items, each item one to two sentences stating a concrete condition and its consequence, for example a price change, a new fact, a deadline passing. Two to four items. This section is mandatory. A report without it is incomplete.

7. Dissent (conditional): opened by the label "Recorded Dissent" plus hairline pattern. The block: background critic-tint (#FAF0E6), border none, left rule 2px solid critic (#9C3D12) implemented as an inset left border on the block container, padding 16px 20px, radius 2px. Inside the block, the first line is the attribution: the Critic marker (see 5.3) followed by the word "Critic" in label style, color critic (#9C3D12). Below it, 8px gap, the dissent text in body-1 ink. If there is no unresolved dissent, this section is omitted entirely, not shown empty.

8. Sources: as specified in 5.5.

9. Card footer: a 1px hairline (#E2DED3), then a row, padding top 16px. Left: caption ink-secondary, "Prepared by Verdict. This report reflects sources available on the date shown." Right: two text actions in 13px Inter weight 500 ink with icons: "Print" and "Copy Link", 20px gap. Hover: underline. No share buttons with brand colors, no social icons.

#### 5.6a Criteria Score Bars

- Each criterion is a row: padding 10px 0, separator 1px solid hairline (#E2DED3) between rows, no separator after the last row.
- Row line 1: left, criterion name in body-2 weight 500 ink, for example "Total cost". Right, the criterion score as a numeral out of 100, Inter weight 600 body-2, tabular figures, ink, for example "82".
- Row line 2, 6px below line 1: the bar. Track: full width of the column, height 4px, background hairline (#E2DED3), radius 0. Fill: height 4px, flat color by score band using the confidence colors (70 and above confidence-high #205B35, 40 to 69 confidence-mid #8C5A00, below 40 confidence-low #9E2B1E), width equal to the score percent, radius 0. No rounded ends, no gradient, no stripes, no animation on the track.
- Criterion count: 3 to 5. Criteria are always scored out of 100 so they are comparable to the headline confidence numeral.
- The bars never use a red to green spectrum. Each bar takes the single flat band color for its own value.

### 5.7 Buttons

- Primary button: background ink (#171512), text paper (#FAF8F3), Inter 14px weight 500, padding 12px 24px, radius 2px, border 1px solid ink (#171512). Label is a verb phrase, for example "Research This Decision". Hover: background ink-hover (#2A2723), border ink-hover (#2A2723). Active: background ink (#171512), border ink (#171512), no inset effect and no shadow. Disabled: background hairline (#E2DED3), text ink-tertiary (#8B877B), border hairline (#E2DED3), cursor not allowed.
- Secondary button: background transparent, text ink, border 1px solid hairline-strong (#C9C4B4), same padding, size, and radius as primary. Hover: border color ink, background paper-sunken (#F2EFE7). Used for "Save Draft", "Cancel", and secondary report actions when a button (not a text link) is required.
- Accent button: used exactly once per screen at most, for the single most consequential confirmation if one exists outside the primary flow. Background accent (#9E2B1E), text #FFFEFA, border 1px solid accent. Hover background accent-hover (#7C2115). If a screen already has a primary ink button as its main action, it does not also get an accent button.
- Text link as button: for tertiary actions, use the text link style from 5.1 and 5.5. Do not create a third button tier with background color.
- Button height consistency: primary and secondary buttons are 44px tall at the padding above with 14px text. Never place two primary buttons side by side. A primary and a secondary may sit side by side with a 12px gap, primary on the right in forms and primary on the left elsewhere.
- Focus state for all buttons: 2px outline in focus-ring (#9E2B1E), offset 2px, on keyboard focus only.
- Loading state on the primary button during submission: text changes to the verb plus an ellipsis in plain text, for example "Researching...", button becomes disabled in appearance but keeps ink background with text at full color, no spinner. Research progress is communicated by the log, not by the button.

### 5.8 Tags

Tags classify reports and decisions in lists. They are metadata, not decoration.

- Style: inline block, padding 4px 8px, border 1px solid hairline-strong (#C9C4B4), radius 999px (the only pill shape in the product, permitted here because tags in print indexes are set as discrete markers, and the pill must stay small and quiet), background transparent, text label-small all caps in ink-secondary.
- Filled tag variant: for the single status tag on a report list item (for example "Complete" or "In Progress"): background paper-sunken (#F2EFE7), border color hairline (#E2DED3), text ink. No colored status tags. Status is also always stated in words in the list item, never by tag color alone.
- Tag hover in filter contexts: border color ink, text ink. Selected filter tag: background ink, text paper (#FAF8F3), border ink.
- Maximum 3 tags per list item. Tags never wrap to a second line in a list item, excess tags are omitted in lists and shown only on the report page.

### 5.9 Other Components

- Decision list item (home and Reports pages): a row, padding 20px 0, bottom separator 1px hairline (#E2DED3). Line 1: decision title in headline-1 Fraunces. Line 2, 4px gap: meta line in caption ink-secondary: date, category tag, and confidence band word with its numeral, for example "October 18, 2026, Purchase, Confidence 81 (High)". Right side of the row: the arrow right icon, 16px, ink-tertiary, moving to ink on hover. Whole row is a link. Hover: title gains a 1px underline, offset 4px. No card background, no shadow, no thumbnail.
- Empty state: centered in the reading column, a headline-1 Fraunces line, one line of body-1 ink-secondary, and a primary button. No illustration.
- Confirmation banner (after an action such as copying a link or saving): a full column width band, background success-tint (#EAF1EB), left rule 2px solid success (#205B35), padding 12px 16px, body-2 ink text, check icon 14px success at the left. Auto dismisses after 4 seconds with the fade in Section 6, and has a close text link.
- Warning callout: same geometry as the confirmation banner, background critic-tint (#FAF0E6), left rule critic (#9C3D12), no icon. Used for stale sources or missing information.
- Modal: there are no modals in version 1 except the citation popover. Do not introduce dialog boxes. Destructive actions use an inline confirmation row in place of the action, text and two text links, "Confirm" in accent and "Cancel" in ink.
- Scrim: if a future overlay needs a scrim, it is ink (#171512) at 40 percent opacity, flat, no blur. Blur is forbidden everywhere, see Section 8.
- Tooltip: none in version 1. Information is shown as visible caption text, not hidden in tooltips.
- Divider: always a 1px rule in hairline (#E2DED3), or hairline-strong (#C9C4B4) when it bounds a bordered component. Dividers are horizontal only in version 1, except the masthead vertical hairline in 5.1.
- Print and share actions produce the report card as the shareable artifact. The shared link page is the report page itself, identical styling, with the masthead descriptor replaced by "Shared Report" in the folio line.

---

## 6. Motion

Motion in Verdict is editorial, not theatrical. Things appear the way a line of type appears in a briefing: promptly, in order, and then they are still. If a user could describe an animation as delightful, it is probably wrong. If they barely notice it, it is right.

### 6.1 Principles

- Duration scale, use only these values: 120ms (hover color changes, marker color changes), 200ms (fade in of a row, popover, banner), 320ms (score bar fill, report card reveal), 400ms (expanding the full research log). Nothing animates longer than 400ms.
- Easing: one curve for all movement and fills: cubic-bezier(0.22, 1, 0.36, 1). Fades use linear opacity over the stated duration. No other easing curves.
- No spring, no bounce, no overshoot, no elastic. No element ever moves past its final position and settles back.
- No parallax, no scroll triggered animation, no animation tied to mouse position.
- Movement distances are small: entry animations translate Y by 4px maximum, combined with a fade. Nothing slides in from off screen except the citation popover, which does not slide at all (fade only).
- Staggering: allowed only in the activity log, where it is a natural consequence of entries arriving over time, and in criteria bars, where fills may start 40ms apart in list order. No orchestrated stagger elsewhere.

### 6.2 What Animates

- Activity feed entry: each new log row fades in, opacity 0 to 1 over 200ms, translateY 4px to 0 over 200ms with the standard curve. The row is fully readable the moment it appears. Text never types out character by character. Entries arrive whole.
- Status pulse: the 6px square in the status row pulses opacity between 1.0 and 0.25 over 1200ms, linear, infinite, only while research is running. It stops the moment research completes. This is the only looping animation in the product.
- Score bar fills: on report reveal, each criteria fill animates width from 0 to its score percent over 320ms with the standard curve, staggered 40ms per row in order. The numeral beside it does not count up. It appears at its final value.
- Confidence numeral: does not count up, does not spin, does not animate in any way. It fades in with the card.
- Report card reveal: the card fades in, opacity 0 to 1 over 320ms, translateY 4px to 0, once, when the completed report first renders. It does not animate on revisit, print, or share views.
- Citation popover: fade in over 200ms, no movement. Fade out over 120ms.
- Log collapse and expand: height animates over 400ms with the standard curve, content fades at 200ms. The page below moves with it, no overlap.
- Hover states: color and underline changes over 120ms. Buttons use the same 120ms color transition.
- Confirmation banner: fade in over 200ms, fade out over 200ms on dismiss.
- Page transitions: none. Pages load as documents. No fade between routes.

### 6.3 What Never Animates

- The masthead, wordmark, and folio line.
- Headlines and body text after first render (no reveal on scroll).
- The verdict stamp (it never stamps in, slams, rotates, or scales).
- Tags, table rows, and list items on hover (color only, no lift, no shadow change).
- Icons (no rotation, no morphing, no drawing animation).
- Background color of any surface (no breathing, no shifting).
- Any element in print view. Print output is fully static.

### 6.4 Reduced Motion

Respect prefers-reduced-motion at the operating system level: when it is set, all animations above are removed except opacity fades shortened to 1ms (effectively instant). The status pulse becomes a static square. Score fills render at final width. The log expand and collapse are instant. This is not optional.

---

## 7. Iconography

Icons are rare, small, and drawn, never decorative. If text can do the job, text does the job.

### 7.1 System

- Source set: Lucide icons, used as inline SVG only. Do not use an icon font. Do not use Lucide via a script that replaces elements at runtime in a way that flashes unstyled placeholders, inline the SVG paths at build time.
- Style as rendered: stroke based, stroke width 1.5px, stroke color currentColor (the icon inherits the text color of its context), fill none, stroke linecap square, stroke linejoin miter. This squared treatment replaces Lucide default rounded caps for this product. Size: 16px default, 14px inside rows and banners, 20px maximum anywhere, 12px for the citation external link arrow.
- Alignment: icons sit on the text baseline of the line they accompany, with an 8px gap to adjacent text (6px at 12px and 14px sizes). Icons are never placed above a label as a centerpiece.
- Color: inherits currentColor only. The permitted explicit icon colors are success (#205B35) for the completed step check and ink-tertiary to ink for the list arrow. No multicolor icons, no filled brand icons.

### 7.2 Permitted Icon List

Use only these icons in version 1. Any other icon needs a spec amendment.

- arrow-right: list item affordance, "view report" links
- arrow-up-right: external source links, citation popover footer
- check: completed step in log rows, confirmation banner
- printer: print action in the report footer (Lucide name: printer)
- link-2: copy link action in the report footer (Lucide name: link-2)
- file-text: empty state and Reports navigation fallback only if text alone fails review (Lucide name: file-text)
- search: only inside the Reports page filter field if a filter field is built, placed left of the input at 16px, ink-tertiary (Lucide name: search)
- x: close control on the confirmation banner and citation popover, as a text adjacent icon button, 14px (Lucide name: x)
- alert-triangle: permitted only inside a warning callout if the builder judges words alone insufficient, 14px, critic color (Lucide name: triangle-alert in current Lucide, alert-triangle in older sets, use whichever the pinned version provides, visually the triangle with an exclamation mark)

### 7.3 Typographic Symbols as Icons

Where print tradition already has a symbol, use the symbol, set in type, instead of a drawn icon:

- Citation marker: superscript numeral, see 5.5. Never a link icon or a book icon.
- Section marker: the small caps label plus hairline, see 2.3. Never a symbol.
- Agent marker: the geometric square system, see 5.3. Never a drawn persona.
- List bullets in body content: a centered middle dot character or a hyphen, ink-secondary. Numbered lists use Fraunces numerals.

### 7.4 Forbidden in Iconography

- No emoji as icons, anywhere, in any context, including empty states, log entries, buttons, and tags.
- No illustrated mascots, agent portraits, robot heads, brains, sparkles, wands, or stars. The sparkle in particular is forbidden: it is the universal sign of generic AI decoration.
- No logos of source publications inside citations. Source identity is text: name, domain, date.
- No custom drawn icons outside the Lucide set and the typographic symbols above.

---

## 8. Anti-Patterns: Forbidden List

The following are forbidden in Verdict. A build that contains any of them fails design review regardless of other qualities.

1. Purple or blue AI gradients. No gradients of any hue, for any purpose, including backgrounds, buttons, text, bars, and borders. All color is flat.
2. Glassmorphism. No frosted panels, no backdrop blur, no translucent cards over imagery. Blur is forbidden everywhere.
3. Generic Tailwind demo look. No default Tailwind blue (#3B82F6 family), no default gray 100 to 900 page scheme, no unmodified shadcn style card stacks, no Inter only page with no serif and no rules. If a screen could be mistaken for a starter template, it fails.
4. Drop shadow heavy cards. Shadows exist only in the two places specified (report card, citation popover) at the exact values given. No shadow on list items, buttons, inputs, tags, log rows, or banners. No colored shadows. No shadow as a hover effect.
5. Rounded everything bubbly UI. Radius is 2px everywhere, tags at 999px as the sole exception. No 12px, 16px, or full rounding on cards, buttons, inputs, bars, or images. Score bar ends are square.
6. Emoji icons. See 7.4. Also no emoji in headlines, buttons, or empty states.
7. Chat bubbles for agents. No bubbles, no tails, no alternating left and right messages, no avatar circles, no typing indicator dots in a row, no character by character typing effect. Agents write log entries, see 4.4 and 5.4.
8. Rainbow confidence meters. No red to yellow to green spectrum, no semicircular gauge, no donut chart, no radial progress. Confidence is a numeral, a band word, and flat single color bars, see 5.6.
9. Additional forbidden items:
   - No dark mode in version 1.
   - No hero illustration, stock photo, abstract blob, mesh background, grid of dots background, or decorative imagery on any product screen. The report itself is the visual.
   - No carousel, no tabs inside the report card, no accordion inside the report card (the log expand is the only disclosure control).
   - No progress bar for overall research progress as a percentage. Progress is the log itself plus elapsed time.
   - No skeleton screens with shimmer. While loading a page, show the masthead and a single line of caption text, for example "Loading report." No animated placeholders.
   - No toast notifications sliding from a corner. Confirmations use the in column banner in 5.9.
   - No sticky floating action button, no floating help bubble, no chat widget.
   - No bold colored sidebar, top banner, or announcement bar in any hue.
   - No uppercase body text, no centered body paragraphs (body copy is left aligned, ragged right, always; only the empty state headline may center, and its supporting line centers with it).
   - No letter spacing on body copy, no line height below the scale in 2.2.
   - No mixing of other typefaces, including system rounded or handwritten faces, for any element.
   - No red and green used together as decoration. They appear together only where a low and a high score legitimately coexist in criteria bars.

---

## 9. Responsive Behavior

Breakpoints, use only these:

- Desktop: 1024px and above
- Tablet: 768px to 1023px
- Mobile: 767px and below

General rules at every width: the paper background never changes, type tokens change only where 2.2 specifies, hairlines stay 1px, and no content is hidden behind hover (every hover affordance has a tap or focus equivalent).

### 9.1 Masthead and Navigation

- Tablet: masthead height 64px, descriptor still visible, nav gaps reduce to 20px.
- Mobile: masthead height 56px, wordmark 24px, descriptor hidden, nav collapses to the "Menu" text link pattern in 5.1. Folio line wraps to two lines if needed, mono-2, no truncation.

### 9.2 Decision Input

- Tablet: container stays max 720px, page padding 20px.
- Mobile: headline display-2 at the mobile size in 2.2, standfirst body-large stays 18px, textarea text 18px Fraunces, minimum height 104px, helper line and primary button stack vertically: helper line first, then the primary button at full column width, height 48px. Optional context fields stack to one column, 16px gap.

### 9.3 Activity Log

- Tablet: agent column narrows to 104px. Timestamp column stays 64px.
- Mobile: the three column row becomes a two line row. Line 1: timestamp (mono-1) followed by 12px gap, then the agent marker and name (label-small), on one line. Line 2, 6px below: entry text at body-2, full width. Row padding 12px 16px. The Critic left rule treatment is preserved. The log header row stacks: "Research Log" label on line 1, elapsed and count on line 2, 4px gap.
- At no width does the log become bubbles, cards, or a chat transcript. The row structure and hairline separators are preserved in all layouts.

### 9.4 Report Card

- Tablet: card max width remains 800px inside 20px page padding, internal padding 40px on all sides. The Call layout stays two column until 767px.
- Mobile: internal padding 24px. Card masthead block stacks: label on line 1, reference number on line 2. The Call: display-1 at 34px, stamp moves below the call, left aligned, 16px gap, stamp wraps to two lines if its text is long rather than shrinking. Confidence and criteria stack: confidence display first (numeral 56px on mobile, line height 1.0, band and explanation as specified), then criteria rows at full width, 24px gap between the two blocks. Summary stays body-large then body-1, unchanged sizes. Dissent and callouts keep their padding at 16px.
- Tradeoffs table on mobile (767px and below): the table converts to stacked blocks. Each factor becomes a block with a bottom hairline separator, padding 16px 0. Inside a block: factor name in body-2 weight 600, then label-small "Favors the Call" followed by that cell text in body-2, then label-small "Against the Call" followed by that cell text in body-2, 8px between subsections. The outer table border is removed in this layout, the header row is not shown, and citations keep the standard marker. Between 768px and 1023px the table stays a real table and may scroll horizontally inside its wrapper only if content forces it, with a minimum table width of 640px.
- Sources list and footer on mobile: footer row stacks, meta line first, then Print and Copy Link actions on their own line, 12px gap, left aligned.

### 9.5 Lists, Tags, and Popovers

- Decision list items stay full width rows at all sizes. On mobile the arrow icon is omitted and the whole row remains tappable, title may wrap to two lines, meta line wraps below it.
- Tags never shrink below label-small. If tags would overflow on mobile, show the first 2 and omit the rest (per 5.8, the full set lives on the report page).
- Citation popover on mobile: width equals the column width minus 32px, positioned below the marker, never covering the masthead, and dismissible by the x control which is always present on touch devices (on desktop the x appears on the popover at all times as well, top right, 14px, ink-secondary).
- Touch targets: minimum 44px height for buttons and list rows on touch devices, achieved with padding, never by enlarging type or icons.

### 9.6 Print

The report page must print as the report card alone on white: hide the masthead nav links, the log (show only its summary band as a single printed line), buttons, and banners. Card shadow removed in print, border kept, background paper-raised prints as white (#FFFFFF) is NOT introduced as a screen token, print stylesheet may use white for the sheet only. Page margins 20mm. This print behavior is part of the design, not an enhancement.

---

## 10. Sample Content Styling

This section fixes the exact presentation of the three most repeated elements. Builders must match these examples character for character in structure. The sample decision used throughout: whether to buy a specific laptop.

### 10.1 The Verdict Call

Presentation, in order top to bottom:

1. Small caps label, label token, ink-secondary: "THE CALL"
2. Hairline rule, 1px, hairline (#E2DED3), 8px below the label
3. The call sentence, display-1 Fraunces weight 600, ink (#171512), 16px below the rule. Sample rendering:

   Buy the 14 inch model with 24 GB of memory.

4. The verdict stamp, placed per 5.6, containing in label style, accent (#9E2B1E), on accent-tint (#F8ECE9), sample text: "VERDICT: PROCEED WITH CONDITIONS"

Rules: the call is one sentence, ends with a period, names the recommended option concretely (never "it depends", never a question), and contains no numerals unless the option name itself contains one. The stamp category is always one of: Proceed, Proceed With Conditions, Do Not Proceed, Insufficient Evidence. The stamp never shows the confidence numeral. The call never shows the confidence numeral.

### 10.2 The Confidence Number

Presentation, as a vertical stack in the left column of the Confidence section:

1. The numeral alone on its own line: Fraunces, weight 500, 64px desktop and 56px mobile, line height 1.0, color ink (#171512), tabular and lining figures on. Sample rendering:

   78

2. The band word, 4px below the numeral: label token, all caps, letter spacing 0.09em, colored by band. For a value of 78 the band is High, so the color is confidence-high (#205B35). Sample rendering: "HIGH"
3. The explanation line, 8px below the band: caption, ink-secondary (#57534B), sentence case, one line where possible. Sample rendering: "Strong agreement across 11 sources, one unresolved dissent."

Rules that fix every case:

- The numeral is an integer from 0 to 100. No percent sign, no decimal point, no "/100", no plus or minus. The word Confidence appears only in the section label, never repeated next to the numeral.
- Band thresholds: 70 to 100 is High (confidence-high #205B35), 40 to 69 is Moderate (band word "MODERATE", color confidence-mid #8C5A00), 0 to 39 is Low (band word "LOW", color confidence-low #9E2B1E).
- In compact contexts (decision list meta lines, log summary), confidence is written as running text in this exact form: the word "Confidence", a space, the numeral in tabular figures, a space, then the band word in parentheses with title case. Sample rendering: "Confidence 78 (High)". The numeral in compact contexts is Inter, same size as the surrounding text, weight 600. Never write "78 percent confident", "78/100", or "Confidence: 78 percent" anywhere.
- Criteria scores use the same integer, no percent sign, tabular Inter form from 5.6a. Sample row rendering: criterion name "Total cost", score "82", bar filled to 82 percent width in confidence-high (#205B35).

### 10.3 A Citation

Inline presentation inside a claim sentence. Sample rendering as it appears in body text:

The 14 inch model starts at $1,199 at three of the four retailers checked.3

Anatomy of that sample:

- Claim text: body-1 Inter, ink (#171512). The price uses tabular numerals.
- The marker "3" sits immediately after the period, superscript, Inter weight 600, 10px, raised 6px, color accent (#9E2B1E). No brackets, no parentheses, no space before it.
- If the sentence continues after a mid sentence claim, there is a 2px space after the marker before the next word.

Expanded presentation, the popover from 5.5, for that same marker:

- Header strip: accent-tint (#F8ECE9) background, label-small accent text: "SOURCE 3"
- Title line: Inter 14px weight 600, ink: "MacBook Pro 14 inch, pricing and configurations"
- Quoted passage: caption, ink, in quotation marks: "The 14 inch MacBook Pro starts at $1,199 with the M4 chip and 16 GB of unified memory."
- Source line: publisher in caption ink, domain in mono-2 ink-secondary, date in caption ink-secondary, in this order on one wrapping line: "Apple Newsroom, apple.com, Accessed October 20, 2026"
- Footer link: "Open source" in 13px Inter weight 500 accent (#9E2B1E) with the arrow up right icon at 12px, 4px gap after the text.

Sources list presentation for the same source, at the foot of the report:

- Entry line: index "3." in Inter weight 600 ink, then the title as a link (ink at rest, hairline-strong underline offset 3px, accent (#9E2B1E) on hover), then a comma, then the domain in mono-2 ink-secondary, then a comma, then "October 20, 2026" in caption ink-secondary. Sample rendering:

  3. MacBook Pro 14 inch, pricing and configurations, apple.com, October 20, 2026

Rules: citation numerals are assigned in order of first appearance in the report and never restart per section. A source cited twice keeps its original numeral everywhere. A claim may carry at most 3 citation numerals. The Sources list is in numeral order, which is therefore also first appearance order.

---

## Appendix: Implementation Checklist

- Fonts loaded: Fraunces (400, 500, 600, italic), Inter (400, 500, 600), IBM Plex Mono (400, 500), with the fallback stacks in 2.1 declared on every element.
- All colors referenced by token name in code, tokens set to the exact hex values in 3.1. The hover token for the primary button is #2A2723.
- Radius audit: every component is 2px except tags at 999px and square agent markers and score bars at 0.
- Shadow audit: shadows exist only on the report card and the citation popover, at the exact values in 4.3.
- Motion audit: durations limited to 120ms, 200ms, 320ms, 400ms, and the 1200ms status pulse. One easing curve. Reduced motion implemented.
- Icon audit: only the permitted Lucide list in 7.2, inline SVG, 1.5px stroke, squared caps. Zero emoji in the rendered UI.
- Report structure audit: sections in the order in 5.6, "What Would Change This" present, confidence presented exactly as in 10.2, citations exactly as in 10.3.

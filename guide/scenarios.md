# Scenario catalog

Each entry: when it fits, why text is not enough, what the product must already have, and when to say no.
Scores are a starting point from research in December 2026 (irreplaceable / how often / easy to build, out of 5). Adjust them to the product in front of you.

## 1. Review many changes, decide each one (5/5/5)

- **Moment:** "The agent proposes 40 fixes. I accept 31, edit 4 and reject 5."
- **Text fails:** exceptions have to be dictated row by row, and "approve all" hides mistakes.
- **Needs:** a list of proposed changes with before and after, and a write. Check its shape early: real APIs rarely take mixed decisions in one request.
- **Say no when:** there are fewer than about five items, or one rule covers them all.
- **Seen in:** translations, moderation, data clean-up, access reviews, dependency updates, eval labelling.

## 2. Set a threshold against real data (5/3/4)

- **Moment:** "Rate-limit this endpoint." The right number depends on the shape of the traffic.
- **Text fails:** the user has to see where normal ends and abuse begins, and try several lines.
- **Needs:** a distribution or per-group numbers, and a writable limit.
- **Say no when:** the user already knows the number, or the product already suggests one and users accept it.
- **Seen in:** rate limits, fraud and firewall rules, alerts, budgets, spam scores.

## 3. Settings that move each other (4/3/5)

- **Moment:** "It's slow. Should I pay for more memory?"
- **Text fails:** each what-if costs a full round trip, and side effects on cost, speed or risk get lost.
- **Needs:** two or more writable settings and a way to compute the outcome. A dry-run endpoint is best. A search that accepts trial settings is as good. A formula the product team confirms, or a published price, also works.
- **Say no when:** the outcome cannot be computed. A form without consequences is worse than text.
- **Seen in:** compute sizing, plans and seats, proration, retention periods, autoscaling, search ranking.

## 4. Point at the chart (4/5/5)

- **Moment:** after a deploy: "what happened here?"
- **Text fails:** trends, spikes and correlation are visual, and "around 14:20" is a poor way to point.
- **Needs:** time-series data or an existing dashboard.
- **Say no when:** the question has a one-number answer. Plain charts are already common, so the value is handing the selected range to the agent.
- **Seen in:** latency, errors, usage, revenue, funnels, experiment metrics.

## 5. Arrange things under a limit (4/4/4)

- **Moment:** "Re-plan the sprint, but we only have 12 points."
- **Text fails:** relative order across many items is tedious to describe, and the overflow is invisible.
- **Needs:** items with a lane or rank, ideally a size, and a write for the order.
- **Say no when:** one item moves. "Move ABC-12 to Done" is better as text. A board without a limit or consequence is weak.
- **Seen in:** sprints, rule priority, rollout stages, on-call, content calendars.

## 6. Choose between visuals (5/4/4)

- **Moment:** "Give me three versions of the banner."
- **Text fails:** looks cannot be judged from a description.
- **Needs:** real components, templates or generated images, and a field that stores the choice.
- **Say no when:** one screenshot settles it.
- **Seen in:** themes, email and page templates, widgets, ad creative.

## 7. Confirm something that cannot be undone (5/4/4)

- **Moment:** the agent wants to refund, publish, delete or send.
- **Text fails:** the user approves a summary written by the model, not the real record.
- **Needs:** a read for the real facts and one write.
- **Say no when:** the action is cheap to reverse, or the company already has its own approval page. For money or deletion, keep a signed-in approval page on the product's side too.
- **Seen in:** publishes, production changes, bulk sends, the next stage of a rollout.

## 8. Check a graph, plan or flow before accepting it (4/4/3)

- **Moment:** the agent built a 15-step workflow, or a plan that touches 80 resources.
- **Text fails:** branches, blast radius and the one dangerous item hide in long output.
- **Needs:** the graph or plan as JSON.
- **Say no when:** it is linear and short.
- **Cost:** drawing a graph takes a library, so say this costs more. **Seen in:** automations, infrastructure plans, permissions, schemas.

## Leave these to plain MCP

- Look up a number, status or record
- Change one known value: a DNS record, an environment variable, a flag switched on or off
- Create a single record from a clear instruction
- Fix code from an error: the agent is the reader
- Write a config, query or copy: the editor's diff is already the review
- **Enter a secret, card number or password.** MCP requires a separate web page for this. Never recommend a view for it.

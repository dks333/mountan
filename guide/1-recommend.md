# Step 1: recommend

Find the few moments where text fails, prove them from the product's own code or API, and say no to the rest. One to three apps. None is a valid answer.

## Learn the product

Read its README first. A fork or community edition can lack half of what the product's website shows. If you have no repository, use its API spec or public docs. Many companies publish the spec on GitHub.

Settle one question: **who makes this decision, and are they in a coding tool?** Ask it per app, not per product. Developers, data and platform teams are. Support agents, marketers and restaurant staff are not, even when their product has a good API. If nobody is, say so and stop.

Then list **what already ships**. Look for the product's own MCP server and any MCP Apps, in its docs, changelog and experimental branches. The obvious app is often taken. Look at what the user still has to finish on the website after it. A view belongs to a tool of that server. Without a server, the product needs one first, so say so.

## Look for leads

Search the product's MCP tools, OpenAPI or GraphQL files, routes and screens for names such as limit, threshold, preview, simulate, estimate, approve, bulk, schedule, usage and rollout. A match is a place to look, never evidence.

Then look for needs the team has already named: calculators, simulators, troubleshooters, bulk or "are you sure" dialogs, and example prompts in their docs. A clumsy dialog for changing many items is often the best lead in the product.

## Keep only what passes

Match each lead to `scenarios.md`, then ask, in this order:

1. **Moment:** what would the user type in the coding tool? It should plausibly come up at least monthly. Nothing you can read proves how often, so mark this as inferred.
2. **Text fails:** write the three-line chat answer. If it works, drop the lead. If the user can name the number or the stages, it works.
3. **Data exists:** an MCP tool or an endpoint returns what the view shows, or the product's own code computes it.
4. **It ends in the tool:** the user can finish there. Handing a selection back to the agent counts. So does submitting a draft that a colleague approves elsewhere, if the view says so.

Failing 1 or 2 drops it. Failing 3 or 4 when one endpoint would fix it makes it "Blocked by one endpoint".

## Open the calls

For what is left, open the source or spec and note the call that loads, the call that writes, and the permission. Then check what often breaks a plan.

**Previews.** It must accept the _proposed_ change.

- "Simulate" may test only what is already saved. "Validate" may check only the format.
- An ordinary search or query that accepts settings is a preview. Check that it accepts the exact setting you want to change.

**Writes.** Say which shape it is, because it decides how much there is to build:

- one request for the whole change: simplest
- one value for many items: one request per decision
- one request per item, or two different endpoints: decide what the user sees if the second one fails
- does success mean it worked? GraphQL answers 200 with errors inside, and some bulk calls skip items silently

**Limits.**

- The call is private to the web app, or needs a paid plan. A chart on the website may have no API at all.
- A list gives pages but no total, so "how many people get this" cannot be shown.
- The change causes downtime, or cannot be repeated for hours. The view must say so before the button. Look for one permanent option inside an otherwise reversible action.
- The write waits for a person's approval, or the company has its own approval page. Leave that in place. A view must never approve with the agent's own token.
- Only web app code shows the call, because the server code is not in the checkout. Count the data as existing, and mark it "confirm with the backend team".
- It works only in one edition or for one version of the object. Say which, and put an app that every user can have first.

## Answer

Under about 350 words, not counting the evidence, in the user's language:

> **Start with: [name]**
> **When:** "[what the user types]"
> **They see and do:** [one or two sentences]
> **Why not text:** [the specific reason]
> **Built on:** [the load and write calls]
> **Missing:** [what the product must add, or "nothing"]
>
> **Then:** [up to two more, same shape, shorter]
>
> **Blocked by one endpoint:** [at most one, with the exact endpoint. Leave out if none]
>
> **Leave as plain MCP:** [two to four, each with a reason. Include views the product already ships]

Put first the app that is strong _and_ can be built with what exists. A better idea that needs new endpoints comes second.

After it, an "Evidence" list: at most five lines per app, with paths and permissions, or the spec and docs links when there is no repository. Say what you could not check. Never state usage or demand you have not seen, and never make up a formula or a price. End by asking which one to build.

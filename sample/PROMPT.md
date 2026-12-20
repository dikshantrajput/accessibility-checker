I want to watch you improve a web page's accessibility score step by step, using the accessibility checker's `scan_page` tool. The pass mark is 90, but keep going until you reach 100 or only manual checks remain.

If you don't have a `scan_page` tool, stop and ask me to connect this MCP server (HTTP, no login): https://accessibility-checker-xi.vercel.app/api/mcp

1. Save the HTML at the end of this message exactly as it is, as `sunny-shades.html` in a new folder called `accessibility-demo`. Don't fix anything yet.
2. Scan it to get the baseline. If `scan_page` accepts `file`, give it the file's full path. Otherwise read the file and send its full contents as `html`. Before changing anything, tell me the score and list the issues, worst first.
3. Then work in rounds. In each round:
   - Fix only one issue, the worst one left, by editing the file. Fix every element it affects.
   - Scan the file again. Never guess or estimate a score.
   - Right after the scan, and before your next tool call, write one line as normal text, like this: `Round 2: 50 -> 65. Darkened the price text. Left: page language, cart link, headings.` I'm following along live, so don't keep these for the final message.
4. If a score doesn't go up, say so, find out why and try a different fix. Stop after 10 rounds.

Fix the real problem each time. Don't delete or hide content, don't add empty or meaningless labels, and keep the design as close to the original as you can.

When you finish, show a table with one row per round (round, change, score before, score after), then list what a person should still check by hand.

The page:

```html
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Sunny Shades</title>
  <style>
    body { margin: 0; font-family: Arial, sans-serif; color: #222222; background: #ffffff; }
    header, main, footer { max-width: 900px; margin: 0 auto; padding: 24px; }
    nav { display: flex; gap: 24px; align-items: center; }
    nav a { color: #1a4f8b; padding: 8px; }
    .products { display: flex; flex-wrap: wrap; gap: 24px; padding: 0; list-style: none; }
    .product { width: 240px; padding: 16px; border: 1px solid #dddddd; border-radius: 8px; }
    .price { color: #a8a8a8; }
    .buy { padding: 12px 20px; border: 0; border-radius: 6px; color: #ffffff; background: #1a4f8b; }
  </style>
</head>
<body>
  <header>
    <nav aria-label="Main">
      <a href="#products">Shop</a>
      <a href="#about">About</a>
      <a href="#cart"><svg width="24" height="24" viewBox="0 0 24 24"><path d="M3 4h3l2 11h10l2-8H7" fill="none" stroke="#1a4f8b" stroke-width="2"/></svg></a>
    </nav>
  </header>
  <main>
    <h1>Sunglasses for every day</h1>
    <ul class="products" id="products">
      <li class="product">
        <img src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='90'%3E%3Ccircle cx='55' cy='45' r='32'/%3E%3Ccircle cx='145' cy='45' r='32'/%3E%3Cpath d='M80 40h40' stroke='black' stroke-width='6'/%3E%3C/svg%3E" width="200" height="90">
        <h4>Round, black frame</h4>
        <p class="price">$40</p>
        <button class="buy">Add Round to cart</button>
      </li>
      <li class="product">
        <img src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='90'%3E%3Crect x='20' y='20' width='68' height='50' fill='brown'/%3E%3Crect x='112' y='20' width='68' height='50' fill='brown'/%3E%3Cpath d='M88 40h24' stroke='brown' stroke-width='6'/%3E%3C/svg%3E" width="200" height="90">
        <h4>Square, brown frame</h4>
        <p class="price">$55</p>
        <button class="buy">Add Square to cart</button>
      </li>
    </ul>
    <h2 id="about">About us</h2>
    <p>We make light, strong sunglasses for daily wear.</p>
  </main>
  <footer><p>Sunny Shades, 2026</p></footer>
</body>
</html>
```

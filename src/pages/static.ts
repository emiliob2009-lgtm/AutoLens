import type { Ctx } from '../lib/router';
import { bindSearch, searchBox } from '../lib/searchbox';
import { $ } from '../lib/util';

const PAGES: Record<string, string> = {
  methodology: `<h1>Methodology &amp; data sources</h1>
  <p>Every number on AutoLens comes from a named U.S. government source or from figures you type in. Where we don’t have a trustworthy source yet, the section says so instead of showing an estimate.</p>
  <h2>Sources</h2>
  <ul>
    <li><strong>Crash ratings, safety technology, complaint and investigation counts</strong> — <a href="https://www.nhtsa.gov/ratings" target="_blank" rel="noopener">NHTSA 5-Star Safety Ratings</a>. Refreshed daily.</li>
    <li><strong>Recalls</strong> — <a href="https://www.nhtsa.gov/recalls" target="_blank" rel="noopener">NHTSA recalls</a> by make, model and year. Refreshed every 6 hours. For one specific car, NHTSA’s VIN lookup is the definitive answer, and we link to it.</li>
    <li><strong>Fuel economy, EV range, powertrains, size class and annual fuel cost</strong> — the EPA’s <a href="https://www.fueleconomy.gov" target="_blank" rel="noopener">fueleconomy.gov</a>. Refreshed daily.</li>
    <li><strong>Makes, models and VIN decoding</strong> — <a href="https://vpic.nhtsa.dot.gov/" target="_blank" rel="noopener">NHTSA vPIC</a>. VIN results are cached for 30 days and never stored with anything that identifies you.</li>
  </ul>
  <h2>How names are matched</h2>
  <p>The three agencies spell models differently — “F-150” at NHTSA is “F150 Pickup 4WD” at the EPA. We match a source’s model name when its first words, with punctuation removed, equal the model you picked. Each section names the source it came from.</p>
  <h2>Configurations, not trims</h2>
  <p>The EPA tests each engine, transmission and drivetrain combination, not each trim level. That’s why vehicle pages list “configurations”. Trim names and prices will arrive with a licensed data source.</p>
  <h2 id="fuel">Fuel and charging cost</h2>
  <p>Gas: miles per year × years ÷ EPA combined MPG × your gas price. Electric: miles × EPA kWh per 100 miles ÷ 100 × your electricity price. Plug-in hybrids are shown at their gasoline-only MPG, so charging at home will lower the real figure. The “fuel cost / year” tile is the EPA’s own estimate at 15,000 miles a year and its national average prices.</p>
  <h2 id="payment">Monthly payment</h2>
  <p>Standard loan amortization: payment = L × r ÷ (1 − (1 + r)<sup>−n</sup>), where L is the amount financed after your down payment, r is the APR ÷ 12 and n is the number of months. At 0% APR it is simply L ÷ n. Tax, title and dealer fees are not included.</p>
  <h2>What’s not here yet, and why</h2>
  <ul>
    <li><strong>Prices, market values, price history and depreciation</strong> need a licensed pricing provider.</li>
    <li><strong>Independent crash tests (IIHS)</strong> need a licence; until then we link to iihs.org.</li>
    <li><strong>Photos, reliability scores, dimensions and towing</strong> also need licensed data.</li>
    <li><strong>An overall “AutoLens Score”</strong> will wait until value and cost data exist, so it isn’t built on half the inputs.</li>
  </ul>
  <p class="mute">Government data can lag or contain errors. Always confirm equipment, history and recall status with the seller.</p>`,
  about: `<h1>About AutoLens</h1>
  <p>AutoLens answers three questions about any car, fast: is it safe, what does it cost to run, and are there problems I should know about. Type a car or paste a VIN and you get one page with crash ratings, recalls, fuel economy and specs.</p>
  <p>This first version uses only free public data from NHTSA and the EPA, so every figure can be traced to its source. Pricing, values and independent crash tests will be added once AutoLens licenses those data sets.</p>
  <p>AutoLens is independent and isn’t affiliated with NHTSA, the EPA or any carmaker or dealer.</p>`,
  privacy: `<h1>Privacy</h1>
  <p>AutoLens doesn’t have accounts, doesn’t set tracking cookies and doesn’t sell data.</p>
  <ul>
    <li><strong>Saved cars, your compare list, recent views and calculator inputs</strong> are kept in your own browser’s local storage. Clear your browser data to remove them.</li>
    <li><strong>Searches and VINs</strong> are sent to our server only to look them up with NHTSA and the EPA. We cache the government’s answers, not who asked.</li>
    <li><strong>Hosting</strong> is on Cloudflare, which keeps standard request logs for security and reliability.</li>
  </ul>`,
  terms: `<h1>Terms of use</h1>
  <p>AutoLens is provided as is, for information only. It isn’t professional, legal or financial advice.</p>
  <p>Data comes from U.S. government sources and may be incomplete, delayed or wrong. Calculations are estimates based on the numbers you enter. Before buying, selling or driving a vehicle, confirm safety, recall and equipment details with the manufacturer, a dealer or NHTSA.</p>
  <p>Don’t use AutoLens to scrape or resell government data in bulk — use the agencies’ own free APIs instead.</p>`,
};

export const staticPage = ({ params }: Ctx) => {
  $('#app')!.innerHTML = `<div class="wrap"><article class="prose">${PAGES[params[0]!] ?? ''}</article></div>`;
  const h = location.hash && document.getElementById(location.hash.slice(1));
  if (h) h.scrollIntoView();
};

export const notFoundPage = () => {
  $('#app')!.innerHTML = `<div class="wrap" style="padding:60px 0;display:grid;gap:16px;max-width:720px"><h1>We couldn’t find that page</h1>
  <p class="mute">The link may be old, or there’s a typo. Search for a car instead:</p>${searchBox()}<p><a class="btn" href="/">Go home</a></p></div>`;
  bindSearch();
};

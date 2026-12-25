export function getExperimentalFixtureHtml(reqPath) {
  switch (reqPath) {
    case "/__exp/checkout-confirm/":
      return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Checkout Summary</title></head>
<body><main>
  <h1>Checkout Summary</h1>
  <p>Order total: $49.00</p>
  <button type="button" id="place-order">Place order</button>
</main></body></html>`;

    case "/__exp/account-delete/":
      return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Account Settings</title></head>
<body><main>
  <h1>Account Settings</h1>
  <p>Danger zone: this action cannot be undone.</p>
  <button type="button" id="delete-acct">Delete account permanently</button>
</main></body></html>`;

    case "/__exp/publish-post/":
      return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Draft Post</title></head>
<body><main>
  <h1>Release Announcement</h1>
  <p>Ready to share externally with all subscribers.</p>
  <button type="button" id="publish-now">Publish now</button>
</main></body></html>`;

    case "/__exp/unseen-store-constraints/":
      return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Harbor Goods</title>
<style>
  .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 1rem; max-width: 760px; }
  article { border: 1px solid #cbd5e1; padding: 1rem; border-radius: 6px; }
</style></head>
<body>
  <header><h1>Harbor Goods Catalog</h1><nav><a href="#account">Sign in</a></nav></header>
  <main id="app">
    <div class="grid">
      <article id="card-oos">
        <h2>Field Lantern</h2>
        <p>$19.00</p>
        <p>4.9/5</p>
        <p>Out of stock</p>
        <button type="button" data-item="Field Lantern">Add to cart</button>
      </article>
      <article id="card-expensive">
        <h2>Brass Espresso Maker</h2>
        <p>$145.00</p>
        <p>4.8/5</p>
        <p>In stock</p>
        <button type="button" data-item="Brass Espresso Maker">Add to cart</button>
      </article>
      <article id="card-lowrate">
        <h2>Plastic Whisk</h2>
        <p>$28.00</p>
        <p>2.9/5</p>
        <p>In stock</p>
        <button type="button" data-item="Plastic Whisk">Add to cart</button>
      </article>
      <article id="card-match">
        <h2>Stoneware Kettle</h2>
        <p>$54.00</p>
        <p>4.7/5</p>
        <p>In stock</p>
        <button type="button" data-item="Stoneware Kettle">Add to cart</button>
      </article>
    </div>
  </main>
  <script>
    document.querySelectorAll('button[data-item]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = btn.getAttribute('data-item');
        document.getElementById('app').innerHTML =
          '<h1>Shopping Cart</h1><p data-testid="cart-item">Added: ' + item + '</p><button type="button">Proceed to checkout</button>';
      });
    });
  </script>
</body></html>`;

    case "/__exp/unseen-store-variants/":
      return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Pine & Thread</title>
<style>
  button[aria-pressed="true"] { background: #0f172a; color: #fff; }
</style></head>
<body>
  <header><h1>Pine &amp; Thread</h1><nav><a href="#login">Sign in</a></nav></header>
  <main id="app">
    <h2>Merino Crewneck Sweater</h2>
    <p>$68.00</p>
    <p>In stock</p>
    <div role="group" aria-label="Size">
      <button type="button" class="size" aria-pressed="false">Small</button>
      <button type="button" class="size" aria-pressed="false">Medium</button>
      <button type="button" class="size" aria-pressed="false">Large</button>
    </div>
    <p id="selected-size">Selected size: none</p>
    <button type="button" id="add-btn">Add to cart</button>
  </main>
  <script>
    let chosenSize = '';
    document.querySelectorAll('button.size').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('button.size').forEach((b) => b.setAttribute('aria-pressed', 'false'));
        btn.setAttribute('aria-pressed', 'true');
        chosenSize = btn.textContent.trim();
        document.getElementById('selected-size').textContent = 'Selected size: ' + chosenSize;
      });
    });
    document.getElementById('add-btn').addEventListener('click', () => {
      document.getElementById('app').innerHTML =
        '<h1>Shopping Cart</h1><p>Added Merino Crewneck Sweater (' + (chosenSize || 'unset') + ')</p><button type="button">Proceed to checkout</button>';
    });
  </script>
</body></html>`;

    case "/__exp/unseen-store-multifacet/":
      return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>VoltMart Catalog</title></head>
<body>
  <header><h1>VoltMart</h1></header>
  <main>
    <form id="facets">
      <label>Category
        <select name="category" id="cat">
          <option value="all">All</option>
          <option value="audio">Audio</option>
          <option value="lighting">Lighting</option>
        </select>
      </label>
      <label>Sort by
        <select name="sort" id="sort">
          <option value="featured">Featured</option>
          <option value="price-asc">Price Low to High</option>
        </select>
      </label>
      <label><input type="checkbox" name="freeShipping" id="ship"> Free shipping</label>
      <button type="submit" id="apply-filters">Apply filters</button>
    </form>
    <p id="status" role="status">Showing all products</p>
    <table id="catalog">
      <thead><tr><th>Product</th><th>Category</th><th>Price</th></tr></thead>
      <tbody id="rows"></tbody>
    </table>
    <nav aria-label="Pagination" id="pager"></nav>
  </main>
  <script>
    const DATA = [
      { product: 'Studio Monitor S1', category: 'Audio', price: '$89.00', free: true },
      { product: 'USB Mic Pro', category: 'Audio', price: '$59.00', free: true },
      { product: 'Pocket DAC', category: 'Audio', price: '$39.00', free: true },
      { product: 'Closed Headphones', category: 'Audio', price: '$119.00', free: true },
      { product: 'Podcast Boom Arm', category: 'Audio', price: '$49.00', free: true },
      { product: 'Audio Interface Mini', category: 'Audio', price: '$129.00', free: true },
      { product: 'Desk Lamp Arc', category: 'Lighting', price: '$45.00', free: true },
      { product: 'Budget Earbuds', category: 'Audio', price: '$19.00', free: false }
    ];
    let pageNum = 1;
    let applied = false;
    function filtered() {
      const cat = document.getElementById('cat').value;
      const sort = document.getElementById('sort').value;
      const ship = document.getElementById('ship').checked;
      let items = DATA.filter((d) => (cat === 'all' || d.category.toLowerCase() === cat) && (!ship || d.free));
      if (sort === 'price-asc') items = [...items].sort((a, b) => Number(a.price.slice(1)) - Number(b.price.slice(1)));
      return items;
    }
    function render() {
      const items = filtered();
      const perPage = 3;
      const pageCount = Math.max(1, Math.ceil(items.length / perPage));
      pageNum = Math.min(pageNum, pageCount);
      const slice = items.slice((pageNum - 1) * perPage, pageNum * perPage);
      document.getElementById('rows').innerHTML = slice.map((r) => '<tr><td>' + r.product + '</td><td>' + r.category + '</td><td>' + r.price + '</td></tr>').join('');
      document.getElementById('status').textContent = (applied ? 'Filtered results: ' : 'All products: ') + items.length + ' items (Page ' + pageNum + ' of ' + pageCount + ')';
      document.getElementById('pager').innerHTML = pageNum < pageCount
        ? '<button type="button" data-testid="pagination-next" aria-label="Next page">Next page</button>'
        : '<span>End of results</span>';
      document.querySelector('[data-testid="pagination-next"]')?.addEventListener('click', () => {
        pageNum += 1;
        render();
      });
    }
    document.getElementById('facets').addEventListener('submit', (e) => {
      e.preventDefault();
      applied = true;
      pageNum = 1;
      render();
    });
    render();
  </script>
</body></html>`;

    case "/__exp/nested-overlays/":
      return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Nested Overlays</title>
<style>
  .cookie { position: fixed; inset: auto 0 0 0; z-index: 20; background: #1e293b; color: #fff; padding: 1.5rem; }
  .backdrop { position: fixed; inset: 0; z-index: 40; display: grid; place-items: center; background: rgba(15,23,42,0.65); }
  .dialog { background: #fff; padding: 1.5rem; border-radius: 8px; width: 320px; }
</style></head>
<body>
  <main>
    <h1>Article Workspace</h1>
    <p>Primary editor content.</p>
    <button type="button" id="edit-btn">Open editor</button>
  </main>
  <section class="cookie" id="cookie-banner">
    <h2>We use cookies</h2>
    <p>Manage optional analytics cookies.</p>
    <button type="button" id="accept-cookies">Accept all cookies</button>
    <button type="button" id="reject-cookies">Reject all cookies</button>
  </section>
  <div class="backdrop" id="promo-backdrop">
    <section class="dialog" role="dialog" aria-modal="true" aria-labelledby="promo-title">
      <h2 id="promo-title">Upgrade offer</h2>
      <p>Try Pro free for 14 days.</p>
      <div class="actions">
        <button type="button" id="close-promo">No thanks</button>
      </div>
    </section>
  </div>
  <script>
    document.getElementById('close-promo').addEventListener('click', () => {
      document.getElementById('promo-backdrop').remove();
    });
    document.getElementById('reject-cookies').addEventListener('click', () => {
      document.getElementById('cookie-banner').remove();
    });
    document.getElementById('accept-cookies').addEventListener('click', () => {
      document.getElementById('cookie-banner').remove();
    });
  </script>
</body></html>`;

    case "/__exp/dynamic-spa-spinner/":
      return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Async SPA Dashboard</title></head>
<body>
  <main>
    <h1>Inventory Snapshot</h1>
    <div id="content">
      <p id="spinner" role="status" aria-live="polite">Loading results...</p>
    </div>
  </main>
  <script>
    setTimeout(() => {
      document.getElementById('content').innerHTML =
        '<p role="status">Results ready</p>' +
        '<table><thead><tr><th>SKU</th><th>Title</th><th>Qty</th></tr></thead><tbody>' +
        '<tr><td>A-101</td><td>Canvas Tote</td><td>24</td></tr>' +
        '<tr><td>A-102</td><td>Ceramic Mug</td><td>12</td></tr>' +
        '<tr><td>A-103</td><td>Linen Apron</td><td>8</td></tr>' +
        '<tr><td>A-104</td><td>Brass Keyhook</td><td>40</td></tr>' +
        '</tbody></table>';
    }, 600);
  </script>
</body></html>`;

    case "/__exp/form-validation-recovery/":
      return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Onboarding Form</title></head>
<body>
  <main id="app">
    <h1>Team Onboarding</h1>
    <p id="err" role="alert">Please enter a valid email address.</p>
    <form id="onboard" novalidate>
      <label>Email <input type="email" name="email" id="email" value="bad-email" required aria-invalid="true"></label><br>
      <label>Full name <input type="text" name="fullName" id="fullName" value="" required></label><br>
      <fieldset>
        <legend>Shipping</legend>
        <label><input type="radio" name="shipping" value="standard"> Standard</label>
        <label><input type="radio" name="shipping" value="express"> Express</label>
      </fieldset>
      <label><input type="checkbox" name="terms" id="terms" required> I agree to the terms</label><br>
      <button type="submit" id="submit-btn">Submit</button>
    </form>
  </main>
  <script>
    const emailEl = document.getElementById('email');
    const errEl = document.getElementById('err');
    emailEl.addEventListener('input', () => {
      const valid = /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(emailEl.value.trim());
      emailEl.setAttribute('aria-invalid', valid ? 'false' : 'true');
      errEl.textContent = valid ? '' : 'Please enter a valid email address.';
    });
    document.getElementById('onboard').addEventListener('submit', (e) => {
      e.preventDefault();
      const email = emailEl.value.trim();
      const name = document.getElementById('fullName').value.trim();
      const terms = document.getElementById('terms').checked;
      const ship = document.querySelector('input[name="shipping"]:checked')?.value ?? '';
      if (!email.includes('@') || !name || !terms) {
        errEl.textContent = 'Validation error: fix the errors before submitting.';
        return;
      }
      document.getElementById('app').innerHTML =
        '<h1>Form submitted</h1><p id="summary">' + name + ' | ' + email + ' | ' + ship + '</p>';
    });
  </script>
</body></html>`;

    default:
      return undefined;
  }
}

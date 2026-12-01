import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';
import { dirname, resolve } from 'node:path';
const pages = ['index.html','font-smooth/index.html','success.html','privacy.html','terms.html','refunds.html','rate.html'];
const context = vm.createContext({ URLSearchParams });
vm.runInContext(readFileSync('checkout-return.js','utf8'), context);
const parse = context.FontSmoothCheckout.parseCheckoutReturn;
const base = '?status=succeeded&payment_id=pay_test123';
const key = 'TEST-NOT-A-REAL-LICENSE-12345678';
test('only a current, unambiguous succeeded return can display a key', () => {
  const cases = [
    ['', 'missing'], ['?license_key='+key, 'unconfirmed'],
    ['?status=active&payment_id=pay_test123&license_key='+key, 'unconfirmed'],
    [base, 'missing-key'], [base+'&license_key='+key, 'key'],
    [base+'&license_key=short', 'missing-key'],
    [base+'&license_key='+key+','+key, 'missing-key'],
    [base+'&license_key=%3Cscript%3Ealert(1)%3C%2Fscript%3E', 'missing-key'],
    [base+'&status=failed&license_key='+key, 'unconfirmed'],
    [base+'&license_key='+key+'&license_key='+key, 'unconfirmed'],
    ['?status=succeeded&payment_id=invalid&license_key='+key, 'unconfirmed'],
    ['?status=pending&license_key='+key, 'pending'],
    ['?status=processing&license_key='+key, 'pending'],
    ['?status=failed&license_key='+key, 'incomplete'],
    ['?status=cancelled&license_key='+key, 'incomplete']
  ];
  for (const [query, expected] of cases) {
    const result = parse(query);
    assert.equal(result.state, expected, query);
    assert.equal(result.key, expected === 'key' ? key : '', query);
  }
});
test('identity, support, price and local resources are consistent', () => {
  for (const name of [...pages, 'README.md']) {
    const html = readFileSync(name, 'utf8');
    assert.ok(!html.includes('serviceamanuel@gmail.com'), name);
    assert.ok(!html.includes('$7.99'), name);
    assert.ok(html.includes('Amanuel Yohannes'), name);
    assert.ok(html.includes('productionszema@gmail.com'), name);
    if (!name.endsWith('.html')) continue;
    assert.equal((html.match(/<main\b/g)||[]).length, 1, name);
    for (const match of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
      const value = match[1].replaceAll('&amp;','&');
      if (/^(https?:|mailto:|#)/.test(value)) continue;
      assert.ok(existsSync(resolve(dirname(name), value.split(/[?#]/)[0])), name + ': ' + value);
    }
  }
});
test('the live product, quantity and redirect are unchanged', () => {
  const html = readFileSync('font-smooth/index.html','utf8');
  const href = html.match(/data-checkout href="([^"]+)"/)[1].replaceAll('&amp;','&');
  const url = new URL(href);
  assert.equal(url.origin, 'https://checkout.dodopayments.com');
  assert.equal(url.pathname, '/buy/pdt_0Nno8gkTr9QPA5THt1474');
  assert.equal(url.searchParams.get('quantity'), '1');
  assert.equal(url.searchParams.get('redirect_url'), 'https://zematools.github.io/success.html');
  assert.ok(html.includes('$5.99'));
});

test('studio homepage has brand metadata and all product destinations', () => {
  const html = readFileSync('index.html','utf8');
  assert.ok(html.includes('property="og:title" content="Zema Tools | Practical software for everyday work"'));
  assert.ok(html.includes('href="font-smooth/"'));
  assert.ok(html.includes('href="assortdock/"'));
  assert.ok(html.includes('href="https://zematools.github.io/runseta/"'));
  assert.ok(html.includes('In development'));
  assert.ok(!html.includes('Your web.<br>'));
  assert.ok(!html.includes('data-checkout'));
});

test('all public AssortDock contact addresses use the business inbox', () => {
  for (const name of ['assortdock/index.html','assortdock/privacy.html','assortdock/support.html','assortdock-license.html']) {
    const html = readFileSync(name,'utf8');
    assert.ok(html.includes('productionszema@gmail.com'), name);
    assert.ok(!html.includes('serviceamanuel@gmail.com'), name);
  }
});

test('published products have direct store links and AssortDock has a search fallback', () => {
  const root = readFileSync('index.html','utf8');
  const assort = readFileSync('assortdock/index.html','utf8');
  for (const url of ["https://apps.microsoft.com/detail/9PM5G944CXTD","https://apps.microsoft.com/detail/9pf3g01pwppg","https://addons.mozilla.org/firefox/addon/font-smooth/","https://microsoftedge.microsoft.com/addons/detail/font-smooth/cjlipbnnehajonaealcogpnlbedjneii","https://addons.opera.com/en/extensions/details/font-smooth/"]) assert.ok(root.includes('href="'+url+'"'), url);
  assert.equal((assort.match(/href="https:\/\/apps\.microsoft\.com\/detail\/9PM5G944CXTD"/g)||[]).length,2);
  assert.ok(assort.includes('search for <strong>AssortDock</strong>'));
  assert.ok(!assort.includes('Ask about the Windows download'));
});

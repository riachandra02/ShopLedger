'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function item(name, price, qty, hsn, gstRate) {
  return { name, price, qty, hsn, gstRate };
}

function calculate(orderId, items, coupon) {
  const order = { id: orderId, items, coupon };
  return {
    invoice: invoice.computeInvoiceFigures(order),
    checkout: pricing.computeTotals(items, coupon)
  };
}

test('CURRENT BEHAVIOUR: #1001 mixed 5% and 12% items without a coupon', () => {
  const items = [
    item('Rice', 640, 1, '1006', 5),
    item('Ghee', 450, 1, '0405', 12)
  ];
  const { invoice: figures, checkout } = calculate(1001, items, '');

  assert.deepEqual(figures, {
    subtotal: 1090,
    discount: 0,
    tax: 86,
    cgst: 43,
    sgst: 43,
    total: 1176,
    rows: [
      { name: 'Rice', sku: '-', hsn: '1006', qty: 1, price: 640, gstPercent: 5, line: 640, lineTax: 32 },
      { name: 'Ghee', sku: '-', hsn: '0405', qty: 1, price: 450, gstPercent: 12, line: 450, lineTax: 54 }
    ]
  });
  assert.deepEqual({ subtotal: checkout.subtotal, discount: checkout.discount, tax: checkout.tax, total: checkout.total },
    { subtotal: 1090, discount: 0, tax: 86, total: 1176 });
});

test('CURRENT BEHAVIOUR: #1007 resolves mixed HSN slabs when gstRate is absent', () => {
  const items = [
    item('Rice', 640, 1, '1006'),
    item('Ghee', 450, 1, '0405')
  ];
  const { invoice: figures, checkout } = calculate(1007, items, '');

  assert.deepEqual(figures, {
    subtotal: 1090,
    discount: 0,
    tax: 86,
    cgst: 43,
    sgst: 43,
    total: 1176,
    rows: [
      { name: 'Rice', sku: '-', hsn: '1006', qty: 1, price: 640, gstPercent: 5, line: 640, lineTax: 32 },
      { name: 'Ghee', sku: '-', hsn: '0405', qty: 1, price: 450, gstPercent: 12, line: 450, lineTax: 54 }
    ]
  });
  assert.deepEqual({ subtotal: checkout.subtotal, discount: checkout.discount, tax: checkout.tax, total: checkout.total },
    { subtotal: 1090, discount: 0, tax: 86, total: 1176 });
});

test('CURRENT BEHAVIOUR: #1002 SAVE10 uses the capped pre-tax checkout discount', () => {
  const items = [
    item('Rice', 640, 1, '1006', 5),
    item('Dal', 165, 1, '0713', 5)
  ];
  const { invoice: figures, checkout } = calculate(1002, items, 'SAVE10');

  assert.deepEqual(figures, {
    subtotal: 805,
    discount: 80.5,
    tax: 36.23,
    cgst: 18.12,
    sgst: 18.11,
    total: 760.73,
    rows: [
      { name: 'Rice', sku: '-', hsn: '1006', qty: 1, price: 640, gstPercent: 5, line: 640, lineTax: 28.8 },
      { name: 'Dal', sku: '-', hsn: '0713', qty: 1, price: 165, gstPercent: 5, line: 165, lineTax: 7.43 }
    ]
  });
  assert.deepEqual({ subtotal: checkout.subtotal, discount: checkout.discount, tax: checkout.tax, total: checkout.total },
    { subtotal: 805, discount: 80.5, tax: 36.23, total: 760.73 });
});

test('CURRENT BEHAVIOUR: #1004 SAVE10 applies the ₹150 cap before GST', () => {
  const items = [
    item('Rice', 1000, 1, '1006', 5),
    item('Ghee', 1240, 1, '0405', 12)
  ];
  const { invoice: figures, checkout } = calculate(1004, items, 'SAVE10');

  assert.deepEqual(figures, {
    subtotal: 2240,
    discount: 150,
    tax: 185.49,
    cgst: 92.75,
    sgst: 92.74,
    total: 2275.49,
    rows: [
      { name: 'Rice', sku: '-', hsn: '1006', qty: 1, price: 1000, gstPercent: 5, line: 1000, lineTax: 46.65 },
      { name: 'Ghee', sku: '-', hsn: '0405', qty: 1, price: 1240, gstPercent: 12, line: 1240, lineTax: 138.84 }
    ]
  });
  assert.deepEqual({ subtotal: checkout.subtotal, discount: checkout.discount, tax: checkout.tax, total: checkout.total },
    { subtotal: 2240, discount: 150, tax: 185.49, total: 2275.49 });
});

test('CURRENT BEHAVIOUR: #1008 all-18% items without a coupon', () => {
  const items = [
    item('Tea', 500, 1, '0902', 18),
    item('Coffee', 200, 1, '0901', 18)
  ];
  const { invoice: figures, checkout } = calculate(1008, items, '');

  assert.deepEqual(figures, {
    subtotal: 700,
    discount: 0,
    tax: 126,
    cgst: 63,
    sgst: 63,
    total: 826,
    rows: [
      { name: 'Tea', sku: '-', hsn: '0902', qty: 1, price: 500, gstPercent: 18, line: 500, lineTax: 90 },
      { name: 'Coffee', sku: '-', hsn: '0901', qty: 1, price: 200, gstPercent: 18, line: 200, lineTax: 36 }
    ]
  });
  assert.deepEqual({ subtotal: checkout.subtotal, discount: checkout.discount, tax: checkout.tax, total: checkout.total },
    { subtotal: 700, discount: 0, tax: 126, total: 826 });
});

test('CORRECT BEHAVIOUR: invoice breakdown matches checkout for all five orders', () => {
  const cases = [
    { id: 1001, coupon: '', items: [item('Rice', 640, 1, '1006', 5), item('Ghee', 450, 1, '0405', 12)] },
    { id: 1002, coupon: 'SAVE10', items: [item('Rice', 640, 1, '1006', 5), item('Dal', 165, 1, '0713', 5)] },
    { id: 1004, coupon: 'SAVE10', items: [item('Rice', 1000, 1, '1006', 5), item('Ghee', 1240, 1, '0405', 12)] },
    { id: 1007, coupon: '', items: [item('Rice', 640, 1, '1006'), item('Ghee', 450, 1, '0405')] },
    { id: 1008, coupon: '', items: [item('Tea', 500, 1, '0902', 18), item('Coffee', 200, 1, '0901', 18)] }
  ];

  cases.forEach(({ id, items, coupon }) => {
    const { invoice: figures, checkout } = calculate(id, items, coupon);
    assert.deepEqual({
      subtotal: figures.subtotal,
      discount: figures.discount,
      tax: figures.tax,
      cgst: figures.cgst,
      sgst: figures.sgst,
      total: figures.total
    }, {
      subtotal: checkout.subtotal,
      discount: checkout.discount,
      tax: checkout.tax,
      cgst: checkout.cgst,
      sgst: checkout.sgst,
      total: checkout.total
    }, `invoice totals for order #${id}`);
    assert.deepEqual(figures.rows.map(({ name, hsn, gstPercent, line, lineTax }) => ({ name, hsn, gstPercent, gross: line, tax: lineTax })),
      checkout.lines.map(({ name, hsn, gstPercent, gross, tax }) => ({ name, hsn, gstPercent, gross, tax })),
      `invoice line GST for order #${id}`);
  });
});

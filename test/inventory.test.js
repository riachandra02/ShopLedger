'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(id, name, stock, reserved) {
  return { id, name, stock, reserved };
}

function orderItem(id, name, qty) {
  return { id, sku: 'SKU-' + id, name, hsn: '1006', price: 10, qty };
}

test('CURRENT BEHAVIOUR: inventory.check allows qty 1 when sellable stock is 1', () => {
  const products = [product(1, 'A2 Gir Cow Ghee 500ml', 1, 0)];
  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 1 }]), { ok: true });
});

test('CURRENT BEHAVIOUR: inventory.check rejects qty 2 when sellable stock is 1', () => {
  const products = [product(1, 'A2 Gir Cow Ghee 500ml', 1, 0)];
  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 2 }]), {
    ok: false,
    msg: 'A2 Gir Cow Ghee 500ml is out of stock (1 sellable available)'
  });
});

test('CURRENT BEHAVIOUR: inventory.check accepts qty 0 when sellable stock is 1', () => {
  const products = [product(1, 'A2 Gir Cow Ghee 500ml', 1, 0)];
  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 0 }]), { ok: true });
});

test('CURRENT BEHAVIOUR: inventory.check allows qty 1 with stock 4 and reserved 3', () => {
  const products = [product(2, 'Byadgi Chilli Powder', 4, 3)];
  assert.deepEqual(inventory.check(products, [{ id: 2, qty: 1 }]), { ok: true });
});

test('CURRENT BEHAVIOUR: cancelling a pending order restores physical stock', () => {
  const db = {
    products: [product(3, 'Test Product', 10, 2)],
    orders: [{
      id: 1007,
      status: 'pending',
      paymentMode: 'cash',
      items: [orderItem(3, 'Test Product', 2)],
      total: 20
    }],
    customers: []
  };

  const before = { stock: db.products[0].stock, reserved: db.products[0].reserved };
  inventory.reserve(db.products, db.orders[0].items);
  const afterReserve = { stock: db.products[0].stock, reserved: db.products[0].reserved };
  const result = orders.cancel(db, 1007, 'Customer cancelled');
  const afterCancel = { stock: db.products[0].stock, reserved: db.products[0].reserved };

  assert.deepEqual(before, { stock: 10, reserved: 2 });
  assert.deepEqual(afterReserve, { stock: 8, reserved: 2 });
  assert.equal(result.ok, true);
  assert.equal(result.order.status, 'cancelled');
  assert.deepEqual(afterCancel, { stock: 10, reserved: 2 });
});

test('CORRECT BEHAVIOUR: inventory.check allows exactly sellable stock but rejects more', () => {
  const ghee = [product(1, 'A2 Gir Cow Ghee 500ml', 1, 0)];
  const chilli = [product(2, 'Byadgi Chilli Powder', 4, 3)];

  assert.deepEqual(inventory.check(ghee, [{ id: 1, qty: 1 }]), { ok: true });
  assert.deepEqual(inventory.check(ghee, [{ id: 1, qty: 2 }]), {
    ok: false,
    msg: 'A2 Gir Cow Ghee 500ml is out of stock (1 sellable available)'
  });
  assert.deepEqual(inventory.check(chilli, [{ id: 2, qty: 1 }]), { ok: true });
});

test('CORRECT BEHAVIOUR: cancelling a pending order restores stock exactly once', () => {
  const db = {
    products: [product(3, 'Test Product', 10, 2)],
    orders: [{
      id: 1007,
      status: 'pending',
      paymentMode: 'cash',
      items: [orderItem(3, 'Test Product', 2)],
      total: 20
    }],
    customers: []
  };

  inventory.reserve(db.products, db.orders[0].items);
  assert.deepEqual({ stock: db.products[0].stock, reserved: db.products[0].reserved }, { stock: 8, reserved: 2 });
  const firstCancel = orders.cancel(db, 1007, 'Customer cancelled');
  assert.equal(firstCancel.ok, true);
  assert.deepEqual({ stock: db.products[0].stock, reserved: db.products[0].reserved }, { stock: 10, reserved: 2 });

  const secondCancel = orders.cancel(db, 1007, 'Customer cancelled again');
  assert.equal(secondCancel.ok, false);
  assert.deepEqual({ stock: db.products[0].stock, reserved: db.products[0].reserved }, { stock: 10, reserved: 2 });
});

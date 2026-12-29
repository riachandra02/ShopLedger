'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function orderDb() {
  return {
    orders: [
      { id: 1008, date: '15/03/2022' },
      { id: 1004, date: '30/01/2022' },
      { id: 1001, date: '28/12/2021' }
    ]
  };
}

function customerDb() {
  return {
    customers: [{
      id: 7,
      name: 'Meera Joshi',
      openingBalance: 0,
      totalBilled: 2432.01,
      totalSettled: 1200,
      balance: 1232.01
    }],
    settlements: [],
    nextSettlementId: 501
  };
}

test('CURRENT BEHAVIOUR: orders.list sorts mixed stored dates newest first', () => {
  const result = orders.list(orderDb());
  assert.deepEqual(result.map((order) => order.id), [1008, 1004, 1001]);
});

test('CURRENT BEHAVIOUR: YYYY-MM-DD from and to filters use calendar dates', () => {
  const db = orderDb();
  assert.deepEqual(orders.list(db, { from: '2022-01-01' }).map((order) => order.id), [1008, 1004]);
  assert.deepEqual(orders.list(db, { to: '2022-02-01' }).map((order) => order.id), [1004, 1001]);
  assert.deepEqual(orders.list(db, { from: '2022-01-01', to: '2022-02-01' }).map((order) => order.id), [1004]);
});

test('CURRENT BEHAVIOUR: dates.normalizeDateKey converts ISO dates to DD/MM/YYYY', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey('15/03/2022'), '15/03/2022');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: numeric settlement 500 updates Meera balance correctly', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 7, 500, 'cash', 'Counter payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: string settlement "500" is converted before updating Meera', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 7, '500', 'cash', 'Counter payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: zero settlement is rejected without changing the customer', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 7, 0, 'cash', '');

  assert.deepEqual(result, { ok: false, error: 'Settlement amount must be greater than zero' });
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});

test('CURRENT BEHAVIOUR: negative settlement is rejected without changing the customer', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 7, -500, 'cash', '');

  assert.deepEqual(result, { ok: false, error: 'Settlement amount must be greater than zero' });
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});

test('CURRENT BEHAVIOUR: non-numeric settlement is rejected without changing the customer', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 7, 'not-a-number', 'cash', '');

  assert.deepEqual(result, { ok: false, error: 'Settlement amount must be greater than zero' });
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});

test('CORRECT BEHAVIOUR: orders sort newest first and YYYY-MM-DD ranges include the right dates', () => {
  const db = orderDb();

  assert.deepEqual(orders.list(db).map((order) => order.id), [1008, 1004, 1001]);
  assert.deepEqual(orders.list(db, { from: '2022-01-01' }).map((order) => order.id), [1008, 1004]);
  assert.deepEqual(orders.list(db, { to: '2022-02-01' }).map((order) => order.id), [1004, 1001]);
  assert.deepEqual(orders.list(db, { from: '2022-01-01', to: '2022-02-01' }).map((order) => order.id), [1004]);
});

test('CORRECT BEHAVIOUR: string settlement "500" is converted before updating Meera', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 7, '500', 'cash', 'Counter payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CORRECT BEHAVIOUR: non-numeric settlement is rejected without changing the customer', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 7, 'not-a-number', 'cash', '');

  assert.deepEqual(result, { ok: false, error: 'Settlement amount must be greater than zero' });
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});

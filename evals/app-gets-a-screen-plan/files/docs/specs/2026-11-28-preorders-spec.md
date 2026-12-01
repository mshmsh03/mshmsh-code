# Bakery pre-orders: spec

Approved by the owner, 2026-11-28.

## Problem and users

Shereen Bakery in Sulaymani bakes to order for weekends and holidays. Orders come by phone and WhatsApp today, and some get lost. Customers want to order kleicha and cakes ahead and pick them up; staff want one list of what to bake and what is ready.

- **Customers** order from their Android phones, in Sorani Kurdish or Arabic, often on weak mobile data.
- **Staff:** two people at the counter share one Windows PC. Mornings are busy.

## Flows (with acceptance criteria)

1. As a customer, I browse the menu and choose items and quantities. Prices are in IQD; sold-out items are marked.
2. As a customer, I pick a pickup day and a time slot and confirm the order. A slot holds at most 10 orders; I get an order number.
3. As a customer, I see my order's status: received, baking, ready, picked up. I get a notification when it's ready.
4. As a customer, I can cancel an order until baking starts.
5. As staff, I see today's orders by pickup time and mark each one baking, ready or picked up.
6. As staff, I mark an item sold out for a day.

## Roles and permissions

Customers see only their own orders. Staff see all orders. Only the owner changes the menu and prices (not in v1: done directly in the database).

## Data

Items (names in Sorani, Arabic and English, price in whole dinars, a photo), pickup slots, orders and order lines.

## Quality targets

- Works on a four-year-old Android phone on 3G.
- The counter PC keeps working through short internet drops: status changes made while offline are sent when the connection is back.
- Sorani Kurdish first, Arabic second, both right to left.

## Constraints

No online payment: customers pay at pickup. One developer. Launch before Newroz (21 March).

## Not doing (v1)

Delivery, online payment, loyalty points, a menu editor.

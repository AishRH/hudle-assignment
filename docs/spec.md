# PlaySlot: sports venue booking

## Requirements
- Discover venues (name, sport, location, starting price), open a venue, see slots for a date
- Book an available slot with basic contact details; a booked slot cannot be booked again
- View own bookings and cancel an upcoming one
- Admin: add and edit venues and courts, manage slots, view bookings
- Responsive on desktop and mobile

## Design
- Venue -> Facility (court) -> Slot -> Booking; User with USER or ADMIN role
- Slots last one hour and start on the IST hour; timestamps are stored in UTC and shown in Asia/Kolkata
- A player can book up to four hours on one court at once; all are booked or none
- A slot copies the court's price when created; a booking copies the slot's price
- Availability is computed from blocked flag, start time and confirmed bookings
- Booking locks the slot row, rechecks and inserts; a partial unique index backs it; the loser gets 409
- Cancel and admin block take the same lock; booking history is never deleted
- JWT in an HttpOnly, SameSite=Lax cookie; browsing is public, booking needs login
- One container: Express serves the React build and /api

## Tests
Through the HTTP API on real Postgres: ten users on one slot give one 201 and nine 409s; two courts
at once both succeed; cancelling frees the slot; past slots, others' bookings and non-admin actions
are rejected.

## Out of scope
Payments, caching, queues, microservices.

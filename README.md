# MediNest – Doctor Appointment Booking

A Node.js appointment-booking application with a responsive patient interface and REST API.

## Requirements
- Node.js 18 or later
- npm

## Run locally
```bash
npm install
npm start
```
Open http://localhost:3000 in your browser.

## Main features
- Patient details form with input validation
- Doctor/specialist selection
- Date and time-slot selection
- Appointment creation through the REST API
- Conflict handling for already-booked slots
- Appointment records view and refresh

## Project structure
- `server.js` – Node.js HTTP server and REST endpoints
- `public/` – browser interface, styles and client-side logic
- `data/appointments.json` – local appointment data

## Note
This version includes a refreshed MediNest visual theme. Review the source, test the API and UI, and adapt the implementation to your own understanding before submitting coursework.

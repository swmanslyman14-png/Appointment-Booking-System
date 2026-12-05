# Frontend integration guide (Phase 3, section 2.4)

Everything the UI needs from the API. Base URL: `http://localhost:5000/api` (set `CORS_ORIGIN` in `.env`
to your frontend origin, default `http://localhost:5173`). Send `Authorization: Bearer <token>` on every
call except register/login. Keep the token in memory or `localStorage`; on any `401` clear it and go to login.

## Endpoints by actor

| Actor | Method and path | Body / result |
|---|---|---|
| Public | `POST /auth/register` | `{full_name, email, password}` -> 201 `{patient_id}` |
| Public | `POST /auth/login` | `{email, password}` -> `{token, role, name}` (role: Patient / Doctor / Administrator) |
| Any signed-in user | `GET /auth/me` | Current account profile: own name/email/role; doctors also receive specialty and bookable status. Internal account, patient and doctor IDs are not returned. |
| Any | `GET /specialties`, `GET /doctors?specialty_id=` | `{specialties}`, `{doctors}` |
| Patient | `GET /doctors/:id/slots` | `{doctor_id, slots:[{slot_id,start_time,end_time}]}` |
| Patient | `POST /bookings` `{slot_id}` -> 201; `GET /bookings/my`; `PATCH /bookings/:id/cancel` | |
| Doctor | `GET /doctor/schedule`, `GET /doctor/patients`, `POST /doctor/followups` `{patient_id, slot_id}` | |
| Admin | `POST/PUT/DELETE /admin/doctors[/:id]` | add `{full_name,email,password,specialty_id}`; update `{full_name?, specialty_id?}` |
| Admin | `POST /admin/slots` `{doctor_id,start_time,end_time}`; `PUT /admin/slots/:id` `{start_time,end_time}`; `DELETE /admin/slots/:id` | times are ISO 8601 **with offset** (`2030-01-01T10:00:00Z`) |
| Admin | `GET /admin/bookings` | all bookings with patient and doctor |

Errors always look like `{ "error": "CODE", "message": "...", "details": [{field, message}] }`.

## Error code -> what the user should see

| Status / code | UI behaviour |
|---|---|
| 400 `VALIDATION_ERROR` | show `details[].message` next to `details[].field` |
| 401 `INVALID_LOGIN` | "Email or password is incorrect" (login form) |
| 401 `UNAUTHORIZED` | session expired: clear token, redirect to login |
| 403 `FORBIDDEN` | "You do not have access", redirect to the role's home |
| 409 `SLOT_NOT_AVAILABLE` | "Someone just booked this slot": refresh the slot list |
| 409 `SLOT_OVERLAP`, `SLOT_HAS_ACTIVE_BOOKING`, `DOCTOR_HAS_BOOKINGS`, `EMAIL_EXISTS` | show `message` in a toast/banner |
| 429 `RATE_LIMITED` | "Too many attempts, try again later" |
| 500 / network failure | generic retry message |

## Required UI states (what the grader looks for)

1. Every list/page: **loading** indicator, **empty** state, **error** state with retry.
2. Every form: client-side validation mirroring the rules (password >= 8 chars with a letter and a digit),
   disabled submit while the request is in flight, server `details` shown per field.
3. Success/failure feedback after book, cancel, add/update/remove doctor and slot (toast or snackbar).
4. Role-based navigation: Patient, Doctor and Administrator each see only their own screens.
5. No hardcoded data: every list comes from the endpoints above. Seed demo accounts: `admin@clinic.test`,
   `dr.sara@clinic.test`, `patient@clinic.test` (passwords in `README.md`).
6. Display times in the user's local time zone (`new Date(start_time).toLocaleString()`).

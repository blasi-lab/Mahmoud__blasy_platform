# Portal data layer (applied to the database on 2026-12-25)

Everything below exists in project `jszwtpgpzuiuxzjqgecg` now. Nothing here changes any
existing table shape except the one nullable column noted. Wire the dashboards to it; do not
re-create it.

## 1. Adding a student without an email

```sql
rpc create_student(p_name text, p_phone text, p_group_id uuid) -> jsonb
```

Returns:

```json
{ "id": "...", "name": "...", "phone": "01...", "qr_code": "...",
  "group_id": "...", "group_name": "...", "price": 550 }
```

- Staff only (`is_staff()`): raises `إضافة الطلاب للسكرتارية والمدرس بس` otherwise.
- Empty name raises `اسم الطالب مطلوب`; unknown group raises `المجموعة غير موجودة`.
- It creates the auth user with an internal address `s.<12 hex>@students.local` and a random
  password, so the student cannot sign in until the teacher sets a password with the existing
  `reset_user_password` RPC. Never show or edit that internal address in the UI.
- The student is enrolled in the given group in the same call, with `registered_by = auth.uid()`.

UI: one form (name, phone, group) that replaces the current email-first flow. After it returns,
append the row to the table locally and refresh the group count. No email, no invite, no message.

## 2. Balance and due date per student

```sql
view student_balances
  student_id, group_id, group_name, price, enrolled_on, months,
  due_total, paid_total, balance, due_date
```

- `months` = whole months since enrollment, minimum 1.
- `due_total = price * months`, `paid_total` = sum of `payments.amount` where `status = 'paid'`.
- `balance = due_total - paid_total`, can be negative when the student paid ahead.
- `due_date` = `enrolled_on + months months`, i.e. the next payment date.

`security_invoker = true`, so table RLS applies: a student sees only their own rows, staff see
all. Verified: a student sees 1 row, the teacher sees 72.

UI: show `balance` with the currency from `settings.currency`. Positive balance reads as
`متأخرات` / negative as `مدفوع مقدماً`. Show `due_date` as `الاستحقاق`.

## 3. Group capacity, count, last session

```sql
view group_stats
  group_id, capacity, students, last_session
```

- `groups.capacity int null`, must be > 0 when set (new nullable column).
- `students` = enrollment count, `last_session` = newest `sessions.date` or null.

UI: `X من Y` for the count against capacity (never `X / Y`; the bidi run reverses in Arabic).
When `capacity` is null show only the count. Leave `capacity` editable in the group editor, blank
allowed.

## 4. Mark the whole group present

```sql
rpc mark_all_present(p_session_id uuid) -> int   -- rows written
```

Staff only; upserts `status = 'present'` for every student enrolled in the session's group and
returns how many rows were written. Unmarked exceptions are then edited one by one as today.

UI: a `الكل حاضر` button above the attendance sheet. Confirm nothing destructive: it only sets
`present`, it never clears an existing `absent` the secretary marked deliberately after pressing
it (pressing it again re-marks everyone present, so place it as the first action of the sheet).

## 5. Settings keys

`contact_phone` and `payment_note` now exist in `settings`, both empty strings. The settings
editor should render them next to `brand`, `currency`, `stages`, `tagline`.

## 6. Grants

`select` on both views granted to `authenticated`; both RPCs already `grant execute` to
`authenticated`. No new policies were added: the views inherit table RLS.

-- وقت الحصة: عمود واحد على sessions، اختياري.
-- من غيره الحصص بتتسجل بالتاريخ والموضوع بس، ومن غير ما نلمس أي بيانات موجودة.
alter table public.sessions add column if not exists start_time time;

-- بعد كده: المدرس يضيف الحصة بالتاريخ والوقت والموضوع من تاب الحضور،
-- والوقت يظهر في لوحة المدرس ولوحة الطالب ولوحة ولي الأمر.
select count(*) as sessions, count(start_time) as with_time from public.sessions;

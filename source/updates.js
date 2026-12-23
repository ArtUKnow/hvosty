// News and timetable rows share the same changes. Keep the MAI import intact.
const byStart = (a, b) =>
  a.date.localeCompare(b.date) || a.time.localeCompare(b.time);
const activeLesson = (l) => !l.replaced && !l.cancelled;
let timetable;

function streamChanges(classes) {
  const date = "2026-12-24";
  const changes = [];
  function add(subject, type, time, end, moved = false) {
    const before = classes.filter(
      (l) =>
        l.date === date && l.subject === subject && lessonKind(l.type) === type,
    );
    const lesson = { ...before[0], subject, date, time, end, type };
    const exact = before.some((l) => l.time === time && l.end === end);
    const kind = moved || (before.length && !exact) ? "move" : "info";
    const title = type === "ЛР" ? "Лабораторная работа" : type;
    changes.push({
      kind,
      before,
      after: [lesson],
      text: title + " с " + time + " до " + end + ".",
    });
  }
  add("Цифровое искусство и дизайн", "Экзамен", "10:30", "14:25");
  add(
    "Технологии параллельного программирования",
    "ЛР",
    "12:00",
    "16:00",
    true,
  );
  add("Информационный поиск", "ЛР", "18:00", "23:00");

  // The mock shift is relative to each group's own published exam date.
  const exams = classes.filter(
    (l) =>
      l.subject === "Численные методы" &&
      l.type === "Экзамен" &&
      l.date.startsWith("2027-01-"),
  );
  if (exams.length) {
    const first = exams[0];
    const before = exams.filter((l) => l.date === first.date);
    const newDate = shift(1, first.date);
    changes.push({
      kind: "move",
      before,
      after: before.map((l) => ({ ...l, date: newDate })),
      text: `Экзамен перенесли с ${fmt(first.date)} на ${fmt(newDate)}. Начало в ${first.time}.`,
    });
  }
  return changes;
}

function exampleChanges(classes, today) {
  const names = scheduleSubjects(classes);
  const subject = (i) => (names.length ? names[i % names.length] : subjects[i]);
  const horizon = shift(6, today);
  const next = classes.filter((l) => l.date >= today && l.date <= horizon);
  const cancelled = next[0] || {
    subject: subject(0),
    type: "ЛК",
    date: shift(1, today),
    time: "09:00",
    end: "10:30",
  };
  const once = next[1] || {
    subject: subject(1),
    type: "ПЗ",
    date: shift(2, today),
    time: "13:00",
    end: "14:30",
  };
  const later = once.time === "14:45" ? ["16:30", "18:00"] : ["14:45", "16:15"];
  const monday = shift(7, weekStart(today));
  const retake = shift(16, monday);
  const changes = [
    {
      kind: "cancel",
      before: [cancelled],
      after: [],
      text: `Пары в ${cancelled.time} не будет.`,
    },
    {
      kind: "move",
      before: [once],
      after: [{ ...once, time: later[0], end: later[1] }],
      text: `Только в этот день пара начнётся в ${later[0]} вместо ${once.time}.`,
    },
  ];
  const lecture = classes.find(
    (l) =>
      l.date >= monday &&
      l !== cancelled &&
      l !== once &&
      lessonKind(l.type) === "ЛК",
  );
  const weekly = lecture
    ? classes.filter(
        (l) =>
          l.date >= lecture.date &&
          l !== cancelled &&
          l !== once &&
          l.subject === lecture.subject &&
          l.type === lecture.type &&
          l.time === lecture.time &&
          new Date(l.date).getUTCDay() === new Date(lecture.date).getUTCDay(),
      )
    : Array.from({ length: 4 }, (_, i) => ({
        subject: subject(2),
        type: "ЛК",
        date: shift(2 + i * 7, monday),
        time: "09:00",
        end: "10:30",
      }));
  const newTime =
    weekly[0].time === "10:45" ? ["13:00", "14:30"] : ["10:45", "12:15"];
  changes.push({
    kind: "move",
    before: weekly,
    after: weekly.map((l) => ({ ...l, time: newTime[0], end: newTime[1] })),
    text: `Теперь лекции начинаются в ${newTime[0]} вместо ${weekly[0].time}.`,
  });
  changes.push({
    kind: "info",
    label: "Пересдачи",
    before: [],
    after: [retake, shift(7, retake)].map((date) => ({
      subject: subject(3),
      type: "Пересдача",
      date,
      time: "13:00",
      end: "14:30",
      room: "ГУК А-410",
    })),
    text: `Пересдачи ${fmt(retake)} и ${fmt(shift(7, retake))} в 13:00, ГУК А-410.`,
  });
  return changes;
}

function buildTimetable(profile, lessons, today = key()) {
  if (!profile?.group) return { lessons, news: [] };
  const classes = lessons
    .filter((l) => l.mai && !/воен|вуц|смотреть расписание/i.test(l.subject))
    .sort(byStart);
  const changes = isFourthYearEight(profile)
    ? streamChanges(classes)
    : exampleChanges(classes, today);
  const replaced = new Set(changes.flatMap((c) => c.before));
  const rows = lessons.filter((l) => !replaced.has(l));
  const news = changes.map(({ kind, label, before, after, text }, i) => {
    const event = after[0] || before[0];
    const cancelled = kind === "cancel";
    const rowId = cancelled ? event.id || `previous-${i}-0` : `update-${i}-0`;
    before.forEach((l, j) => {
      const target = after[j] || after[0];
      if (
        target &&
        l.date === target.date &&
        l.time === target.time &&
        l.end === target.end
      )
        return;
      rows.push({
        ...l,
        id: l.id || `previous-${i}-${j}`,
        mai: true,
        cancelled,
        replaced: !cancelled,
      });
    });
    after.forEach((l, j) =>
      rows.push({
        room: "—",
        teacher: "",
        ...l,
        id: `update-${i}-${j}`,
        mai: true,
        change: kind,
      }),
    );
    return {
      rowId,
      kind,
      label:
        label ||
        { cancel: "Отмена", move: "Перенос", info: "Информация" }[kind],
      date: event.date,
      time: event.time,
      subject: event.subject,
      lessonType: event.type,
      text,
    };
  });
  news.sort(
    (a, b) => Number(a.date < today) - Number(b.date < today) || byStart(a, b),
  );
  return { lessons: rows, news };
}

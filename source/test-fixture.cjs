// Test-only populated state. Normal browser sessions start with an empty planner.
module.exports = async function populate(page) {
  await page.waitForSelector("main:not([inert]) .home-grid");
  await page.evaluate(() => {
    function fresh() {
      const tasks = [
        [
          "Лабораторная № 6",
          0,
          0,
          "23:59",
          "Составить три SQL-запроса с JOIN, приложить скриншоты результата и собрать отчёт в PDF.",
        ],
        [
          "Задачи по интегралам",
          1,
          1,
          "14:00",
          "Решить задачи 12–18 из второго раздела. Проверить ответы подстановкой.",
        ],
        [
          "Прототип приложения",
          2,
          2,
          "18:00",
          "Собрать основной сценарий и проверить его на нескольких студентах.",
        ],
        [
          "Эссе про технологии",
          3,
          3,
          "20:00",
          "Написать 250 слов о том, как технологии меняют образование.",
        ],
        ["Практика по циклам", 4, -1, "22:00", ""],
        ["Отчёт по оптике", 5, -2, "21:00", ""],
        ["Конспект лекции", 6, -3, "16:00", ""],
      ].map(([title, i, n, time, note]) => ({
        id: id(),
        title,
        subject: subjects[i],
        date: shift(n),
        time,
        note,
        done: n < 0 ? shift(n) : null,
        moves: 0,
      }));
      const lessons = [];
      for (let n = -6; n <= 14; n++) {
        const k = shift(n),
          w = new Date(k + "T12:00").getDay();
        if ((w === 0 || w === 6) && n !== 0) continue;
        const seq = n === 0 ? [1, 0, 2, 3] : [w % 7, (w + 3) % 7, (w + 5) % 7];
        seq.forEach((s, i) =>
          lessons.push({
            id: id(),
            date: k,
            subject: subjects[s],
            time: ["09:00", "10:45", "13:00", "14:45"][i],
            end: ["10:30", "12:15", "14:30", "16:15"][i],
            type: ["Лекция", "Лабораторная", "Семинар", "Практика"][i],
            room: ["А-305", "Б-204", "В-412", "А-107"][i],
          }),
        );
      }
      for (const x of [...tasks, ...lessons]) x.example = true;
      return {
        tasks,
        lessons,
        pet: "cat",
        sound: false,
        opened: ["nerd", "cool"],
        demo: false,
      };
    }

    Object.assign(data, fresh());
    save();
    render();
  });
};

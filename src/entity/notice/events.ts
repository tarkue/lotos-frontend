export const events = {
  enrolled: "Зачисление на курс",
  rejected: "Отклонение заявки",
  material: "Новый материал",
  test: "Новый тест",
  result: "Результат теста",
  test_deadline: "Срок сдачи теста",
  homework: "Новое домашнее задание",
  homework_deadline: "Срок сдачи задания",
  review: "Проверка работы",
  grade: "Оценка",
  reply: "Ответ на комментарий",
  reaction: "Реакция на комментарий",
  session: "Новое занятие",
  rescheduled: "Перенос занятия",
  cancelled: "Отмена занятия",
  session_reminder: "Напоминание о занятии",
};
export type Kind = keyof typeof events;

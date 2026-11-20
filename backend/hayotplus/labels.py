"""Copy for the synthetic blood-pressure diary, keyed by interface locale."""

_copy = {
    "title": ("Дневник давления", "Qon bosimi kundaligi", "Қон босими кундалиги"),
    "demo": ("Демо · синтетические данные", "Demo · sun’iy ma’lumotlar", "Демо · сунъий маълумотлар"),
    "welcome": ("Попробуйте записать пример давления и посмотреть его в истории.",
                "Bosim namunasini yozib, tarixda ko‘rishingiz mumkin.",
                "Босим намунасини ёзиб, тарихда кўришингиз мумкин."),
    "start": ("Открыть демодневник", "Demo kundalikni ochish", "Демо кундаликни очиш"),
    "large": ("Крупный текст", "Yirik matn", "Йирик матн"),
    "language": ("Язык", "Til", "Тил"),
    "skip": ("К дневнику", "Kundalikka o‘tish", "Кундаликка ўтиш"),
    "air": ("Воздух в Ташкенте", "Toshkent havosi", "Тошкент ҳавоси"),
    "new": ("Добавить измерение", "O‘lchov qo‘shish", "Ўлчов қўшиш"),
    "hint": ("Введите вымышленные значения. Время записи — по Ташкенту.",
             "Sinov qiymatlarini kiriting. Yozuv vaqti Toshkent bo‘yicha.",
             "Синов қийматларини киритинг. Ёзув вақти Тошкент бўйича."),
    "sys": ("Верхнее, мм рт. ст.", "Yuqori, mm sim. ust.", "Юқори, мм сим. уст."),
    "dia": ("Нижнее, мм рт. ст.", "Quyi, mm sim. ust.", "Қуйи, мм сим. уст."),
    "pulse": ("Пульс, уд/мин", "Puls, urish/min", "Пульс, уриш/мин"),
    "save": ("Сохранить", "Saqlash", "Сақлаш"),
    "review": ("Проверьте значения. Если всё введено верно, подтвердите сохранение.",
               "Qiymatlarni tekshiring. To‘g‘ri bo‘lsa, saqlashni tasdiqlang.",
               "Қийматларни текширинг. Тўғри бўлса, сақлашни тасдиқланг."),
    "confirm": ("Подтвердить значения", "Qiymatlarni tasdiqlash", "Қийматларни тасдиқлаш"),
    "history": ("История давления", "Qon bosimi tarixi", "Қон босими тарихи"),
    "days": ("Период, дни", "Davr, kun", "Давр, кун"),
    "empty": ("За этот период записей пока нет.", "Bu davrda yozuvlar yo‘q.", "Бу даврда ёзувлар йўқ."),
    "source": ("Вручную", "Qo‘lda", "Қўлда"),
    "reported": ("Со слов пользователя", "Foydalanuvchi kiritgan", "Фойдаланувчи киритган"),
    "checked": ("Значения подтверждены повторно", "Qiymatlar qayta tasdiqlangan", "Қийматлар қайта тасдиқланган"),
    "saved": ("Измерение сохранено.", "O‘lchov saqlandi.", "Ўлчов сақланди."),
    "error": ("Не удалось выполнить запрос. Проверьте соединение и повторите.",
              "So‘rov bajarilmadi. Ulanishni tekshirib, qayta urining.",
              "Сўров бажарилмади. Уланишни текшириб, қайта урининг."),
    "more": ("Ещё записи", "Yana yozuvlar", "Яна ёзувлар"),
}

LABELS = {
    lang: {key: words[i] for key, words in _copy.items()}
    for i, lang in enumerate(("ru", "uz-Latn", "uz-Cyrl"))
}

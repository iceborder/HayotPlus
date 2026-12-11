// Order matches the language choices in the accessibility settings.
const descriptions = {
  '/': ['Воздух, погода и предупреждения для жителей Ташкента в HayotPlus.', 'Toshkent aholisi uchun havo sifati, ob-havo va ogohlantirishlar.', 'Тошкент аҳолиси учун ҳаво сифати, об-ҳаво ва огоҳлантиришлар.', 'Air quality, weather and alerts for Tashkent residents.'],
  '/today': ['Погода, воздух, осадки и УФ-индекс в Ташкенте на сегодня.', 'Bugun Toshkentda ob-havo, havo sifati, yog‘in va UV indeksi.', 'Бугун Тошкентда об-ҳаво, ҳаво сифати, ёғин ва УБ индекси.', 'Today’s weather, air quality, precipitation and UV index in Tashkent.'],
  '/air': ['Модельные оценки загрязнения воздуха и почасовые данные для Ташкента.', 'Toshkent uchun havoning ifloslanish baholari va soatlik model ma’lumotlari.', 'Тошкент учун ҳавонинг ифлосланиш баҳолари ва соатлик модель маълумотлари.', 'Modelled air pollution estimates and hourly data for Tashkent.'],
  '/geomagnetic': ['Предварительные значения планетарного индекса Kp за завершённые интервалы.', 'Tugallangan davrlar uchun sayyoraviy Kp indeksining dastlabki qiymatlari.', 'Тугалланган даврлар учун сайёравий Kp индексининг дастлабки қийматлари.', 'Preliminary planetary Kp readings for completed intervals.'],
  '/sos': ['Экстренная помощь: номер 112 и подготовка вызова с возможностью отмены.', 'Shoshilinch yordam: 112 raqami va qo‘ng‘iroqni bekor qilish imkoniyati.', 'Шошилинч ёрдам: 112 рақами ва қўнғироқни бекор қилиш имконияти.', 'Emergency help: the 112 number and how to prepare or cancel a call.'],
  '/alerts': ['Районные предупреждения и история уведомлений HayotPlus.', 'HayotPlus hududiy ogohlantirishlari va xabarnomalar tarixi.', 'HayotPlus ҳудудий огоҳлантиришлари ва хабарномалар тарихи.', 'District alerts and notification history in HayotPlus.'],
  '/air/sources': ['Источники данных о воздухе и пояснения к модельным оценкам.', 'Havo ma’lumotlari manbalari va model baholarining izohi.', 'Ҳаво маълумотлари манбалари ва модель баҳоларининг изоҳи.', 'Sources of air quality data and explanations of model estimates.'],
  '/accessibility': ['Выбор языка и размера текста для чтения HayotPlus.', 'HayotPlus tili va matn o‘lchamini tanlash.', 'HayotPlus тили ва матн ўлчамини танлаш.', 'Choose a language and text size for HayotPlus.'],
  '/help': ['Справка HayotPlus, настройки браузера и тренировка SOS.', 'HayotPlus yordami, brauzer sozlamalari va SOS mashqi.', 'HayotPlus ёрдами, браузер созламалари ва SOS машқи.', 'HayotPlus help, browser settings and SOS practice.'],
  '/login': ['Вход в аккаунт HayotPlus по номеру телефона и паролю.', 'Telefon raqami va parol bilan HayotPlus hisobiga kirish.', 'Телефон рақами ва парол билан HayotPlus ҳисобига кириш.', 'Sign in to your HayotPlus account with your phone number and password.'],
  '/register': ['Регистрация в HayotPlus с подтверждением номера через Telegram.', 'Telegram orqali telefon raqamini tasdiqlab HayotPlus hisobini ochish.', 'Telegram орқали телефон рақамини тасдиқлаб HayotPlus ҳисобини очиш.', 'Register for HayotPlus and confirm your phone number through Telegram.'],
};

export function pageDescription(path, locale) {
  const index = ['ru', 'uz-Latn', 'uz-Cyrl', 'en'].indexOf(locale);
  return descriptions[path]?.[Math.max(0, index)] ?? '';
}

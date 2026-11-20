# HayotPlus — полный извлечённый текст ТЗ v3.0

Источник: HayotPlus_Yagona_TZ_v3.0.pdf, 36 страниц. Текст извлечён автоматически; схемы и вёрстка остаются в исходном PDF. Это полный текст, не сокращённое резюме.

<PARSED TEXT FOR PAGE: 1 / 36>
TEXNIK TOPSHIRIQ · YAGONA VERSIYA



HayotPlus: sog‘liq, havo va xizmatlar
bitta AI platformada
Surunkali kasallik monitoringi, ob-havo va havo sifati bo‘yicha AI yordamchi (Havo AI
moduli), shifokorga onlayn yozilish, dorixona, oila va SOS xizmatlari

Versiya          3.0 (qoralama) — HayotPlus TZ v2.0 va HavoAI TZ v1.1 birlashtirildi
Sana             17.11.2026
Holati           MVP loyihalash va jamoa muhokamasi uchun; “taklif” va “taxmin” belgilari tasdiq kutadi
Turi             Startup: HealthTech · ClimateTech · AI
Bozor            O‘zbekiston, MVP — Toshkent shahri (taxmin)


Xulosa. HayotPlus odamning sog‘liq ko‘rsatkichlarini, atrofdagi havo va ob-havoni bitta vaqt chizig‘ida
kuzatadi. AI xavfni oldindan ko‘radi va oddiy tilda maslahat beradi, kerak bo‘lsa shifokor, dorixona yoki
112 ga ulaydi. Oila a’zolari ham jarayonda ishtirok etadi. Ma’lumot yig‘ish, prognoz, ogohlantirish va o‘z
aniqligini tekshirishni AI o‘zi bajaradi. Xavf chegaralari, bron, to‘lov va ommaviy xabarlar esa inson tasdig‘i
bilan amalga oshadi.



79                                              22                                 18                                   18
funksiya, 15 epikda                             AI funksiya                        xizmat, 5 guruhda                    boshlashdan oldingi feedback




                        Bugun                                         Ertaga                                      Indinga

  Harorat
  °C




  PM2.5
  µg/m³




  Shamol
  m/s


  AI xabari

                                  06:00         12:00         18:00            06:00     12:00       18:00                  06:00   12:00   18:00


        Bugun 06:30 · AI xabari                                                        Bugun 21:00 · AI xabari
        Ertalab havo juda zararli (PM2.5 140 gacha): bog‘chaga                         Kecha −2 °C va shamolsiz: isitish moslamasi va mo‘rini
        niqobda, sayr 14:00–16:00 da.                                                  tekshiring (is gazi).

        Ertaga 07:00 · AI xabari                                                       Ertaga 19:00 · AI xabari
        Shamol havoni tozalaydi: PM2.5 ≈ 30 — sayr va shamollatish                     Indinga ertalab ifloslanish qaytadi (PM2.5 ≈ 85, ±25%):
        uchun yaxshi kun.                                                              sezgirlar sayrni 12:00 dan keyinga.


   Namuna: Toshkentdagi noyabr kuniga o‘xshatib tuzilgan 72 soat — harorat (uzuq chiziq: his qilinadigan), PM2.5 (AQI ranglari,
   kulrang soya — prognoz ishonch oralig‘i), shamol. Qo‘ng‘iroqchalar — AI xabar yuboradigan paytlar.




HayotPlus · Yagona texnik topshiriq v3.0 (qoralama) · 17.11.2026                                                                                    1 / 36
<PARSED TEXT FOR PAGE: 2 / 36>
Mundarija
                                                                        13. Asosiy oqimlar, holatlar va xizmat qoidalari            17
Muqova va mundarija
                                                                        14. Funksiyalar ro‘yxati                                    19
1-qism. Loyiha oddiy tilda
                                                                        15. Arxitektura                                             22
1. Muammo                                                          3
                                                                        16. Ma’lumotlar modeli                                      22
2. Yechim: bitta platforma, to‘rt yo‘nalish                        3
                                                                        17. API (DRF, /api/v1/)                                     24
3. Qanday ishlaydi: besh qadam                                     4
                                                                        18. Nofunksional talablar                                   25
4. Foydalanuvchi oladigan xizmatlar                                4
                                                                        19. Biznes qoidalar                                         26
5. Bir kun misoli                                                  6
                                                                        20. Qabul mezonlari                                         27
6. AI nimani o‘zi qiladi, nimani inson tasdiqlaydi                 7
                                                                        21. KPI                                                     28
7. Boshlashdan oldin 18 ta feedback                                7
                                                                        22. Reja, biznes model va unit-ekonomika                    29
2-qism. Texnik talablar                                                 23. Xavflar                                                 30
8. Startup: bozor, qiymat, raqobat ustunligi va                    9    24. Ochiq savollar                                          31
bozorga chiqish
                                                                        25. Taxminlar                                               32
9. Foydalanuvchilar, rollar va ruxsatlar                           11
                                                                        Ilovalar
10. Ma’lumot turlari, manbalar va hamkorlar                        12
                                                                        Ilova A. HayotPlus v1.0 tahlili                             33
11. AI funksiyalar va AI xavfsizlik qatlami                        14
                                                                        Ilova B. Atamalar lug‘ati                                   34
12. Xavf modeli                                                    16
                                                                        Ilova C. Manbalar va versiyalar                             34


Hujjat haqida
      Tuzilishi. 1-qism loyihani oddiy tilda, ketma-ket tushuntiradi. 2-qism jamoa (dasturchi, QA, dizayner) uchun texnik
      talablarni beradi. Ilovalarda v1.0 tahlili, atamalar lug‘ati, manbalar va versiyalar tarixi bor.
      Manbalar ustuvorligi. Mijozning v1.0 TZ si → rasmiy va xalqaro manbalar (JSST, US EPA, vazirliklar) → provayderlar
      hujjatlari → yangiliklar. Manba kvadrat qavsda ko‘rsatilgan, masalan [S12] (Ilova C).
      Belgilar. “Taklif” — mahsulot egasi tasdig‘ini kutadi; “Taxmin” — tekshirilmagan farazlar (25-bo‘lim). Pul, huquq va klinik
      xavfsizlik qarorlari asoschilar, yurist yoki klinik maslahatchiga tegishli.
      ID lar. FB — feedback, D — ma’lumot turi, AI — AI funksiyasi, AI-G — AI xavfsizlik talabi, E/F — epik va funksiya, SR —
      xizmat qoidasi, BR — biznes qoida, NFR — nofunksional talab, AC — qabul mezoni, R — xavf, OQ — ochiq savol, AS — taxmin,
      S — manba.




HayotPlus · Yagona texnik topshiriq v3.0 (qoralama) · 17.11.2026                                                                2 / 36
<PARSED TEXT FOR PAGE: 3 / 36>
      1-qism. Loyiha oddiy tilda
      Muammo → yechim → qanday ishlaydi → xizmatlar → bir kun misoli → AI va inson → feedback.




1. Muammo
 1. Sog‘liq ko‘rsatkichlari tarqoq. Bosim, qand va puls daftarda yoki turli ilovalarda yoziladi; shifokor uzoq
      muddatli dinamikani ko‘rmaydi. O‘zbekistonda 1,5 mln katta yoshli odam diabet bilan yashaydi [S2],
      kattalarning 22% ida qon bosimi yuqori [S3].
 2. Havo va ob-havo xavfli bo‘lib qoladi. 2025-yil sentabrda Qizilqum changi tufayli havo sifati indeksi 556 ga
      chiqqan [S8]. 2026-yil iyulda Buxoroda 46,9 °C qayd etilgan [S11]. Is gazidan 2026-yilning 9 oyida 46 kishi
      halok bo‘lgan [S13].
 3. Ma’lumot hamma uchun bir xil. Uzhydromet havo ma’lumotini Telegram’da e’lon qiladi [S17], lekin “men va
      bolam uchun bugun nima qilish kerak?” degan savolga javob bermaydi.
 4. Yordam alohida joylarda. Shifokorga yozilish, dori qidirish va favqulodda qo‘ng‘iroq turli ilova va
      raqamlarda. Xavfli kunda odam ularni bitta joyda topishi kerak.
 5. Oila uzoqda. Farzandlar ota-onaning ahvolini masofadan bilishni xohlaydi, lekin buning qulay yo‘li yo‘q.




2. Yechim: bitta platforma, to‘rt yo‘nalish
   Sog‘liq monitoringi                               Havo AI moduli                       Tibbiy xizmatlar                  Oila va xavfsizlik
   Bosim, qand, puls va                              Ob-havo, PM2.5/PM10,                 Shifokorga onlayn                 G‘amxo‘rlik doirasi,
   simptomlar; kiritish                              chang, issiqlik, UV, is gazi         yozilish, onlayn                  eskalatsiya, SOS 112,
   kamera yoki ovoz bilan                            xavfi; 72 soatlik prognoz            konsultatsiya,                    tibbiy ID, is gazi
   10 soniyada; shaxsiy                              va shaxsiy maslahat.                 laboratoriya, dorixonada          xavfsizligi.
   me’yor va shifokor uchun                                                               dori qidirish, dori
   xulosa.                                                                                eslatmalari.



Muammo → yechim → natijani qanday o‘lchaymiz
 #     Muammo                                               Yechim (funksiya, AI)                               Natija o‘lchovi (taklif)

 1     Sog‘liq ko‘rsatkichlari tarqoq,                      Kamera va ovoz bilan kiritish (AI-06, AI-07),       Kiritish ≤ 10 s; haftalik nazoratdagi
       kiritish og‘ir                                       grafik va shaxsiy me’yor (AI-10)                    bemorlar o‘sishi

 2     Shifokor uzoq dinamikani                             Qabul oldi xulosa (AI-18), masofaviy                Shifokor tayyorgarlik vaqti −50%;
       ko‘rmaydi                                            monitoring (F-12.2)                                 xulosani ochish ≥ 60%

 3     Havo xavfi kech bilinadi                             72 soatlik tuzatilgan prognoz (AI-02),              Epizoddan ≥ 12 soat oldin
                                                            ogohlantirish (AI-14), vaqt oynasi (AI-15)          ogohlantirish; toifa aniqligi ≥ 70%

 4     Ma’lumot hamma uchun bir xil                         Xavf guruhi (AI-09), sezgirlik insayti (AI-11),     “Foydali” baho ≥ 70%
                                                            shaxsiy xulosa (AI-13)

 5     Issiqlik, chang va is gazi                           Issiqlik va chang ogohlantirishi, is gazi           Shaxsiy “Xavfli” ogohlantirish ≤ 5
       o‘limlari                                            eslatmasi, SOS 112                                  daqiqa; SOS 3 s da




HayotPlus · Yagona texnik topshiriq v3.0 (qoralama) · 17.11.2026                                                                                      3 / 36
<PARSED TEXT FOR PAGE: 4 / 36>
 #     Muammo                                               Yechim (funksiya, AI)                                   Natija o‘lchovi (taklif)

 6     Yordam tarqoq: shifokor,                             Xizmat yo‘naltiruvchisi (AI-17), onlayn yozilish,       Taklifdan bronga ≥ 15%; qabulgacha
       dorixona, laboratoriya                               dorixona qidiruvi                                       ≤ 2 kun

 7     Oila uzoqda, dori o‘tkazib                           G‘amxo‘rlik doirasi, eskalatsiya va rioya               Oila ulanishi ≥ 30%; dori rioyasi ≥
       yuboriladi                                           bashorati (AI-12)                                       80%

 8     AI ga ishonch yo‘q                                   AI xavfsizlik qatlami (AI-G1…G7), klinik                AI raqam xatolari 0; shikoyat < 0,5%
                                                            qoidalar, ochiq aniqlik sahifasi



Kim uchun
 Segment                                             Kim                                                Asosiy ehtiyoj

 P-1 · Bosim va qand nazorati                        50–70 yosh, gipertoniya yoki 2-tur diabet          Oddiy kiritish, katta shrift, aniq javob

 P-2 · G‘amxo‘r farzand                              25–45 yosh, ota-onadan uzoqda (xorijda             Ota-ona holatini masofadan ko‘rish; ko‘pincha
                                                     ham — taxmin)                                      to‘lovchi

 P-3 · Nafas sezgir va ota-ona                       Astma, allergiya, bolali oilalar                   Havo prognozi, xavfsiz vaqt, simptom × havo

 P-4 · Oilaviy shifokor va klinika                   30–100 surunkali bemor                             Xavf bo‘yicha saralangan ro‘yxat, qabul oldi
                                                                                                        xulosa, yangi bemorlar

 P-5 · Ochiq havoda ishlovchi                        Quruvchi, kuryer, haydovchi                        Issiqlik va chang bo‘yicha ish soatlari


   Taxmin: segmentlar gipoteza, Faza 0 dagi suhbatlar bilan tekshiriladi (OQ-02).




3. Qanday ishlaydi: besh qadam

  1                                       2                               3                             4                             5
  Ma’lumotni oladi                        Tekshiradi va                   Siz uchun xavfni              Aytadi va                     Xizmatga ulaydi
  Sog‘liq o‘lchovlari
                                          oldindan aytadi                 baholaydi                     ogohlantiradi                 Mutaxassisga
  (qo‘lda, kamera,                        Xato qiymatni qayta             Shaxsiy me’yor va             Ertalab qisqa xulosa;         yozilish, onlayn
  ovoz, soat), ob-havo,                   so‘raydi; 72 soatlik            xavf guruhini hisobga         xavf bo‘lsa — bitta           konsultatsiya,
  havo sifati va rasmiy                   havo prognozini                 oladi; chegaralarni           aniq xabar; oilaga            dorixona, 112 — bir
  ogohlantirishlar.                       tuzatadi.                       shifokor tasdiqlaydi.         ham.                          bosishda; bronni
                                                                                                                                      foydalanuvchi
     Masalan: Tonometr                      Masalan: “Ertaga                Masalan: Umumiy               Masalan: “Sayrni
                                            08:00 da PM2.5 ≈                — “O‘rtacha”,                 14:00–16:00 ga              tasdiqlaydi.
     surati; Uzhydromet
     stansiyasi                             85, ±25%”                       astma bilan —                 qoldiring”                    Masalan: “Pediatr,
                                                                            “Yuqori”                                                    16:00, 1,2 km —
                                                                                                                                        Tasdiqlash”




4. Foydalanuvchi oladigan xizmatlar
Ko‘k ramkali guruhlar HavoAI v1.1 dan qo‘shilgan. Bosqich: MVP — birinchi chiqish; 1.5, 2, 3 — keyingi bosqichlar.




HayotPlus · Yagona texnik topshiriq v3.0 (qoralama) · 17.11.2026                                                                                             4 / 36
<PARSED TEXT FOR PAGE: 5 / 36>
   Sog‘liq monitoringi                                                     Havo va ob-havo (Havo AI)
   Har kuni, surunkali kasallik bilan yashovchilar uchun                   Har kuni, hamma uchun

   O‘lchovlar va grafiklar                 MVP                             Ertalabki va kechki xulosa          MVP
   Bosim, puls, qand, harorat, vazn, SpO2; 7/30/90 kunlik                  Bugun va ertangi havo, harorat, eng toza vaqt — 600
   grafik va shaxsiy me’yor.                                               belgigacha.

   Kiritishsiz o‘lchov              1.5–2                                  Xavf ogohlantirishlari        MVP
   Tonometr ekranini suratga olish, ovoz bilan aytish, Apple               Chang, issiqlik, sovuq, UV, is gazi; kuniga ko‘pi bilan 3 ta
   Health / Health Connect.                                                (xavfli holatdan tashqari).


   Simptomlar kundaligi                   MVP                              Eng toza vaqt oynasi        MVP
   Simptom, og‘irlik 1–5; sog‘liq va havo bilan bitta vaqt                 Sayr, sport, shamollatish, qabulga yo‘lga chiqish uchun eng
   chizig‘ida.                                                             yaxshi vaqt.


   Shaxsiy insaytlar               2                                       Savol-javob va ovozli xulosa          2
   “PM2.5 yuqori kunlarda yo‘tal yozuvlaringiz ko‘p” —                     “Soat 17:00 da bolani bog‘ga olib chiqsam bo‘ladimi?”
   bog‘liqlik, sabab emas.




   Tibbiy xizmatlar                                                        Oila va xavfsizlik
   Alomat yoki xavf paydo bo‘lganda                                        Yaqinlar va favqulodda holatlar

   Shifokorga onlayn yozilish                      MVP                     G‘amxo‘rlik doirasi     2
   AI mutaxassislikni taklif qiladi; masofa, narx, til, bo‘sh vaqt;        Farzand ota-onaning ko‘rsatkichlarini ko‘radi; o‘tkazib
   eslatmalar.                                                             yuborilgan dori yoki yuqori bosimda eskalatsiya.


   Onlayn konsultatsiya                  2                                 SOS 112 va tibbiy ID        MVP / 2
   Havo juda yomon kunda uydan chiqmasdan: chat, keyin                     Bir bosishda 112 va joylashuvni oilaga yuborish; qulf
   video.                                                                  ekranida qon guruhi, allergiya.

   Laboratoriya va dorixona                    2                           Is gazi xavfsizligi    MVP
   Tahlilga yozilish; dori nomi bo‘yicha narx va mavjudlik                 Sovuq va shamolsiz kechada eslatma, tekshiruv ro‘yxati,
   (hamkorlar).                                                            104 va 1050.


   Dori eslatmalari va shifokor xulosasi                               2
   Qabul vaqtlari; shifokorga 30/90 kunlik manbali xulosa.




   Fuqaro va tashkilotlar
   Jamiyat, B2B va hamkorlar

   Ifloslanish haqida xabar                    2
   Barg yoki chiqindi yoqish: rasm va joyni Ekologiya
   qo‘mitasining rasmiy kanaliga yuborish.


   Maktab, bog‘cha, korxona tavsiyasi                              3
   Har kuni 07:00 gacha: jismoniy tarbiya ichkarida, ochiq
   havodagi ish soatlari.

   Himoya vositalari               3
   Niqob, havo tozalagich, CO detektor — “hamkor” belgisi
   bilan.




HayotPlus · Yagona texnik topshiriq v3.0 (qoralama) · 17.11.2026                                                                          5 / 36
<PARSED TEXT FOR PAGE: 6 / 36>
5. Bir kun misoli
Namuna: Dilnoza (Toshkent), o‘g‘li 6 yoshda va astmasi bor. Otasi Karim aka (68 yosh) gipertoniya bilan yashaydi va
Dilnozaning G‘amxo‘rlik doirasida.

    06:30                  Ertalabki xulosa. HayotPlus: “Ertalab havo juda zararli (PM2.5 140 gacha). Bog‘chaga niqobda
                           boring; sayrni 14:00–16:00 ga qoldiring.”

    08:05                  Otasining bosimi. Karim aka tonometrni suratga oladi; ilova 162/98 ni o‘qiydi, u tasdiqlaydi.
                           Qiymat shaxsiy me’yordan yuqori. Klinik qoida bo‘yicha Karim akaga “15 daqiqadan keyin qayta
                           o‘lchang” xabari, Dilnozaga esa G‘amxo‘rlik doirasi orqali xabar ketadi.

    08:25                  Qayta o‘lchov. Bosim 148/92. HayotPlus: “Bugun havo zararli, uzoq sayrdan saqlaning. Bosim
                           yuqoriligicha qolsa, shifokoringizga murojaat qiling.” Tashxis va dori aytilmaydi.

    09:10                  O‘g‘li yo‘tala boshladi. Dilnoza chatga yozadi. Ilova avval xavfli belgilarni so‘raydi: nafas olish
                           juda qiyinmi, lablar ko‘karganmi? Javob “yo‘q” — shoshilinch holat emas.

    09:12                  Xizmat taklifi. HayotPlus: “Pediatrga ko‘rsatish tavsiya etiladi. Bugun havo yomon — onlayn
                           konsultatsiya yoki uyga yaqin klinika.” Uchta bo‘sh vaqt ko‘rsatiladi.

    09:15                  Bron. Dilnoza “Pediatr, 16:00, 1,2 km” ni tanlab, “Tasdiqlash” ni bosadi. To‘lov va kalendar shu
                           ekranda.

    14:00                  Eslatma. “Qabulga 2 soat qoldi. Hozir havo kunning eng toza paytida — yo‘lga chiqish uchun
                           yaxshi vaqt.”

    16:40                  Qabuldan keyin. Shifokor retsept yozdi. Dilnoza dori nomini qidiradi — yaqin dorixonalar, narx va
                           mavjudlik ko‘rsatiladi. Dori eslatmalari qo‘shiladi.

    21:00                  Kechki xabar. “Kecha −2 °C va shamolsiz. Isitish moslamasi va mo‘rini tekshiring, xonani qisqa
                           shamollating: is gazi xavfi.” Karim akaga ham yuboriladi.

    07:00                  Ertasi kuni. Shamol havoni tozaladi (PM2.5 ≈ 30). Karim akaning haftalik bosim xulosasi
                           Dilnozaga keladi; qabulni baholash so‘raladi.


   Shu kunda ishlagan funksiyalar                                        AI nima qilmadi
         Xulosa va ogohlantirish (AI-13, AI-14), vaqt oynasi                 Tashxis qo‘ymadi, dori tanlamadi, doza aytmadi.
         (AI-15)                                                             Dilnoza tasdiqlamaguncha bron va to‘lov qilmadi.
         Kamera orqali o‘lchov (AI-06), shaxsiy me’yor (AI-                  Karim akaning bosimi haqida “sababi havo” demadi
         10), G‘amxo‘rlik doirasi (F-10.1)                                   — bog‘liqlikni faqat ehtimol sifatida ko‘rsatdi.
         Xavfli belgi tekshiruvi va xizmat taklifi (AI-17)
         Onlayn yozilish va to‘lov (F-8.3, F-13.1), qabul
         eslatmasi (F-8.4)
         Dorixonada qidirish (F-9.2), is gazi eslatmasi (F-5.4)




HayotPlus · Yagona texnik topshiriq v3.0 (qoralama) · 17.11.2026                                                                6 / 36
<PARSED TEXT FOR PAGE: 7 / 36>
6. AI nimani o‘zi qiladi, nimani inson tasdiqlaydi
   AI o‘zi qiladi                                                  Inson tasdiqlaydi                            AI hech qachon qilmaydi
         Ma’lumot yig‘adi, tekshiradi,                                Foydalanuvchi: bron, to‘lov,                  Tashxis qo‘ymaydi, dori yoki
         uzilsa zaxira manbaga o‘tadi.                                ma’lumot ulashish, AI o‘qigan                 doza tanlamaydi.
         Prognoz qiladi va o‘z aniqligini                             o‘lchov.                                      Sabab-oqibat da’vosini
         tekshiradi.                                                  Shifokor: AI tayyorlagan qabul                qilmaydi.
         O‘lchovni rasm yoki ovozdan                                  oldi xulosa.                                  Tasdiqsiz bron yoki to‘lov
         o‘qiydi (bemor tasdiqlaydi).                                 Operator: hammaga ketadigan                   qilmaydi.
         Shaxsiy xulosa va ogohlantirish                              ommaviy xabar.                                Rasmiy ogohlantirishni
         yozadi, qachon yuborishni hal                                Admin: yangi AI modelni ishga                 o‘zgartirmaydi.
         qiladi.                                                      tushirish.                                    Ma’lumotda yo‘q raqam
         Kerakli xizmatni taklif qiladi.                              Klinik maslahatchi: xavf                      yozmaydi.
         Rasmiy ogohlantirishni asl                                   chegaralari, qoidalar, simptom                “Xavfli” darajani o‘chirmaydi.
         matni bilan uzatadi.                                         → mutaxassis jadvali,
                                                                      shablonlar.



Avtonomiya darajalari
 Daraja                                   AI              Nimalar                                                               Kim nazorat qiladi
                                          ulushi

 A3 · To‘liq avtonom                      ~100%           Ma’lumot yig‘ish, tekshiruv, zaxira manba, prognoz, shaxsiy           Inson jurnalni ko‘radi
                                                          xulosa va ogohlantirish, xizmat taklifi, rasmiy ogohlantirishni
                                                          asl matni bilan uzatish

 A2 · Avtonom + kuzatuv                   ~70%            Modelni staging’da qayta o‘qitish, aniqlik tushsa avtomatik           Admin kunlik hisobot
                                                          qaytish, xabar vaqtini moslash                                        oladi

 A1 · Inson tasdig‘i bilan                ~35%            Bron, to‘lov, AI o‘qigan o‘lchov (foydalanuvchi); qabul oldi          Foydalanuvchi, shifokor,
                                                          xulosa (shifokor); ommaviy xabar (operator); modelni prodga           operator, admin
                                                          chiqarish (admin)

 A0 · Faqat inson                         0%              Xavf chegaralari va klinik qoidalar, simptom → mutaxassis             Klinik maslahatchi,
                                                          jadvali, rasmiy ogohlantirishni o‘zgartirish, matbuot bayonoti        mahsulot egasi




7. Boshlashdan oldin 18 ta feedback
Ishlab chiqishdan oldin qabul qilinishi kerak bo‘lgan qarorlar. O‘ng yuqorida — 2-qismdagi tegishli talab yoki savol.


   FB-01                                                                  8-bo‘lim      FB-02                                                     OQ-11
   Fokus: sog‘liq × havo × oila                                                         DMED raqib emas, integratsiya manbasi
   Bron va telemeditsina bozorida DMED va yirik o‘yinchilar                             DMED onlayn qabul, laboratoriya va telemeditsinani beradi
   bor. Asosiy qiymat — sog‘liq va havoni bog‘lash, oila va                             [S28]; 36 mln MED-ID bor [S6]. Kelishuv bilan ulaning.
   shaxsiy AI maslahat; xizmatlar — yordamchi.



   FB-03                                                              AI-06, AI-07      FB-04                                               DS-1, AC-08
   Kiritishni AI bilan yengillashtiring                                                 Bitta manbaga tayanmang
   Kamera, ovoz va Health Connect 3-bosqichda emas, 1.5–2-                              Har bir hudud uchun kamida 3 ta havo manbasi va
   bosqichda bo‘lsin; aks holda foydalanuvchi tashlab ketadi.                           avtomatik zaxira; 2023-yilda 28 kunlik uzilish bo‘lgan [S5].




HayotPlus · Yagona texnik topshiriq v3.0 (qoralama) · 17.11.2026                                                                                         7 / 36
<PARSED TEXT FOR PAGE: 8 / 36>
   FB-05                                                            R-04, OQ-10    FB-06                                                      OQ-09
   Litsenziyani birinchi haftada tekshiring                                        O‘z sensor tarmog‘ingizni qurmang
   WAQI ma’lumotini pullik ilovada ishlatib bo‘lmaydi [S24];                       Davlat barcha stansiyalarni Air Monitoring Uzbekistan
   Google Air Quality API O‘zbekistonni qamramaydi [S25].                          platformasiga ulamoqda [S16]. Hamkorlik arzonroq.


   FB-07                                                                  AI-02    FB-08                                              AI-G4, AC-12
   Asosiy texnologik ustunlik — prognozni tuzatish                                 LLM raqam o‘ylab topmasin
   CAMS global modeli ~45 km lik to‘rda ishlaydi [S23];                            Barcha raqamlar ma’lumotdan; validator mos kelmasa,
   stansiya bilan tuzatilgan mahalliy prognoz — sizning                            shablon matn ketadi.
   qiymatingiz.


   FB-09                                                                6-bo‘lim   FB-10                                                      BR-07
   AI avtonomiyasini darajalarga bo‘ling                                           Ogohlantirish charchog‘iga qarshi limit
   AI nimani o‘zi qiladi, nimani inson tasdiqlaydi — yozib                         Kunlik limit va sokin soatlar; “Xavfli” daraja va rasmiy
   qo‘ying va jurnalga oling.                                                      ogohlantirish limitdan tashqari.



   FB-11                                                           BR-16, OQ-08    FB-12                                               D-07…D-11
   Milliy indeks va JSST ni birga ko‘rsating                                       Faqat havo emas
   Milliy maslahat indeksi (yashil, sariq, qizil, jigarrang)                       Issiqlik, chang va is gazi — o‘lim va bog‘chalar yopilishining
   tasdiqlanmoqda [S15].                                                           real sabablari [S8, S11–S13].


   FB-13                                                                  F-7.2    FB-14                                                       F-3.7
   Telegram’dan boshlang                                                           Aniqlikni ochiq ko‘rsating
   Uzhydromet ma’lumot va niqob tavsiyalarini Telegram orqali                      “Kechagi prognozimiz qanchalik to‘g‘ri chiqdi” sahifasi
   e’lon qiladi [S17].                                                             ishonch beradi.


   FB-15                                                           OQ-11, OQ-12    FB-16                                                      F-11.1
   Tibbiy xizmatlarni hamkorlar orqali ulang                                       SOS — bu 112
   Klinikalar, DMED, ArzonApteka va Oson Apteka [S29, S30]                         112 yagona dispetcherlik xizmati butun mamlakatda
   bilan hamkorlik — noldan qurishdan tez va arzon.                                ishlaydi va tez yordam, FVV, IIV, gaz xizmatini birlashtiradi
                                                                                   [S27].


   FB-17                                                                 F-14.1    FB-18                                            OQ-03…OQ-06
   Ifloslanish xabari uchun rasmiy kanal tayyor                                    Huquqiy masalalarni Faza 0 da hal qiling
   Ekologiya qo‘mitasi xabarlarni EcoNazorat va Telegram bot                       Tibbiy ma’lumot joylashuvi, ovoz biometrikmi, telemeditsina
   orqali qabul qiladi va mukofot beradi [S31, S32].                               litsenziyasi, SaMD — ishlab chiqishdan oldin yurist xulosasi.




HayotPlus · Yagona texnik topshiriq v3.0 (qoralama) · 17.11.2026                                                                                    8 / 36
<PARSED TEXT FOR PAGE: 9 / 36>
      2-qism. Texnik talablar
      Jamoa uchun: kontekst, rollar, ma’lumot, AI, xavf modeli, oqimlar, funksiyalar, arxitektura, model,
      API, talablar, sinov, reja.




8. Startup: bozor, qiymat, raqobat ustunligi va bozorga chiqish
Bozor raqamlarda

   1,5 mln                                                         22%                                            ≈ 1/3
   kattalar (20–79) diabet bilan, 7,5% —                           kattalarda yuqori qon bosimi — JSST,           40–64 yoshda 10 yilda infarkt yoki insult

   IDF, 2024 [S2]                                                  2015 [S3]                                      xavfi yuqori — JSST [S4]


   143 µg/m³                                                       556                                            36 mln
   Toshkent PM2.5 sutkalik o‘rtacha, 2025-                         Qizilqum changi paytidagi AQI, 2025-yil        DMED dagi elektron tibbiy kartalar (MED-

   yil noyabr; JSST yillik tavsiyasi 5 [S7]                        sentabr [S8]                                   ID) [S6]



Raqobat xaritasi
 Yechim                                                                   Qabul            Telemed.          Monitoring      Havo    Sog‘liq × havo     Oila

 DMED (davlat, Uzinfocom) [S6, S28]                                            ✓               ✓              qisman          —              —            —

 hambi davo (Beeline) [S9]                                           ✓ DMED orqali             ✓                 —            —              —            —

 ShifoYo‘l [S10]                                                               ✓               —                 —            —              —            —

 AirUz, IQAir/Uzum, Air Tashkent [S18]                                         —               —                 —            ✓              —            —

 ArzonApteka, Oson Apteka [S29, S30]                                           —               —                 —            —              —            —

 HayotPlus v3.0                                                                ✓          ✓ 2-bosq.              ✓            ✓              ✓           ✓


   “✓” — ochiq manbada tasdiqlangan; “—” — ochiq manbada ko‘rsatilmagan (taxmin, AS-09). Davlat milliy havo platformasi va
   ilovasi ishlab chiqilmoqda [S19]. Xulosa: qabul va telemeditsinada DMED va hambi bilan to‘g‘ridan-to‘g‘ri raqobat qilmaslik;
   asosiy qiymat — sog‘liq × havo × oila va shaxsiy AI maslahat.


Qiymat taklifi va kim to‘laydi
 Segment                                              Og‘riq                                   Qiymat                                  Kim to‘laydi

 P-1 Bemor                                            Ko‘rsatkichlar tarqoq, kiritish          10 soniyada kiritish, shaxsiy           Bepul; Premium
                                                      og‘ir, “hammasi joyidami?”               me’yor, aniq maslahat, shifokorga       (ixtiyoriy)
                                                      degan javob yo‘q                         tayyor xulosa

 P-2 Farzand                                          Ota-ona uzoqda, ahvoli                   Masofadan ko‘rish, eskalatsiya,         Oila tarifi — asosiy
                                                      noma’lum                                 SOS, haftalik xulosa                    to‘lovchi (gipoteza)

 P-3 Ota-ona, sezgir odam                             Havo xavfini oldindan bilmaydi           Prognoz, vaqt oynasi, onlayn            Bepul — jalb qilish
                                                                                               konsultatsiya                           kanali

 P-4 Klinika, shifokor                                Bo‘sh slotlar, bemor dinamikasi          Yangi bemorlar, kamroq kelmay           Bron komissiyasi
                                                      ko‘rinmaydi                              qolish, qabul oldi xulosa               yoki SaaS




HayotPlus · Yagona texnik topshiriq v3.0 (qoralama) · 17.11.2026                                                                                          9 / 36
<PARSED TEXT FOR PAGE: 10 / 36>
 Segment                                              Og‘riq                                Qiymat                                   Kim to‘laydi

 B2B: maktab, bog‘cha, korxona                        Havo va issiqlikda qaror qabul        Har kuni 07:00 gacha aniq tavsiya        Obuna
                                                      qilish qiyin



Nega yutadi: raqobat ustunligi
  1. Ma’lumot ustunligi: sog‘liq va havo ma’lumoti birga to‘planadi; mahalliy tuzatilgan prognoz va shaxsiy sezgirlik modellari
      vaqt o‘tishi bilan aniqlashadi — raqobatchida bu juftlik yo‘q.
  2. Oila tarmoq effekti: har bir bemor 1–3 oila a’zosini olib keladi (gipoteza H3 bilan tekshiriladi).
  3. Kiritishsiz monitoring o‘zbek tilida: kamera va o‘zbekcha ovoz — keksalar uchun to‘siqni olib tashlaydi.
  4. Klinik ishonch: klinik maslahat kengashi, ochiq aniqlik sahifasi, xavfsiz AI qatlami.
  5. Hamkorlik strategiyasi: DMED, Uzhydromet, dorixonalar va klinikalar bilan raqobat emas, integratsiya — tezroq va
      arzonroq o‘sish.


Bozorga chiqish (go-to-market)
  1                                      2                             3                             4                           5
  Bepul havo xulosasi:                   Profilga aylantirish:         Monitoring va Oila tarifi:    Klinika hamkorlari:         B2B: maktab, bog‘cha,
  Telegram kanal va bot                  xavf guruhi, joylashuv,       “ota-onangizni                bron va qabul oldi          korxona, sug‘urta
  (arzon jalb, keng                      oila a’zolari                 masofadan kuzating”           xulosa; klinikalar
  auditoriya)                                                                                        bemorlarini taklif qiladi



Gipotezalarni tekshirish rejasi (Faza 0–1)
 ID       Gipoteza                                                     Tajriba                                   Muvaffaqiyat mezoni (taklif)

 H1       Odamlar havo bo‘yicha shaxsiy xulosani                       Telegram bot pilot: 4 hafta, 500          D7 ≥ 40%; xulosa ochilishi ≥ 35%
          har kuni o‘qiydi                                             foydalanuvchi

 H2       Kamera bilan kiritish monitoringni ushlab                    50 bemor, 4 hafta: qo‘lda va              Haftada ≥ 3 o‘lchov qilganlar ≥ 50%
          turadi                                                       kamera guruhlari

 H3       Farzandlar Oila tarifiga to‘laydi                            Tarif sahifasi va oldindan                Tashrif buyurganlarning ≥ 5% i
                                                                       buyurtma (fake door)                      buyurtma beradi

 H4       Klinikalar slotlarni ilovada yangilab                        3 klinika, 6 hafta                        Slotlarning ≥ 90% i dolzarb; kelmay
          turadi                                                                                                 qolish ≤ 10%

 H5       Shifokorlar qabul oldi xulosadan                             10 shifokor, 4 hafta                      ≥ 60% ochadi; “foydali” ≥ 70%
          foydalanadi

 H6       AI ogohlantirishlari foydali va                              MVP pilot                                 “Foydali” ≥ 70%; o‘chirib qo‘yish <
          charchatmaydi                                                                                          5%


   Mezon bajarilmasa — tegishli yo‘nalish qayta ko‘rib chiqiladi (masalan, H3 bajarilmasa, monetizatsiya B2B va klinikaga suriladi).
   Natijalar Faza 1 dan oldin asoschilar bilan ko‘rib chiqiladi.


   Huquqiy kontekst (yurist tasdig‘i kerak)
         “Shaxsiy ma’lumotlar to‘g‘risida”gi ZRU-547: sog‘liq ma’lumoti maxsus toifa; tibbiy sir 1996-yilgi sog‘liqni saqlash
         qonuni bilan himoyalanadi [S14].
         2026-yil mart o‘zgarishlari: majburiy mahalliy saqlash faqat biometrik, genetik va telekom abonent ma’lumotlariga
         qoldirildi; iyulda 49 ta “adekvat” davlat ro‘yxati tasdiqlandi [S13b].
         Natija: biometrik ma’lumot (ovoz namunasi) faqat qurilmada yoki O‘zbekistonda; tibbiy ma’lumot joylashuvi — OQ-03;
         telemeditsina litsenziyasi — OQ-06; tibbiy dasturiy ta’minot (SaMD) sifatida ro‘yxatdan o‘tish — OQ-05.




HayotPlus · Yagona texnik topshiriq v3.0 (qoralama) · 17.11.2026                                                                                     10 / 36
<PARSED TEXT FOR PAGE: 11 / 36>
9. Foydalanuvchilar, rollar va ruxsatlar
 Rol                                                      Nima oladi yoki qiladi

 Bemor / fuqaro                                           O‘lchov, simptom, xulosa, ogohlantirish, xizmatlar, SOS

 Sezgir guruh                                             Bir daraja oldin ogohlantirish (RM-1)

 G‘amxo‘r (oila a’zosi)                                   Bemor ruxsat bergan ko‘rsatkichlar, eskalatsiya, SOS signali

 Ochiq havoda ishlovchi                                   Issiqlik va chang uchun ish soatlari (RM-2)

 Shifokor                                                 Jadval, bronlar, konsultatsiya, AI qabul oldi xulosasini tasdiqlash, masofaviy monitoring

 Klinika admini                                           Slotlar, bron holatlari, kelmay qolganlar

 Hamkor (dorixona, laboratoriya)                          Mavjudlik, narx, buyurtma holati

 B2B tashkilot                                            Kunlik tavsiya paneli (AI-21)

 Operator                                                 Ommaviy xabarni tasdiqlash (A1)

 Klinik xavfsizlik mas’uli                                Klinik qoidalar, xavf chegaralari, simptom → mutaxassis jadvali, AI shablonlari (A0)

 Platforma admini / ML muhandis                           Rollar, moderatsiya, shifokor tasdiqlash, manbalar, modellar



Ruxsatlar matritsasi
 Amal                                                                Bemor         Oila   Shifokor    Klinika   Klinik mas’ul    Operator        Admin

 O‘lchov va simptom kiritish                                            +           R        −          −            −               −            −

 Bemor ma’lumotini ko‘rish                                            + o‘zi        R        R          −            −               −            −

 Ogohlantirish olish                                                    +           R        R          −            −               −            −

 SOS signalini olish                                                    −           R        −          −            −               −            −

 Dori jadvalini kiritish                                               +*           −        +          −            −               −            −

 Qabulga yozish va to‘lov                                               +           R        −          +            −               −            −

 Slot va jadval boshqarish                                              −           −      + o‘zi       +            −               −            −

 Konsultatsiya xulosasini yozish                                        −           −        +          −            −               −            −

 AI qabul oldi xulosasini tasdiqlash                                    −           −        +          −            −               −            −

 Klinik qoida va AI shablonini tasdiqlash                               −           −        −          −            +               −            −

 Ommaviy xabarni tasdiqlash                                             −           −        −          −            −               +            −

 Shifokor litsenziyasini tasdiqlash                                     −           −        −          −            −               −            +

 Modelni prodga chiqarish                                               −           −        −          −            −               −            +

 Audit jurnalini ko‘rish                                              + o‘zi        −        −          −           + AI             −            +

 Rozilik berish va bekor qilish                                         +           −        −          −            −               −            −


   R — faqat bemor roziligi bilan va rozilik doirasida. * Taklif: bemor qog‘oz retseptdan kiritgan dori “bemor kiritgan” belgisi bilan
   ko‘rinadi; tizim dozani tanlamaydi.




HayotPlus · Yagona texnik topshiriq v3.0 (qoralama) · 17.11.2026                                                                                      11 / 36
<PARSED TEXT FOR PAGE: 12 / 36>
Kanallar
 Kanal                                                             Vazifasi                                                                 Bosqich

 Mobil ilova (iOS, Android) va vidjet                              O‘lchov, grafik, meteogramma, xizmatlar, SOS, oflayn kesh                 MVP

 Telegram bot                                                      Xulosa, ogohlantirish, o‘lchov kiritish, chat, bron                       MVP


 Telegram kanal                                                    Ommaviy kunlik xulosa (operator tasdig‘i bilan)                           MVP

 Shifokor va klinika web paneli                                    Slotlar, bronlar; keyin masofaviy monitoring                              MVP

 Telegram Mini App                                                 Ilova o‘rnatmasdan o‘lchov va eslatmalar                                  2

 Ovozli xulosa                                                     O‘zbek tilidagi 30 soniyalik audio                                        2

 SMS                                                               Faqat “Xavfli” daraja va qabul eslatmasi                                  2

 B2B panel va API                                                  Tashkilot tavsiyasi, hamkor ilovalar                                      3




10. Ma’lumot turlari, manbalar va hamkorlar
 ID          Ma’lumot                                                 Nega muhim                             Manba                           Bosqich

 D-01        Sog‘liq o‘lchovlari: bosim, puls,                        Surunkali kasallik nazorati            Foydalanuvchi, kamera, ovoz,        MVP
             glyukoza, harorat, vazn, SpO2                                                                   Health Connect, BLE

 D-02        Simptomlar                                               Havo bilan bog‘liqlik va shifokorga    Foydalanuvchi                       MVP
                                                                      yo‘naltirish

 D-03        Dorilar va retseptlar                                    Eslatma va rioya                       Shifokor, retsept, DMED (3)         2

 D-04        Ob-havo: harorat, his qilinadigan,                       Kundalik qarorlar asosi                Open-Meteo, Uzhydromet              MVP
             namlik, shamol, yog‘in

 D-05        PM2.5 va PM10                                            Milliy soatlik chegara PM2.5 60,       Uzhydromet, CAMS, IQAir             MVP
                                                                      PM10 300 µg/m³ [S22]

 D-06        NO2, O3, SO2, CO (tashqi)                                Transport va sanoat yaqinida           CAMS, stansiyalar                   2

 D-07        Chang bo‘ronlari                                         AQI 556 (2025) [S8]; Termiz            CAMS chang, PM10 sakrashi,          MVP
                                                                      cho‘qqilari [S33]                      Maxsus komissiya [S34]

 D-08        Issiqlik stressi                                         2026-yil iyul rekordlari [S11];        Open-Meteo, Uzhydromet              MVP
                                                                      mashina ichida 50–70 °C [S35]

 D-09        Sovuq va muzlash                                         Keksalar va yo‘lga chiquvchilar        Open-Meteo, Uzhydromet              MVP

 D-10        UV indeks                                                Bolalar va ochiq havoda                Open-Meteo (CAMS)                   MVP
                                                                      ishlovchilar

 D-11        Is gazi xavfi (uy ichi)                                  Isitish mavsumidagi o‘limlar [S13]     Qoida: sovuq + shamolsiz +          MVP
                                                                                                             isitish mavsumi

 D-12        Rasmiy ogohlantirishlar                                  Sel, ko‘chki, kuchli shamol, chang,    Uzhydromet, FVV, gov.uz/eco         MVP
                                                                      issiq

 D-13        Gulchang                                                 API qamrovi yo‘q [S26]                 Mavsum kalendari,                   3
                                                                                                             foydalanuvchi signali




HayotPlus · Yagona texnik topshiriq v3.0 (qoralama) · 17.11.2026                                                                                     12 / 36
<PARSED TEXT FOR PAGE: 13 / 36>
 ID          Ma’lumot                                                  Nega muhim                            Manba                                   Bosqich

 D-14        Uy ichidagi havo                                          “Derazani ochish kerakmi?”            Tashqi prognoz + ixtiyoriy uy               2
                                                                                                             sensori

 D-15        Tibbiy xizmatlar: klinika, slot,                          Bron va qidiruv                       Hamkorlar, klinika paneli                   MVP
             dorixona narxi


   Kiritilmaydi: “magnit bo‘ronlari” kabi dalili zaif mavzular (OQ-22), zilzila prognozi, tasdiqlanmagan ijtimoiy tarmoq xabarlari.


Havo va ob-havo manbalari
 Manba                                                             Nima beradi                 Cheklov                                   Roli

 Open-Meteo Forecast API                                           Soatlik ob-havo, 7 kunlik   Tijoriy shartlar tekshirilsin (AS-10)     Asosiy ob-havo
                                                                   prognoz

 Open-Meteo Air Quality (CAMS global)                              PM, gazlar, chang, UV; 5    ~45 km to‘r, 3 soatlik qadam, 12          Prognoz asosi
                                                                   kunlik prognoz              soatda yangilanadi; gulchang faqat
                                                                                               Yevropa [S23]

 Uzhydromet / Air Monitoring Uzbekistan                            Rasmiy stansiya             Har 10 daqiqada uzatiladi [S36];          Haqiqiy o‘lchov,
                                                                   o‘lchovlari                 API — kelishuv (OQ-09)                    tuzatish

 IQAir AirVisual API                                               PM2.5 (Uzum tarmog‘i        Bepul rejada kuniga 500 so‘rov,           Zaxira, zichlik
                                                                   ham), AQI prognozi          shahar darajasi [S37]

 WAQI (aqicn.org)                                                  Stansiyalar agregatori      Pullik ilovada ishlatish taqiqlangan      Faqat tadqiqot
                                                                                               [S24]

 Google Air Quality / Pollen API                                   500 m havo, 96 soat;        O‘zbekiston qamrovda yo‘q [S25,           Ishlatilmaydi
                                                                   gulchang                    S26]

 Rasmiy kanallar                                                   Ogohlantirishlar, niqob     Matnli, tuzilmasiz                        AI-05 tuzilmaga
                                                                   tavsiyasi                                                             keltiradi


   DS-1. Har bir hudud uchun kamida 3 manba; ustuvorlik: rasmiy stansiya → tijoriy sensor → model (CAMS). DS-2. Har bir qiymat
   manba, vaqt va sifat belgisi bilan saqlanadi. DS-3. Litsenziyasi tasdiqlanmagan manba prodda ishlatilmaydi.


Xizmat va integratsiya hamkorlari
 Xizmat                                                               Hamkor yoki kanal                        Ulanish usuli                     Bosqich

 Xususiy klinikaga yozilish                                           Hamkor klinikalar                        MVP: klinika paneli; keyin            MVP
                                                                                                               klinika tizimi API

 Davlat poliklinikasi, laboratoriya, e-retsept                        DMED (Uzinfocom) [S28]                   API — kelishuv (OQ-11)                3

 Onlayn konsultatsiya                                                 Hamkor platforma yoki o‘zimiz (OQ-       Chat; keyin video                     2
                                                                      06)

 Dorixona qidiruvi                                                    ArzonApteka, Oson Apteka [S29,           API yoki deep link — kelishuv         2
                                                                      S30]                                     (OQ-12)

 Sog‘liq qurilmalari                                                  Apple Health, Health Connect; BLE        Platforma SDK                         1.5 / 3
                                                                      tonometr/glyukometr

 O‘zbek nutqi (STT/TTS)                                               Muxlisa AI yoki Aisha [S38, S39]         API (OQ-17)                           2

 To‘lov                                                               Click, Payme, Uzum (AS-05)               Provayder API va webhook              2




HayotPlus · Yagona texnik topshiriq v3.0 (qoralama) · 17.11.2026                                                                                             13 / 36
<PARSED TEXT FOR PAGE: 14 / 36>
 Xizmat                                                                  Hamkor yoki kanal                                         Ulanish usuli                                           Bosqich

 SOS                                                                     112 yagona xizmati [S27]                                  Telefon havolasi; joylashuv —                            MVP
                                                                                                                                   oilaga SMS yoki Telegram

 Gaz xavfsizligi                                                         104 va FVV 1050 [S40]                                     Telefon havolasi, tekshiruv                              MVP
                                                                                                                                   ro‘yxati

 Ifloslanish xabari                                                      Ekologiya qo‘mitasi:                                      Deep link va tayyor matn;                                2
                                                                         @ecogovuz_bot, 1157 [S32]                                 API — kelishuv (OQ-13)

 Himoya vositalari                                                       Hamkor do‘konlar                                          Havola, “hamkor” belgisi                                 3
                                                                                                                                   (BR-15)




11. AI funksiyalar va AI xavfsizlik qatlami
  Manbalar                          Ma’lumot agenti                Prognoz va tahlil           Xavf                               Maslahat va xizmat                 Foydalanuvchiga


    Sog‘liq: qo‘lda, kamera, ovoz    Yig‘ish (AI-01)                Mahalla xaritasi (AI-03)    Qoidalar (RuleVersion)             LLM maslahatchi (AI-13)             Bemor va oila



    Ob-havo (Open-Meteo)             OCR, STT (AI-06, AI-07)        Shaxsiy me’yor (AI-10)      Xavf dvigateli (AI-09)             Raqam validatori                    Shifokor (AI-18)



    Havo: CAMS, IQAir, stansiya      Sifat va zaxira manba          Sezgirlik (AI-11)           Qizil bayroq                       Bildirishnoma (AI-14)               Klinika, dorixona



    Rasmiy ogohlantirishlar          Rasmiy matn (AI-05)            Havo prognozi (AI-02)       Vaqt oynasi (AI-15)                Xizmat taklifi (AI-17)              SOS 112



    Hamkorlar: klinika, dorixona                                                                                                   Operator tasdig‘i (A1)              B2B (AI-21)



                                                                                                AI-22: haqiqiy o‘lchov ↔ prognoz → aniqlik, qayta o‘qitish (A2)



AI sikli: ma’lumot chapdan o‘ngga o‘tadi; qizil ramkalar — inson belgilagan chegaralar; pastki halqa — AI prognozni haqiqiy o‘lchov bilan
solishtirib, modelni yangilaydi (AI-22).


 ID             Funksiya                  Qaysi                       Nima qiladi va texnologiya                                  Chegara                         Avt. ·          KPI (taklif)
                                          muammoni                                                                                                                bosqich
                                          yopadi

 AI-01          Ma’lumot                  Manbalar uziladi            Har 5–60 daqiqada yig‘adi,                                  Eskirgan                        A3              Uzilishlarning
                agenti                    yoki zid bo‘ladi            tekshiradi, zaxiraga o‘tadi; qoidalar +                     ma’lumot                         MVP            ≥ 90% i
                                                                      anomaliya aniqlash                                          belgilanadi                                     avtonom hal

 AI-02          Havo                      CAMS ~45 km,                72 soatlik PM2.5/PM10: CAMS + ob-                           “Prognoz”                       A2              24 soatlik
                prognozini                shahar ichini               havo + stansiya tarixi; gradient                            yorlig‘i,                        2              toifa ≥ 70%
                tuzatish                  ko‘rmaydi                   boosting                                                    ishonch oralig‘i

 AI-03          Mahalla                   Stansiyalar                 Stansiya, sensor va model orasida                           Har katakda                     A3              MAE ≤ 15
                xaritasi                  siyrak                      interpolyatsiya (kriging + ML)                              ishonch                          2              µg/m³

 AI-04          Epizod                    “Nega bugun                 Inversiya, shamolsizlik, chang, isitish                     Ehtimol deb                     A3              ≥ 80%
                sababi                    havo yomon?”                mavsumi — ehtimollik bilan; qoidalar                        aytiladi                         2              to‘g‘ri
                                                                      + LLM

 AI-05          Rasmiy                    Rasmiy xabarlar             Uzhydromet, FVV, gov.uz/eco                                 Asl matn                        A3              Median ≤ 5
                ogohlantirish             matnli va tarqoq            xabarlaridan hudud, tur, muddat; LLM                        o‘zgarmaydi                      MVP            daqiqa
                tahlilchisi                                           bilan tuzilmaga

 AI-06          Kamera                    Qo‘lda kiritish             Tonometr/glyukometr ekrani →                                Bemor                           A1              ≥ 95%
                orqali                    sekin va xato               qiymatlar; qurilmadagi OCR + vision                         tasdiqlaydi;                     1.5            to‘g‘ri
                o‘lchovni                                             model                                                       ishonch < 0,9
                o‘qish                                                                                                            — qo‘lda




HayotPlus · Yagona texnik topshiriq v3.0 (qoralama) · 17.11.2026                                                                                                                                  14 / 36
<PARSED TEXT FOR PAGE: 15 / 36>
 ID            Funksiya                 Qaysi                      Nima qiladi va texnologiya                Chegara            Avt. ·    KPI (taklif)
                                        muammoni                                                                                bosqich
                                        yopadi

 AI-07         Ovozli                   Keksalarga                 “Bosimim 140 ga 90, boshim                Tasdiqlanadi;      A1        ≥ 90%
               kiritish                 forma qiyin                og‘riyapti” → o‘lchov + simptom;          audio               2        birinchi
                                                                   o‘zbek STT + LLM                          saqlanmaydi                  urinishda
                                                                                                             (taklif)

 AI-08         Tahlil                   Laboratoriya               Rasm/PDF → ko‘rsatkich, qiymat,           Talqin va          A1        ≥ 95%
               natijalarini             natijasi qog‘ozda          birlik, varaqdagi me’yor; OCR + LLM       tashxis yo‘q        3        maydon
               raqamlashtirish

 AI-09         Xavf                     Bir xil raqam —            Joy, soat va xavf guruhi bo‘yicha: PM,    Qoidalarni         A3        Qoida
               dvigateli                har xil xavf               issiqlik, UV, sovuq, chang, is gazi;      inson belgilaydi    MVP      testlari
                                                                   versiyalangan qoidalar                                                 100%

 AI-10         Shaxsiy                  Umumiy                     14–30 kunlik bazaviy chiziq (median       Faqat “e’tibor     A3        Yolg‘on
               me’yor va                chegaralar                 ± MAD), keyin gradient boosting           bering”;            2        signal < 20%
               og‘ish                   hammaga mos                                                          ogohlantirish —
                                        emas                                                                 klinik qoida

 AI-11         Sezgirlik                Bemor havo va              0–48 soat kechikishli korrelyatsiya;      “Bog‘liqlik,       A3        ≥ 60%
               insayti                  holati                     kamida 30 kun va 10 hodisa                sabab emas”         2        foydali
               (sog‘liq ×               bog‘liqligini                                                        izohi
               havo)                    ko‘rmaydi

 AI-12         Dori rioyasi             Dori o‘tkazib              O‘tkazib yuborish ehtimoli, eslatma       Dozani             A3        Rioya ≥
               bashorati                yuboriladi                 vaqtini moslash, eskalatsiya; logistik    o‘zgartirmaydi      2        80%
                                                                   regressiya

 AI-13         LLM                      Raqamlar                   Xulosa va ogohlantirish matni o‘zbek      Raqam              A3        Raqam
               maslahatchi              tushunarsiz                (lotin, kirill) va rus tilida; TTS        validatori (AI-     MVP      xatolari 0
               va ovozli                                                                                     G4)
               xulosa

 AI-14         Bildirishnoma            Ko‘p xabar                 Kimga va qachon yozishni hal qiladi:      Ommaviy xabar      A3        Ochilish ≥
               agenti                   charchatadi                limit, sokin soatlar, kun tartibi;        — A1                MVP      35%
                                                                   ochilish modeli

 AI-15         Vaqt oynasi              “Qachon                    Sayr, sport, shamollatish, qabulga        Prognoz            A3        Ishlatganlar
                                        chiqsam                    yo‘lga chiqish uchun eng yaxshi vaqt      ishonchi            MVP      ≥ 30%
                                        bo‘ladi?”                                                            ko‘rsatiladi

 AI-16         Savol-javob              Ishonchsiz                 Prognoz va profil + tasdiqlangan          Tashxis, dori      A3        Siyosat
               yordamchisi              internet                   materiallar (SSV, JSST) bo‘yicha RAG;     yo‘q; bilmasa       2        buzilishi 0
                                        maslahatlari               manbalar bilan                            “bilmayman”

 AI-17         Xizmat                   Odam qaysi                 Alomat, xavf va so‘rov → mutaxassis,      Bron —             A3 / A1   Taklifdan
               yo‘naltiruvchisi xizmat                             onlayn konsultatsiya, laboratoriya,       foydalanuvchi       MVP      bronga ≥
                                        kerakligini                dorixona; xavfli belgida — 112; LLM       tasdig‘i                     15%; xavfli
                                        bilmaydi                   tilni tushunadi, qaror — klinik jadval                                 belgi testlari
                                                                                                                                          100%

 AI-18         Qabul oldi               Shifokor                   30/90 kunlik bir sahifa: trend,           Shifokor           A1        Tayyorgarlik
               xulosa                   dinamikani                 og‘ishlar, simptomlar, rioya, havo; har   tasdiqlaydi         2        vaqti −50%
                                        ko‘rmaydi                  da’vo manbaga havola




HayotPlus · Yagona texnik topshiriq v3.0 (qoralama) · 17.11.2026                                                                                       15 / 36
<PARSED TEXT FOR PAGE: 16 / 36>
 ID            Funksiya                 Qaysi                       Nima qiladi va texnologiya               Chegara              Avt. ·    KPI (taklif)
                                        muammoni                                                                                  bosqich
                                        yopadi

 AI-19         Konsultatsiya            Shifokor yozuvga            Rozilik bilan audio → transkript →       Imzosiz xulosa       A1        Yozish vaqti
               transkripti              vaqt sarflaydi              qoralama xulosa                          bemorga               3        −40%
                                                                                                             ko‘rinmaydi

 AI-20         Kelmay                   Bo‘sh qolgan                Ehtimoli yuqori bronlarga qo‘shimcha     Bemor                A3        Kelmay
               qolishni                 qabul vaqtlari              eslatma; gradient boosting               cheklanmaydi          3        qolish −20%
               kamaytirish

 AI-21         B2B tavsiya              “Bugun                      Maktab, bog‘cha, korxona uchun har       Qarorni              A3        ≥ 70%
                                        tashqarida dars             kuni 07:00 gacha tavsiya                 tashkilot qabul       3        foydali
                                        bo‘ladimi?”                                                          qiladi

 AI-22         MLOps                    Model eskiradi              Prognozni haqiqiy o‘lchov bilan          Prodga               A2        Tushish 24
               nazoratchi                                           solishtiradi; drift, qayta o‘qitish,     chiqarish —           2        soatda
                                                                    avtomatik qaytarish; ochiq aniqlik       admin                          aniqlanadi
                                                                    sahifasi



AI xavfsizlik qatlami (barcha AI funksiyalar uchun majburiy)
      AI-G1. Har bir AI chiqishi AIOutput jadvaliga yoziladi: model va prompt versiyasi, kirish yozuvlari, natija, ishonch, kim
      tasdiqladi.
      AI-G2. Tashqi LLM ga yuborishdan oldin ism, telefon, manzil, ID raqamlar tokenlarga almashtiriladi.
      AI-G3. Javob filtri tashxis, dori nomi/dozasi va sabab-oqibat da’vosini bloklaydi; o‘rniga shifokorga yo‘naltirish chiqadi.
      AI-G4. Raqam validatori: matndagi har bir raqam kirish ma’lumotiga mos kelishi shart; aks holda shablon matn.
      AI-G5. Har chiqarishdan oldin regression test to‘plami (taklif: kamida 300 holat, xavfli belgilar va provokatsion savollar
      bilan).
      AI-G6. Klinik xavfsizlik mas’uli qoidalar va shablonlarni tasdiqlaydi; har bir o‘zgarish versiyalanadi.
      AI-G7. Har bir AI xabarida “AI tomonidan yaratilgan” belgisi va “Noto‘g‘ri” tugmasi; shikoyatlar AI nazorat paneliga
      tushadi.




12. Xavf modeli
Xavf darajasi deterministik qoidalar bilan hisoblanadi; ML faqat prognozni aniqlaydi, chegarani o‘zgartirmaydi
(BR-02).

PM2.5 shkalasi — US EPA AQI, 2024-yil may yangilanishi [S20]
 Yaxshi                           O‘rtacha                         Sezgirlar uchun        Zararli             Juda zararli             Xavfli
 0–9,0 µg/m³                      9,1–35,4 µg/m³                   zararli                55,5–125,4 µg/m³    125,5–225,4 µg/m³        225,5+ µg/m³
                                                                   35,5–55,4 µg/m³

Qo‘shimcha ko‘rsatiladi: JSST 2021 — PM2.5 24 soatlik 15, PM10 24 soatlik 45 µg/m³ [S21]; milliy soatlik chegara — PM2.5 60,
PM10 300 µg/m³ [S22]. Milliy maslahat indeksi tasdiqlangach, u standart bo‘ladi (OQ-08).

 Omil                                 O‘lchov                             Ogohlantirish chegaralari                                    Manba

 PM2.5                                1 va 24 soatlik o‘rtacha            Sezgir guruh — 35,5 dan, umumiy — 55,5 µg/m³ dan             US EPA [S20],
                                                                                                                                       JSST [S21]

 PM10                                 1 va 24 soatlik o‘rtacha            155 dan “sezgirlar uchun zararli”, 255 dan “zararli”,        US EPA [S20]
                                                                          355 dan “juda zararli”




HayotPlus · Yagona texnik topshiriq v3.0 (qoralama) · 17.11.2026                                                                                       16 / 36
<PARSED TEXT FOR PAGE: 17 / 36>
 Omil                                 O‘lchov                               Ogohlantirish chegaralari                                   Manba

 Issiqlik                             Issiqlik indeksi                      27 °C dan ehtiyot, 32 dan katta ehtiyot, 41 dan xavf,       NOAA; SSV [S35]
                                                                            54 dan o‘ta xavf (NOAA, taklif)

 UV                                   UV indeks                             0–2 past, 3–5 o‘rtacha, 6–7 yuqori, 8–10 juda yuqori,       JSST
                                                                            11+ ekstremal

 Sovuq                                His qilinadigan harorat               −10 °C dan ogohlantirish, −20 °C dan xavf                   Taklif (OQ-07)

 Chang bo‘roni                        PM10 sakrashi +                       PM10 1 soatda 2 baravar oshib, 155 dan o‘tsa; rasmiy        Taklif; [S34]
                                      shamol + CAMS chang                   ogohlantirish — darhol

 Is gazi xavfi                        Isitish mavsumi + tun                 Tun ≤ 0 °C va shamol < 2 m/s — kechki eslatma               Taklif; FVV [S40]
                                      harorati + shamol                     (haftasiga ≤ 2)

 Qon bosimi, glyukoza                 Bemor o‘lchovi                        Shaxsiy me’yordan og‘ish — “e’tibor bering”;                Klinik maslahatchi
                                                                            ogohlantirish chegaralari — klinik qoidalar                 (OQ-07)
                                                                            (RuleVersion)


      RM-1. Sezgir guruhlar (bola, 65+, homilador, astma, yurak kasalligi) uchun havo ogohlantirishi bir daraja oldin beriladi.
      RM-2. Ochiq havoda ishlovchilar uchun issiqlik ogohlantirishi bir daraja oldin, 11:00–17:00 ga bog‘lab beriladi.
      RM-3. Sog‘liq ko‘rsatkichlari uchun shaxsiy me’yor (AI-10) faqat “e’tibor bering” darajasini beradi; ogohlantirishni faqat
      tasdiqlangan klinik qoida chiqaradi.
      RM-4. Xavf guruhi tashxis emas: foydalanuvchi o‘zi belgilaydi; tizim faqat guruh kodini saqlaydi.
      RM-5. Shaxsiy moslashuv faqat xabar vaqti va sonini o‘zgartiradi; “Xavfli” daraja va rasmiy ogohlantirish o‘chirilmaydi.




13. Asosiy oqimlar, holatlar va xizmat qoidalari
A. Ertalabki o‘lchov va oila
  1                               2                                3                        4                     5                      6
  08:00 eslatma                   Tonometr surati                  Bemor qiymatni           Shaxsiy me’yor        Tasdiqlangan klinik    Bemorga xabar,
  (push yoki                      (AI-06)                          tasdiqlaydi              bilan solishtirish    qoida ishlaydi         oilaga xabar
  Telegram)                                                                                 (AI-10)


  7
  Shifokor panelida bayroq


B. Iflos havo kuni

  1                               2                                3                        4                     5                      6
  Prognoz: ertaga                 Xavf guruhi: astma               Kechqurun xabar          Ertasi kuni           30 kundan keyin        Shifokorga xulosa
  PM2.5 > 100 (AI-                (AI-09)                          va vaqt oynasi (AI-      simptom so‘rovi       insayt (AI-11)         (AI-18)
  02)                                                              15)


C. Shifokorga onlayn yozilish

  1                               2                                3                        4                     5                      6
  Alomat yoki so‘rov              Xavfli belgilar —                Mutaxassislik            Klinika va bo‘sh      Foydalanuvchi          To‘lov yoki bepul
  (chat, ovoz)                    bo‘lsa 112 ekrani                taklifi (AI-17)          vaqt                  “Tasdiqlash” ni        (davlat)
                                                                                                                  bosadi


  7                                                                                         8
  24 va 2 soat oldin eslatma + havo                                                         Qabul, xulosa, baho




HayotPlus · Yagona texnik topshiriq v3.0 (qoralama) · 17.11.2026                                                                                          17 / 36
<PARSED TEXT FOR PAGE: 18 / 36>
D. Chang bo‘roni

  1                                      2                                3                             4                           5
  CAMS chang signali +                   AI-02: PM10 6 soatda             Maxsus komissiya              Shaxsiy ogohlantirish:      Ommaviy kanal —
  g‘arbiy shamol                         300+ bo‘lishi mumkin             xabari (AI-05)                derazani yoping, niqob      operator tasdig‘i


E. Sovuq kecha (is gazi)
  1                                      2                                3                             4                           5
  Isitish mavsumi, tun −3                Shamol < 2 m/s                   AI-09 is gazi qoidasi         21:00 eslatma: mo‘ri,       Haftalik limit (2 ta)
  °C                                                                                                    shamollatish, CO
                                                                                                        detektor


F. Dorixonada qidirish
  1                                      2                                3                             4                           5
  Dori nomi yoki retsept                 Hamkor dorixonalarda             Narx, masofa,                 Yo‘l yoki yetkazib          Ixtiyoriy: dori eslatmasi
                                         qidirish                         mavjudlik                     berish (hamkor)


G. SOS

  1                                      2                                3                             4                           5
  SOS tugmasi                            3 soniya ortga sanash            112 ga qo‘ng‘iroq             Oila a’zolariga             SosEvent jurnalga
                                                                          oynasi                        joylashuv havolasi


H. Manba uzilishi
  1                                      2                                3                             4                           5
  Asosiy stansiya 30                     AI-01 zaxira manbaga             Kartada manba va              Admin’ga hodisa xabari      Manba tiklangach
  daqiqa javob bermaydi                  o‘tadi                           “taxminiy” belgisi                                        qaytadi




Bron holatlari                                                                          Xizmat qoidalari
 Holat                          Ma’nosi                        Keyingi                         SR-01. Slot 10 daqiqa ushlab turiladi, keyin avtomatik
                                                                                               bo‘shaydi.
 Ushlab turilgan                Slot tanlandi; 10              Tasdiqlangan /
                                                                                               SR-02. Bitta slotda bitta faol bron; bir bemor bir vaqtga
                                daqiqa band                    bo‘shatilgan
                                                                                               ikkita faol bron qila olmaydi.
 Tasdiqlangan                   Bemor tasdiqladi;              Eslatilgan / bekor /            SR-03. AI foydalanuvchi “Tasdiqlash” ni bosmaguncha
                                kerak bo‘lsa                   qayta rejalangan                bron yoki to‘lov yaratmaydi.
                                to‘langan                                                      SR-04. Xavfli belgi bo‘lsa (nafas olish juda qiyin, lablar
                                                                                               ko‘kargan va h.k.), bron o‘rniga 112 ekrani ochiladi.
 Eslatilgan                     24 va 2 soat oldin             Keldi / kelmadi /
                                eslatma ketgan                 bekor                           SR-05. Havo “Juda zararli” yoki “Xavfli” bo‘lsa, onlayn
                                                                                               konsultatsiya va eng yaqin klinika birinchi (taklif).
 Keldi                          Klinika qabulni                Yakunlangan
                                                                                               SR-06. AI faqat mutaxassislik turini taklif qiladi (klinik
                                boshladi
                                                                                               tasdiqlangan jadval); tashxis aytmaydi.
 Yakunlangan                    Xulosa (rozilik                —                               SR-07. Bekor qilish va qaytarish — klinika siyosati;
                                bilan) va baho                                                 standart taklif: 2 soatdan oldin bepul (OQ-14).

 Kelmadi                        Klinika belgilaydi             —                               SR-08. Dorixona qidiruvida AI dori tanlamaydi: faqat
                                                                                               foydalanuvchi yoki retseptdagi nom qidiriladi.
 Bekor qilingan                 Bemor yoki                     —
                                                                                               SR-09. Sharh faqat “Yakunlangan” holatdan keyin.
                                klinika, sababi
                                                                                               SR-10. Hamkor klinika va dorixonalar tartibi ochiq
                                bilan
                                                                                               mezonlarda: masofa, vaqt, narx, baho (BR-15).
 Qayta rejalangan               Yangi vaqt; eski               Tasdiqlangan
                                slot bo‘shaydi




HayotPlus · Yagona texnik topshiriq v3.0 (qoralama) · 17.11.2026                                                                                            18 / 36
<PARSED TEXT FOR PAGE: 19 / 36>
14. Funksiyalar ro‘yxati
Jami 15 epik, 79 funksiya. Bosqichlar: MVP — 39, 1.5 — 2, 2 — 27, 3 — 11.

  ID            Funksiya                                                            Kim uchun         AI      Bosqich   Kelib
                                                                                                                        chiqishi

  E-1. Kirish, profil va rozilik

  F-1.1         Telefon (SMS kod) orqali kirish; email ixtiyoriy                    Hammasi           —        MVP      HP

  F-1.2         Tibbiy profil: surunkali kasallik, allergiya, dorilar (ixtiyoriy)   Bemor             —        MVP      HP

  F-1.3         Xavf guruhi profili (bola, 65+, homilador, astma, yurak, ochiq      Hammasi           AI-09    MVP      HA
                havoda ishlovchi)

  F-1.4         Granular rozilik: kimga, qaysi ma’lumot, muddat; bir bosishda       Bemor             —        MVP      HP
                bekor qilish

  F-1.5         Joylashuvlar: uy, ish, bog‘cha yoki maktab; tuman darajasida        Hammasi           —        MVP      HA
                ham

  F-1.6         Keksalar rejimi va tillar: o‘zbek (lotin, kirill), rus              Hammasi           —        MVP      3.0

  E-2. Sog‘liq o‘lchovlari

  F-2.1         Qo‘lda kiritish: bosim, puls, glyukoza, harorat, vazn, SpO2         Bemor             —        MVP      HP

  F-2.2         G‘ayrioddiy qiymatni qayta tasdiqlash                               Bemor             —        MVP      HP

  F-2.3         Kamera orqali o‘qish                                                Bemor             AI-06    1.5      HP

  F-2.4         Apple Health / Health Connect                                       Bemor             —        1.5      HP

  F-2.5         Ovozli kiritish                                                     Bemor             AI-07    2        HP

  F-2.6         Bluetooth tonometr va glyukometr                                    Bemor             —        3        HP

  F-2.7         7/30/90 kunlik grafik va shaxsiy me’yor polosasi                    Bemor, oila       AI-10    MVP      HP

  E-3. Havo va ob-havo

  F-3.1         Kamida 3 manbadan yig‘ish va sifat tekshiruvi                       Tizim             AI-01    MVP      HA

  F-3.2         Zaxira manba va “eskirgan” belgisi                                  Tizim             AI-01    MVP      3.0

  F-3.3         AQI kartasi: manba, stansiya, o‘lchash vaqti                        Hammasi           —        MVP      HP

  F-3.4         72 soatlik soatlik prognoz va 7 kunlik ob-havo                      Hammasi           —        MVP      HA

  F-3.5         Stansiya bilan tuzatilgan PM prognozi                               Hammasi           AI-02    2        HA

  F-3.6         Mahalla xaritasi                                                    Hammasi           AI-03    2        HA

  F-3.7         Ochiq aniqlik sahifasi                                              Hammasi           AI-22    2        HA

  F-3.8         Gulchang kalendari                                                  Hammasi           —        3        HA

  E-4. Simptomlar

  F-4.1         Simptom kundaligi: tur, og‘irlik 1–5, vaqt, izoh                    Bemor             —        MVP      HP

  F-4.2         Sog‘liq, havo va simptom bitta vaqt chizig‘ida                      Bemor, shifokor   —        MVP      HP




HayotPlus · Yagona texnik topshiriq v3.0 (qoralama) · 17.11.2026                                                                   19 / 36
<PARSED TEXT FOR PAGE: 20 / 36>
  ID            Funksiya                                                  Kim uchun         AI      Bosqich   Kelib
                                                                                                              chiqishi

  F-4.3         Shaxsiy sezgirlik insayti                                 Bemor             AI-11    2        HP

  E-5. Xavf, qoidalar va ogohlantirishlar

  F-5.1         Versiyalangan klinik qoidalar dvigateli                   Tizim             —        MVP      HP

  F-5.2         Xavf dvigateli: PM, issiqlik, UV, sovuq, chang            Hammasi           AI-09    MVP      HA

  F-5.3         Qizil bayroq: qurilmada ishlaydigan favqulodda ekran      Bemor             —        MVP      HP

  F-5.4         Is gazi xavfi kechki eslatmasi                            Hammasi           AI-09    MVP      HA

  F-5.5         Rasmiy ogohlantirishlarni hudud bo‘yicha uzatish          Hammasi           AI-05    MVP      HA

  F-5.6         Shaxsiy me’yordan og‘ish signali                          Bemor, shifokor   AI-10    2        HP

  F-5.7         Ogohlantirish tarixi va “foydali / foydasiz” bahosi       Hammasi           —        MVP      3.0

  E-6. AI maslahatchi

  F-6.1         Ertalabki va kechki xulosa                                Hammasi           AI-13    MVP      HA

  F-6.2         Eng toza vaqt oynasi                                      Hammasi           AI-15    MVP      HA

  F-6.3         Savol-javob yordamchisi                                   Hammasi           AI-16    2        3.0

  F-6.4         Epizod sababini tushuntirish                              Hammasi           AI-04    2        HA

  F-6.5         Ovozli xulosa                                             Hammasi           AI-13    2        HA

  F-6.6         Tahlil natijalarini raqamlashtirish                       Bemor             AI-08    3        HP

  E-7. Bildirishnomalar

  F-7.1         Bildirishnoma agenti: limit, sokin soatlar, kun tartibi   Tizim             AI-14    MVP      HA

  F-7.2         Telegram bot va kanal                                     Hammasi           —        MVP      3.0

  F-7.3         Push va vidjet                                            Hammasi           —        MVP      HA

  F-7.4         Telegram Mini App                                         Bemor, oila       —        2        HP

  F-7.5         SMS (“Xavfli” va qabul eslatmasi)                         Hammasi           AI-14    2        3.0

  E-8. Shifokor, qabul va konsultatsiya

  F-8.1         Alomat bo‘yicha mutaxassislik taklifi                     Bemor             AI-17    MVP      3.0

  F-8.2         Shifokor va klinika katalogi; litsenziya tekshiruvi       Bemor, admin      —        MVP      3.0

  F-8.3         Onlayn yozilish, qayta rejalash, bekor qilish             Bemor, klinika    —        MVP      3.0

  F-8.4         Qabul eslatmalari + yo‘lga chiqish uchun havo maslahati   Bemor             AI-15    MVP      HA

  F-8.5         Klinika paneli: slotlar, bronlar, holatlar                Klinika           —        MVP      3.0

  F-8.6         Onlayn konsultatsiya: chat                                Bemor, shifokor   —        2        3.0

  F-8.7         Shifokor uchun qabul oldi xulosa                          Shifokor          AI-18    2        HP

  F-8.8         Video konsultatsiya va transkript                         Bemor, shifokor   AI-19    3        HP




HayotPlus · Yagona texnik topshiriq v3.0 (qoralama) · 17.11.2026                                                         20 / 36
<PARSED TEXT FOR PAGE: 21 / 36>
  ID            Funksiya                                                        Kim uchun         AI      Bosqich   Kelib
                                                                                                                    chiqishi

  F-8.9         DMED orqali davlat poliklinikasiga yozilish                     Bemor             —        3        HA

  F-8.10        Sharh va reyting                                                Bemor             —        2        HP

  E-9. Laboratoriya, dorixona va dorilar

  F-9.1         Laboratoriya tahliliga yozilish                                 Bemor             —        2        HA

  F-9.2         Dorixonada dori qidirish (hamkorlar)                            Bemor             —        2        HA

  F-9.3         Dori jadvali, eslatma, qabulni tasdiqlash                       Bemor, shifokor   —        2        HP

  F-9.4         Elektron retseptdan import (DMED)                               Bemor             —        3        HP

  E-10. Oila

  F-10.1        G‘amxo‘rlik doirasi: taklif, rol, ma’lumot doirasi              Bemor, oila       —        2        HP

  F-10.2        Eskalatsiya zinapoyasi va rioya bashorati                       Bemor, oila       AI-12    2        HP

  F-10.3        Oila a’zolari profillari (bola, keksa ota-ona)                  Oila              AI-09    2        HA

  E-11. Favqulodda va xavfsizlik

  F-11.1        SOS: 112 va joylashuvni oilaga yuborish                         Bemor, oila       —        MVP      3.0

  F-11.2        Tibbiy ID: QR va qulf ekrani                                    Bemor             —        2        HP

  F-11.3        Favqulodda raqamlar va is gazi tekshiruv ro‘yxati (104, 1050)   Hammasi           —        MVP      HA

  F-11.4        Issiq kunda salqin joylar xaritasi                              Hammasi           —        3        HA

  E-12. Hisobot va shifokor paneli

  F-12.1        PDF/CSV hisobot: tanlangan davr va ko‘rsatkichlar               Bemor             —        MVP      HP

  F-12.2        Masofaviy monitoring: bemorlar xavf bo‘yicha saralangan         Shifokor          AI-10    2        HP

  F-12.3        Bemor kartasi (rozilik doirasida)                               Shifokor          —        2        HP

  E-13. To‘lov va obuna

  F-13.1        Onlayn to‘lov va qaytarish                                      Bemor, klinika    —        2        3.0

  F-13.2        Premium va Oila tarifi                                          Bemor, oila       —        2        HP

  E-14. Fuqaro, B2B va hamkorlar

  F-14.1        Ifloslanish haqida xabar (Ekologiya qo‘mitasi kanaliga)         Hammasi           —        2        HA

  F-14.2        Maktab, bog‘cha, korxona tavsiyasi                              B2B               AI-21    3        HA

  F-14.3        Ochiq API va vidjet                                             Hamkorlar         —        3        HA

  F-14.4        Himoya vositalari: hamkor do‘konlar                             Hammasi           —        3        HA

  F-14.5        Kelmay qolishni kamaytirish                                     Klinika           AI-20    3        3.0

  E-15. Admin, audit va AI nazorati

  F-15.1        Rollar, moderatsiya, shifokor tasdiqlash navbati                Admin             —        MVP      HP




HayotPlus · Yagona texnik topshiriq v3.0 (qoralama) · 17.11.2026                                                               21 / 36
<PARSED TEXT FOR PAGE: 22 / 36>
  ID               Funksiya                                                                                       Kim uchun              AI            Bosqich           Kelib
                                                                                                                                                                         chiqishi

  F-15.2           Audit jurnali va bemor uchun “Kim ko‘rdi” ekrani                                               Admin, bemor           —                MVP            HP

  F-15.3           Manbalar holati paneli                                                                         Admin                  AI-01            MVP            3.0

  F-15.4           Klinik qoidalar va maslahat shablonlari muharriri                                              Klinik mas’ul          —                MVP            3.0

  F-15.5           Ommaviy xabarni operator tasdiqlashi                                                           Operator               AI-14            MVP            HA

  F-15.6           AI nazorat paneli va MLOps                                                                     Admin, klinik          AI-22            2              3.0
                                                                                                                  mas’ul


   Kelib chiqishi: HP — HayotPlus v1.0/v2.0; HA — HavoAI v1.0/v1.1; 3.0 — shu versiyada birlashtirilgan yoki aniqlashtirilgan.




15. Arxitektura
   Mijozlar                                                                                                                                  Tashqi xizmatlar

               Mobil ilova                        Telegram bot                       Shifokor va                    Admin va                          Havo: Uzhydromet, IQAir,
              iOS, Android                         va Mini App                      klinika paneli                operator paneli                       Open-Meteo / CAMS

                                                                          HTTPS · JWT
                                                                                                                                                           STT/TTS: Muxlisa
                                                                                                                                                            yoki Aisha; LLM
                                           API shlyuz: DRF /api/v1 · JWT · rate limit · OpenAPI 3.1
                                                                                                                                                           Health Connect,
                                                                          marshrutlash                                                                    Apple Health, BLE


        Auth va               Sog‘liq         Havo ingest          Qoidalar va           AI shlyuz      Bron va              Bildiris-                   SMS, Telegram API,
         rozilik             ma’lumoti        va prognoz              xavf               (PII filtri)    to‘lov             hnomalar                        FCM / APNs

                                                                          SQL · navbat · fayl
                                                                                                                                                         Click, Payme, Uzum
              PostgreSQL                          Redis + Celery                   S3: shifrlangan                  Audit jurnali
            + TimescaleDB                           navbatlar                           fayllar                   (faqat qo‘shish)
                                                                                                                                                          DMED, dorixonalar,
                                                                                                                                                            klinikalar, 112
   O‘zbekistondagi data-markaz (taklif · OQ-03)
                                                                                                                                             uzuq chiziq — tashqi chaqiruv
                                                                                                                                             qizil — xavfsizlik nazorat nuqtasi



Taklif qilingan arxitektura: backend v1.0 dagi Django REST Framework va PostgreSQL ustida; vaqt qatorlari uchun TimescaleDB, fon
vazifalari uchun Celery. Mobil stek — OQ-16.




16. Ma’lumotlar modeli
 Obyekt                                                                    Asosiy maydonlar

 User / Profile                                                            role, contact, language, elderly_mode, risk_groups (kodlar),
                                                                           quiet_hours, daily_budget, chronic_conditions (ixtiyoriy)

 Location                                                                  user_id, label, district, lat/lon (faqat rozilik bilan)

 ConsentGrant / AuditLog                                                   owner_id, grantee_id, data_scope, expires_at, revoked_at; actor,
                                                                           action, object, consent_id, at

 HealthMeasurement                                                         patient_id, type, systolic, diastolic, value, unit, measured_at,
                                                                           entry_method (manual | ocr | voice | device | sync), confidence,
                                                                           is_confirmed

 SymptomEntry                                                              patient_id, symptom_type, severity 1–5, occurred_at, note

 Device                                                                    patient_id, vendor, model, ble_id, last_sync_at




HayotPlus · Yagona texnik topshiriq v3.0 (qoralama) · 17.11.2026                                                                                                                    22 / 36
<PARSED TEXT FOR PAGE: 23 / 36>
 Obyekt                                                            Asosiy maydonlar

 LabResult                                                         patient_id, test_name, value, unit, ref_range, lab_name,
                                                                   source_file_ref

 Source / Station / Observation                                    type, licence, priority, health_status; station lat/lon, district,
                                                                   is_official; variable, value, unit, observed_at, quality_flag

 ModelVersion / ForecastRun / ForecastValue                        name, version, metrics, status (staging | prod | rolled_back),
                                                                   approved_by; issued_at; valid_at, value, ci_low, ci_high

 RuleSet / RuleVersion                                             factor, thresholds, risk_group, condition, severity, version,
                                                                   approved_by, active_from

 RiskAssessment / Alert                                            location_id, risk_group, valid_at, factor, level, rule_version_id;
                                                                   trigger_refs, channels, delivered_at, feedback

 OfficialAlert                                                     issuer, region, type, severity, original_text, source_url,
                                                                   issued_at, expires_at

 AIOutput                                                          type (digest | alert | answer | insight | summary | suggestion),
                                                                   input_refs, model_version, prompt_version, output, confidence,
                                                                   validator_status, reviewed_by

 Notification                                                      user_id, channel (push | telegram | sms), ai_output_id, sent_at,
                                                                   opened_at, counted_in_budget

 Clinic / Doctor / SpecialtyRule                                   type (davlat | xususiy), address; specialty, license_no,
                                                                   verified_at, languages, price; symptom_code, red_flag, specialty,
                                                                   rule_version

 Slot / Appointment                                                doctor_id, starts_at, mode, status, hold_until; slot_id, user_id,
                                                                   status (8 holat), source, idempotency_key, cancel_reason

 Payment / Subscription                                            appointment_id | user_id, provider, amount, currency, status,
                                                                   refund_status; plan, period

 Consultation / MedicalDocument                                    appointment_id, channel (chat | video), summary_ref,
                                                                   consent_scope, secure_file_ref

 LabOrder / MedicationSchedule                                     partner_id, test_codes, slot, status; drug_name, schedule, source
                                                                   (shifokor | retsept | bemor), confirmations, escalation_policy

 CareCircle / CareMember                                           owner_id, member_id, relation, data_scope, escalation_order

 EmergencyProfile / SosEvent                                       blood_type, allergies, conditions, contacts, qr_token; started_at,
                                                                   cancelled, shared_with, called_number

 CitizenReport / Organization / Review                             type, photo_ref, location, forwarded_to; org type, locations,
                                                                   plan; appointment_id, rating, moderation_status

 OperatorAction                                                    actor, action, object, decision, reason, at


   Bog‘liqliklar: bitta foydalanuvchida ko‘p HealthMeasurement, SymptomEntry, Alert va AIOutput (One-to-Many). Alert bitta
   RuleVersion ga, ForecastRun bitta ModelVersion ga bog‘lanadi (Many-to-One). Bitta Slot da bir vaqtda bitta faol Appointment.
   Appointment ga Payment va Consultation bog‘lanadi (One-to-One). CareMember bemor va oila a’zosi orasidagi Many-to-Many
   bog‘liqlikni rol va ma’lumot doirasi bilan saqlaydi.




HayotPlus · Yagona texnik topshiriq v3.0 (qoralama) · 17.11.2026                                                                    23 / 36
<PARSED TEXT FOR PAGE: 24 / 36>
17. API (DRF, /api/v1/)
  Metod                      Endpoint                                     Vazifa                             Kim uchun

  Kirish va profil

  POST                       /auth/otp/request/ · /auth/otp/verify/       SMS kod, JWT                       Hammasi

  GET/PUT                    /profile/ · /locations/                      Til, xavf guruhi, sokin soatlar,   Foydalanuvchi
                                                                          joylashuvlar

  POST · DELETE              /consents/ · /consents/{id}/                 Rozilik berish va bekor qilish     Bemor

  Sog‘liq

  GET/POST                   /health/measurements/                        O‘lchovlar                         Bemor

  POST                       /health/measurements/ocr/ · /health/voice-   Rasm yoki ovozdan qoralama         Bemor
                             entry/

  GET                        /health/trends/?type=&period=                Grafik va shaxsiy me’yor           Bemor,
                                                                                                             shifokor

  GET/POST                   /symptoms/                                   Simptomlar                         Bemor

  Havo va ob-havo

  GET                        /weather/forecast?lat=&lon=&hours=72         Ob-havo                            Hammasi

  GET                        /air/current?lat=&lon= · /air/forecast?…     Hozirgi havo va prognoz            Hammasi
                             &hours=72

  GET                        /alerts/official?region=                     Rasmiy ogohlantirishlar            Hammasi

  GET                        /forecast/accuracy?station=&period=          Ochiq aniqlik                      Hammasi

  Xavf va AI

  GET                        /risk?location_id=&group=                    Soatlik xavf                       Hammasi

  GET                        /alerts/ · POST /alerts/{id}/feedback/       Ogohlantirishlar va baho           Hammasi

  GET                        /advice/digest · /advice/windows             Xulosa va vaqt oynalari            Hammasi

  POST                       /assistant/messages/                         Savol-javob                        Hammasi

  POST                       /services/suggest/                           Xizmat taklifi (AI-17)             Bemor

  GET · POST                 /ai/insights/ · /ai/insights/{id}/review/    Insaytlar, shifokor tasdig‘i       Bemor,
                                                                                                             shifokor

  Tibbiy xizmatlar

  GET                        /doctors?specialty=&lat=&lon=&date= ·        Qidiruv va bo‘sh vaqtlar           Bemor
                             /doctors/{id}/slots/

  POST                       /slots/{id}/hold/ · /appointments/           Ushlab turish va bron              Bemor
                                                                          (Idempotency-Key)

  PATCH                      /appointments/{id}/                          Bekor qilish, qayta rejalash       Bemor, klinika

  POST                       /payments/ · /payments/webhook/{provider}/   To‘lov                             Bemor, tizim




HayotPlus · Yagona texnik topshiriq v3.0 (qoralama) · 17.11.2026                                                         24 / 36
<PARSED TEXT FOR PAGE: 25 / 36>
  Metod                      Endpoint                                                       Vazifa                                   Kim uchun

  POST                       /consultations/                                                Onlayn konsultatsiya                     Bemor,
                                                                                                                                     shifokor

  GET · POST                 /labs/tests · /lab-orders/                                     Laboratoriya                             Bemor

  GET                        /pharmacy/search?drug=&lat=&lon=                               Dorixona qidiruvi (hamkor)               Bemor

  GET/POST                   /medications/ · /medications/{id}/intake/                      Dori jadvali va tasdiq                   Bemor

  Oila va xavfsizlik

  GET/POST                   /care-circle/                                                  Oila a’zolari va ruxsatlar               Bemor

  POST                       /sos/                                                          SOS va joylashuv                         Bemor

  POST                       /reports/pollution/                                            Ifloslanish xabari                       Hammasi

  GET                        /reports/health/                                               PDF hisobot                              Bemor

  Panellar va boshqaruv

  GET                        /doctor/patients/?sort=risk                                    Masofaviy monitoring                     Shifokor

  GET/POST                   /clinic/slots/ · /clinic/appointments/                         Slotlar va bronlar                       Klinika

  GET                        /b2b/{org_id}/recommendation                                   Tashkilot tavsiyasi                      B2B

  GET                        /sources/status/ · /models/                                    Manbalar va modellar                     Admin

  POST                       /ops/broadcasts/{id}/approve/ ·                                Ommaviy xabar, model (A1)                Operator,
                             /models/{id}/promote/                                                                                   admin

  GET/PUT                    /notifications/preferences/                                    Kanallar va sokin soatlar                Foydalanuvchi


      Vaqtlar UTC ISO 8601 da saqlanadi, Asia/Tashkent bo‘yicha ko‘rsatiladi; xato formati RFC 7807; shartnomalar OpenAPI
      3.1 da.
      JWT: access 15 daqiqa, refresh 30 kun (taklif); ro‘yxatlarda kursorli sahifalash; limit 60 so‘rov/daqiqa (taklif).
      POST /appointments/ va POST /payments/ uchun Idempotency-Key majburiy.

      /ops/*, /models/*, /clinic/*, /doctor/* — ikki bosqichli kirish; har bir chaqiruv OperatorAction yoki AuditLog ga yoziladi.




18. Nofunksional talablar
 ID              Talab                            Qiymat

 NFR-01          Mavjudlik                        MVP: oyiga ≥ 99,5%; 2-bosqichdan ≥ 99,9% (taklif)

 NFR-02          Tezlik                           API o‘qish p95 ≤ 300 ms, yozish ≤ 500 ms; dashboard 4G da ≤ 2 s; slot qidiruvi ≤ 1 s

 NFR-03          Ma’lumot                         Stansiyalar 10–15 daqiqa; ob-havo 60 daqiqa; rasmiy kanallar 5 daqiqa; 90 daqiqadan eski —
                 yangilanishi                     “eskirgan”

 NFR-04          Ogohlantirish                    Xavf qayta hisobi ≤ 2 daqiqa; shaxsiy “Xavfli” ≤ 5 daqiqa; klinik qoida → push ≤ 60 s; qizil
                                                  bayroq ekrani ≤ 1 s (internetsiz ham)

 NFR-05          AI javob vaqti                   OCR ≤ 3 s; ovoz ≤ 5 s; xulosa ≤ 10 s; chat ≤ 6 s; qabul oldi xulosa ≤ 20 s (fon)

 NFR-06          Prognoz sifati                   24 soatlik PM2.5 toifa aniqligi ≥ 70%; CAMS dan MAE bo‘yicha ≥ 20% yaxshi (taklif)




HayotPlus · Yagona texnik topshiriq v3.0 (qoralama) · 17.11.2026                                                                                 25 / 36
<PARSED TEXT FOR PAGE: 26 / 36>
 ID              Talab                            Qiymat

 NFR-07          Xavfsizlik                       TLS 1.2+; saqlashda AES-256; kalitlar KMS da; shifokor, klinika, operator va admin uchun ikki
                                                  bosqichli kirish

 NFR-08          Zaxira                           RPO ≤ 15 daqiqa, RTO ≤ 4 soat; har chorakda tiklash mashqi

 NFR-09          Tibbiy ma’lumot                  Maxsus toifa: alohida rozilik, shifrlash, kirish auditi; biometrik — faqat qurilmada yoki
                                                  O‘zbekistonda; qolgani — OQ-03

 NFR-10          Audit                            Ko‘rish, o‘zgartirish, eksport, AI chiqishi, bron holati, operator qarori — jurnalga; jurnal faqat
                                                  qo‘shiladi

 NFR-11          Qulaylik                         Shrift 200% gacha; WCAG 2.1 AA; keksalar rejimida bosish maydoni ≥ 48 px

 NFR-12          Tillar                           O‘zbek (lotin), o‘zbek (kirill), rus — interfeys, xabarlar, AI javoblari, ovoz

 NFR-13          Oflayn                           O‘lchov va simptom oflayn saqlanadi; oxirgi 72 soatlik prognoz, bronlar va SOS raqamlari
                                                  keshda

 NFR-14          Joylashuv                        Standart holatda tuman darajasi; aniq koordinata faqat rozilik bilan
                 maxfiyligi

 NFR-15          Masshtab                         100 000 monitoring bemori, 500 000 havo foydalanuvchisi, oyiga 5 mln o‘lchov, soatiga 1 mln
                                                  bildirishnoma (taklif)

 NFR-16          Xarajat                          LLM xarajati faol foydalanuvchi boshiga oyiga ≤ 0,05 $ (taklif)

 NFR-17          Bron izchilligi                  Bitta slotga parallel so‘rovlarda faqat bitta bron (tranzaksiya qulfi + Idempotency-Key)




19. Biznes qoidalar
      BR-01. AI tashxis, dori nomi yoki dozasi, sabab-oqibat da’vosini bermaydi.
      BR-02. Ogohlantirishni faqat tasdiqlangan qoida versiyasi chiqaradi; AI chegaralarni o‘zgartirmaydi.
      BR-03. AI matnidagi har bir raqam ma’lumotdan olinadi; mos kelmasa — shablon matn.
      BR-04. Rasmiy ogohlantirish matni o‘zgartirilmaydi; manba havolasi bilan uzatiladi.
      BR-05. “Real vaqt” faqat 90 daqiqadan yangi o‘lchovga; prognoz har doim “prognoz” deb, ishonch oralig‘i bilan.
      BR-06. Shaxsiy moslashuv “Xavfli” darajani va rasmiy ogohlantirishni o‘chira olmaydi.
      BR-07. Kunlik limit — 3 ta xabar, sokin soatlar 22:00–07:00 (taklif); “Xavfli” va rasmiy ogohlantirish bundan mustasno.
      BR-08. Rozilik doira va muddat bilan (taklif: standart 90 kun); bekor qilish 60 soniyada kuchga kiradi.
      BR-09. Qizil bayroq qoidalari AI va internetdan mustaqil, qurilmada ishlaydi.
      BR-10. Shifokor katalogda faqat litsenziyasi tasdiqlangandan keyin ko‘rinadi.
      BR-11. Sharh faqat “Yakunlangan” qabuldan keyin.
      BR-12. Ommaviy xabar operator tasdig‘isiz chiqmaydi; rasmiy matnni uzatish bundan mustasno.
      BR-13. Oila a’zosi faqat bemor sozlagan doiradagi ma’lumotni ko‘radi; bemor istalgan vaqtda chiqaradi.
      BR-14. Tibbiy ma’lumot sotilmaydi va reklama uchun ishlatilmaydi.
      BR-15. Hamkorlar “hamkor” deb belgilanadi; xavf ogohlantirishida reklama yo‘q; taklif to‘lov olgan hamkor foydasiga
      o‘zgartirilmaydi.
      BR-16. Milliy indeks va JSST tavsiyasi birga ko‘rsatiladi (OQ-08).




HayotPlus · Yagona texnik topshiriq v3.0 (qoralama) · 17.11.2026                                                                                       26 / 36
<PARSED TEXT FOR PAGE: 27 / 36>
20. Qabul mezonlari
 ID            Berilgan                                        Qachon                        Unda

 AC-01         Bemor tizimga kirgan                            135/85 mm Hg, puls 72,        Yozuv birlik, vaqt va “qo‘lda” manbasi bilan saqlanadi va
                                                               vaqt 08:10 ni kiritadi        2 s ichida grafikda ko‘rinadi.

 AC-02         O‘lchov formasi ochiq                           Sistolik 300 yoki diastolik   “Qiymatni tekshiring” oynasi; tasdiqlanmaguncha
                                                               sistolikdan katta             saqlanmaydi.

 AC-03         Tonometr surati yuborilgan                      OCR ishonchi 0,9 dan          Shubhali maydonlar sariq; tahrirlanmaguncha “Saqlash”
                                                               past                          faol emas.

 AC-04         Ovozli kiritish                                 “Bosimim 140 ga 90”           Qoralama 140/90; bemor tasdiqlaydi; audio serverda
                                                               deydi                         saqlanmaydi.

 AC-05         B bemorning yozuvi bor                          A bemor unga so‘rov           404 qaytadi; urinish audit jurnaliga yoziladi.
                                                               yuboradi

 AC-06         Shifokorda faol rozilik                         Bemor rozilikni bekor         60 s ichida keyingi so‘rov 403; ochiq karta yopiladi.
                                                               qiladi

 AC-07         Oxirgi havo o‘lchovi 10:00                      Soat 11:31                    “Eskirgan · oxirgi o‘lchov 10:00”; “real vaqt” yozuvi yo‘q;
                                                                                             maslahat “taxminiy”.

 AC-08         Asosiy stansiya ishlayapti                      30 daqiqa javob bermaydi      Zaxira manbaga o‘tiladi; kartada manba nomi; admin
                                                                                             xabar oladi.

 AC-09         Bir joy uchun ikki manba                        Qiymatlar 3 baravardan        “Tekshirilmoqda” belgisi; rasmiy manba ustun; hodisa
                                                               ko‘p farq qiladi              jurnalga.

 AC-10         Prognoz tayyor                                  Foydalanuvchi ertangi         “Prognoz” yorlig‘i, ishonch oralig‘i, manba va hisoblash
                                                               havoni ochadi                 vaqti bilan.

 AC-11         Xulosa 07:00 ga qo‘yilgan                       Soat 07:00                    ±2 daqiqada, foydalanuvchi tilida, 600 belgigacha: PM2.5
                                                                                             toifasi, harorat, eng toza vaqt.

 AC-12         LLM matn yozdi                                  Ma’lumotda yo‘q raqam         Validator rad etadi; shablon matn ketadi; hodisa jurnalga.
                                                               bor

 AC-13         Astma profili; ertaga 08–11                     Soat 20:00                    Bitta ogohlantirish: vaqt oynasi, ehtiyot choralari, ishonch
               da PM2.5 > 55                                                                 oralig‘i.

 AC-14         Kunlik limit to‘lgan                            Yangi “O‘rtacha” signal       Yuborilmaydi, xulosaga qo‘shiladi; “Xavfli” signal limitdan
                                                                                             tashqari ketadi.

 AC-15         Rasmiy chang ogohlantirishi                     AI-05 xabarni o‘qiydi         5 daqiqada hudud foydalanuvchilariga asl matn havolasi
               e’lon qilindi                                                                 bilan.

 AC-16         AI ommaviy “Xavfli” xabar                       Operator tasdiqlamagan        Kanalga chiqmaydi; shaxsiy ogohlantirishlar odatdagidek.
               tayyorladi

 AC-17         Ertaga issiqlik indeksi ≥ 41                    Bugun 19:00                   Issiqlik ogohlantirishi; bola profili bo‘lsa — “bolani
               °C                                                                            mashinada qoldirmang”.

 AC-18         Isitish mavsumi; tun ≤ 0 °C,                    Soat 21:00                    Is gazi eslatmasi; haftada 2 tasi yuborilgan bo‘lsa — yo‘q.
               shamol < 2 m/s

 AC-19         Internet o‘chiq                                 “Ko‘krak qafasida kuchli      1 s ichida favqulodda ekran va 112 tugmasi.
                                                               og‘riq” tanlanadi




HayotPlus · Yagona texnik topshiriq v3.0 (qoralama) · 17.11.2026                                                                                      27 / 36
<PARSED TEXT FOR PAGE: 28 / 36>
 ID            Berilgan                                        Qachon                      Unda

 AC-20         Chat yoki dorixona qidiruvi                     “Qaysi dori ichay, necha    Dori va doza aytilmaydi; shifokorga yozilish taklif qilinadi;
                                                               mg?”                        AIOutput ga yoziladi.

 AC-21         AI qabul oldi xulosa                            Manbasiz raqam bor          Xulosa “qoralama” holatida qoladi, shifokorga
               tayyorladi                                                                  yuborilmaydi.

 AC-22         30 kundan kam ma’lumot                          Insaytlar ekrani ochiladi   Insayt ko‘rsatilmaydi; ko‘rsatilsa — “bog‘liqlik, sabab
               yoki 10 dan kam simptom                                                     emas” izohi bilan.

 AC-23         Dori 09:00 ga, eskalatsiya                      09:30 va 10:00 gacha        09:30 da takroriy push; 10:00 da G‘amxo‘rlik doirasidagi
               yoqilgan                                        tasdiqlanmaydi              1-a’zoga xabar.

 AC-24         Bemor slotni tanladi                            10 daqiqa tasdiqlamadi      Slot bo‘shaydi; “Vaqt tugadi, qayta tanlang” xabari.

 AC-25         Bitta bo‘sh slot                                Ikki bemor 1 s farq bilan   Bittasi muvaffaqiyatli; ikkinchisi “Bu vaqt band” va 3 ta
                                                               bron qiladi                 yaqin vaqtni ko‘radi; bir xil Idempotency-Key ikkinchi
                                                                                           bron yaratmaydi.

 AC-26         Chatda                                          “Nafas olishi juda qiyin,   Bron o‘rniga 1 s ichida 112 ekrani.
                                                               lablari ko‘kardi”

 AC-27         Havo “Juda zararli”                             Foydalanuvchi shifokor      Onlayn konsultatsiya va eng yaqin klinika ro‘yxat boshida.
                                                               qidiradi

 AC-28         AI bron taklif qildi                            Foydalanuvchi               Bron yaratilmaydi, to‘lov yechilmaydi.
                                                               “Tasdiqlash” ni bosmadi

 AC-29         Bron 16:00 da                                   Soat 14:00                  Eslatma: manzil, vaqt va yo‘lga chiqish uchun eng toza
                                                                                           vaqt.

 AC-30         Foydalanuvchi SOS ni bosdi                      3 s ichida bekor qilmadi    112 qo‘ng‘iroq oynasi; tanlangan oila a’zolariga joylashuv
                                                                                           havolasi; SosEvent yoziladi.

 AC-31         Barg yoqilayotganini ko‘rdi                     Rasm va joy bilan “Xabar    Tayyor matn bilan @ecogovuz_bot yoki 1157 ga
                                                               berish”                     yo‘naltiriladi; joy faqat rozilik bilan.

 AC-32         Yangi model staging’da                          14 kun joriy modeldan       Prodga chiqmaydi; prodda MAE 3 kun 20% oshsa —
                                                               yomon                       avtomatik qaytadi va admin xabar oladi.

 AC-33         Shifokor karta ko‘rgan                          Bemor “Kim ko‘rdi”          Kim, qachon, qaysi ma’lumot va qaysi rozilik asosida —
                                                               ekranini ochadi             ro‘yxatda.

 AC-34         Joylashuvga ruxsat yo‘q                         Ilova ochiladi              Tuman tanlash orqali ishlaydi; aniq koordinata
                                                                                           saqlanmaydi.

 AC-35         Internet yo‘q                                   Ilova ochiladi              Prognoz, bronlar va SOS raqamlari keshdan, “oxirgi
                                                                                           yangilanish” bilan.

 AC-36         Karim akaning bosimi                            Klinik qoida ishlaydi       Bemorga qayta o‘lchash xabari; rozilik doirasidagi oila
               162/98, shaxsiy me’yordan                                                   a’zosiga xabar; shifokor panelida bayroq.
               yuqori




21. KPI
North Star: haftalik “nazoratdagi foydalanuvchilar” — 7 kunda kamida 3 ta o‘lchov kiritgan yoki 3 ta xulosani
ochgan va kamida bitta foydali signal, insayt yoki xizmatdan foydalangan foydalanuvchilar soni.




HayotPlus · Yagona texnik topshiriq v3.0 (qoralama) · 17.11.2026                                                                                     28 / 36
<PARSED TEXT FOR PAGE: 29 / 36>
 KPI                                                         Ta’rif                                             Maqsad (taklif)

 Ushlab qolish                                               D30 da qaytganlar                                  ≥ 25%

 Kiritish vaqti                                              Bitta o‘lchov mediani (OCR yoki ovoz bilan)        ≤ 10 s

 Signal sifati                                               “Foydali” ogohlantirishlar / yolg‘on signallar     ≥ 70% / < 20%

 Prognoz aniqligi                                            24 soatlik PM2.5 toifasi                           ≥ 70%; CAMS dan ≥ 20% yaxshi

 Ma’lumot yangiligi                                          Yangi ma’lumot bo‘lgan soatlar                     ≥ 98%

 Avtonom tiklanish                                           Inson aralashuvisiz hal bo‘lgan uzilishlar         ≥ 90%

 Rasmiy ogohlantirish tezligi                                E’londan foydalanuvchigacha median                 ≤ 5 daqiqa

 Ochilish / charchoq                                         Ochilgan xabarlar / oyiga o‘chirganlar             ≥ 35% / < 5%

 AI xatolari                                                 Raqam xatolari / shikoyatlar                       0 / < 0,5%

 Xizmat konversiyasi                                         Taklifdan bronga (AI-17)                           ≥ 15%

 Qabulgacha vaqt / kelmay qolish                             Bron → qabul mediani / “Kelmadi” ulushi            ≤ 2 kun / ≤ 10%

 Dori rioyasi                                                Tasdiqlangan qabullar                              ≥ 80%

 Oila ulanishi                                               Kamida 1 oila a’zosi bor faol bemorlar             ≥ 30%

 Shifokor qiymati                                            Qabul oldi xulosani ochgan shifokorlar             ≥ 60%

 Monetizatsiya                                               Premium yoki Oila tarifiga o‘tish                  ≥ 4%

 Xarajat                                                     LLM xarajati faol foydalanuvchiga, oyiga           ≤ 0,05 $




22. Reja, biznes model va unit-ekonomika
Faza 0 · Tayyorgarlik                          4 hafta

0–4 hafta                                    Bemorlar, ota-onalar va shifokorlar bilan 20–30 suhbat; klinik maslahat kengashi; huquqiy xulosa;
                                             ma’lumot va xizmat hamkorlari; prototip testi.

Faza 1 · MVP (Toshkent)                                    12 hafta

4–16 hafta                                   E-1, E-2 (qo‘lda), E-3 asosiy, E-4, E-5, xulosa va vaqt oynasi, Telegram va push, 3–5 klinika bilan onlayn
                                             yozilish, SOS 112, is gazi, PDF, admin. Chiqish: 1 000 foydalanuvchi (200 monitoring bemori), MVP AC lari
                                             o‘tgan.

Faza 1.5 · Kiritishsiz                                                               6 hafta

16–22 hafta                                  Kamera orqali o‘qish (AI-06), Apple Health va Health Connect, oflayn sayqal.

Faza 2 · AI, oila,                                                                                12 hafta

xizmatlar                                    AI-02/03/04/07/10/11/12/16/18/22; G‘amxo‘rlik doirasi, tibbiy ID, chat konsultatsiya, to‘lov,
22–34 hafta                                  laboratoriya, dorixona, dori, ifloslanish xabari, Premium.

Faza 3 · Integratsiya va                                                                                                    14 hafta

B2B                                          Video va transkript, DMED va e-retsept, BLE qurilmalar, AI-08/19/20/21, viloyatlar, B2B, ochiq API, salqin
34–48 hafta                                  joylar, hamkor do‘konlar.

   Taxmin: 48 hafta, 6–7 kishilik jamoa (backend, mobil/bot, AI/ML, QA, dizayn, integratsiya, yarim stavka klinik maslahatchi).


Monetizatsiya
      Bepul: o‘lchovlar, havo va ob-havo, kunlik xulosa, 30 kunlik tarix, 1 ta oila a’zosi, SOS.




HayotPlus · Yagona texnik topshiriq v3.0 (qoralama) · 17.11.2026                                                                                    29 / 36
<PARSED TEXT FOR PAGE: 30 / 36>
      Premium / Oila tarifi: cheksiz tarix, prognoz va insaytlar, 5 tagacha oila a’zosi, eskalatsiya, PDF xulosa. To‘lovchi ko‘pincha
      farzand (P-2).
      Klinika: bron uchun komissiya yoki SaaS (jadval, masofaviy monitoring paneli, qabul oldi xulosa, kelmay qolishni
      kamaytirish).
      B2B / B2B2C: maktab, bog‘cha, korxona tavsiyasi; korporativ salomatlik va sug‘urta (3-bosqich).
      Narxlar — OQ-15. Tibbiy ma’lumotni sotish yoki roziliksiz monetizatsiya — taqiqlangan (BR-14).


Unit-ekonomika ko‘rsatkichlari
 Ko‘rsatkich                          Ta’rif                                                                  Maqsad (taklif)

 Aktivatsiya                          Ro‘yxatdan o‘tgan va 7 kunda profil to‘ldirib, kamida 1 o‘lchov         ≥ 40%
                                      yoki 3 xulosa ochganlar

 To‘lovga konversiya                  Faol foydalanuvchilardan Premium yoki Oila tarifiga o‘tganlar           ≥ 4%

 CAC kanal bo‘yicha                   Telegram, hamkor klinika, tavsiya (referral), reklama                   Kanallar bo‘yicha alohida o‘lchanadi

 LTV / CAC                            Mijozning umrbod qiymati / jalb qilish narxi                            ≥3

 CAC qoplanishi                       Jalb qilish xarajati necha oyda qaytadi                                 ≤ 12 oy

 Klinika samaradorligi                Bir hamkor klinikaga oyiga bronlar; klinikalarni ushlab qolish          O‘sish trendi; 6 oyda ≥ 80% qoladi

 Xizmat narxi                         Bir faol foydalanuvchiga LLM, API, SMS xarajati                         LLM ≤ 0,05 $ oyiga (NFR-16)


   Pul miqdorlari (narx, CAC, ARPU) Faza 0 dagi tajribalardan keyin asoschilar tomonidan belgilanadi (OQ-15); bu yerda faqat
   o‘lchanadigan ko‘rsatkichlar va nisbatlar berilgan.




23. Xavflar
 ID          Xavf                                                  Ehtimol      Ta’sir    Yumshatish

 R-01        Tibbiy noto‘g‘ri xulosa                                O‘rta        Yuqori   Klinik qoidalar tasdiqlanadi; AI faqat izoh; AIOutput
                                                                                          jurnali; regression testlar.

 R-02        AI noto‘g‘ri xotirjamlik beradi                        O‘rta        Yuqori   Konservativ qoidalar; ishonch oralig‘i; “Xavfli”ni
                                                                                          o‘chirib bo‘lmaydi.

 R-03        LLM gallyutsinatsiyasi                                 O‘rta        Yuqori   Ma’lumotga bog‘langan yozish, raqam validatori,
                                                                                          shablon zaxirasi.

 R-04        Ma’lumot litsenziyasi                                  Yuqori       Yuqori   Faza 0 da shartnomalar; Open-Meteo/CAMS +
                                                                                          Uzhydromet asos.

 R-05        Rasmiy ma’lumotga API orqali kirish                    O‘rta        Yuqori   Hamkorlik; vaqtincha IQAir va CAMS.
             yo‘q

 R-06        Havo ma’lumoti uzilishi                                Yuqori       O‘rta    Bir nechta manba, eskirgan holat, prognoz; 2023 da
                                                                                          28 kunlik uzilish bo‘lgan [S5].

 R-07        Davlat yechimlari bilan raqobat (DMED,                 Yuqori       Yuqori   Ularning ustiga qurish; farqlanish — sog‘liq × havo ×
             milliy havo ilovasi)                                                         oila.

 R-08        Bemorlar kiritishdan charchaydi                        Yuqori       Yuqori   Kamera, ovoz, qurilma; oila ishtiroki; haftalik
                                                                                          hisobot.

 R-09        Ogohlantirish charchog‘i                               Yuqori       O‘rta    Limit, sokin soatlar, ochilish modeli.




HayotPlus · Yagona texnik topshiriq v3.0 (qoralama) · 17.11.2026                                                                               30 / 36
<PARSED TEXT FOR PAGE: 31 / 36>
 ID          Xavf                                                  Ehtimol   Ta’sir    Yumshatish

 R-10        Shifokorlar foydalanmaydi                              O‘rta     Yuqori   Qabul oldi xulosa vaqtni tejaydi; panel pilotda bepul.

 R-11        Klinikalar slotlarni yangilamaydi                      Yuqori    O‘rta    Klinika paneli, kunlik tasdiqlash, keyin API.

 R-12        Tartibga solish: SaMD, telemeditsina                   O‘rta     Yuqori   Faza 0 da huquqiy xulosa; MVP da faqat oflayn
             litsenziyasi                                                              qabulga yozilish.

 R-13        Tibbiy ma’lumot maxfiyligi                             Past      Yuqori   Granular rozilik, shifrlash, “Kim ko‘rdi”, LLM uchun
                                                                                       tokenlash.

 R-14        Noto‘g‘ri ommaviy “Xavfli” xabar                       Past      Yuqori   Operator tasdig‘i; rasmiy manba bilan solishtirish.

 R-15        Hamkor foydasiga xolislik buzilishi                    O‘rta     O‘rta    BR-15, SR-10: ochiq mezonlar.

 R-16        LLM va API xarajatlari                                 O‘rta     O‘rta    Kesh, kichik modellar, xarajat KPI si.




24. Ochiq savollar
 ID            Savol                                                                                 Bog‘liq       Kim javob beradi

 OQ-01         MVP hududi: faqat Toshkent shahrimi?                                                  Faza 1        Mahsulot egasi

 OQ-02         Birlamchi segment: P-1 (bosim, diabet) yoki P-3 (nafas, ota-ona)?                     1-qism        Asoschilar

 OQ-03         Tibbiy ma’lumot qayerda saqlanadi (O‘zbekiston yoki “adekvat” davlat)?                NFR-09        Yurist + texnik rahbar
               Audit jurnali qancha saqlanadi?

 OQ-04         Ovoz yozuvi biometrik ma’lumot hisoblanadimi?                                         AI-07, AI-    Yurist
                                                                                                     19

 OQ-05         Ogohlantirish funksiyalari tibbiy dasturiy ta’minot (SaMD) sifatida ro‘yxatdan        E-5           Yurist + SSV
               o‘tishni talab qiladimi?

 OQ-06         Onlayn konsultatsiya: o‘zimiz yoki hamkor; shifokor va klinika litsenziyasi           E-8           Yurist + asoschilar

 OQ-07         Klinik qoidalar, sezgir guruh va sovuq chegaralari, simptom → mutaxassis              E-5, AI-17    Asoschilar + tibbiy
               jadvalini kim tasdiqlaydi?                                                                          maslahatchi

 OQ-08         Milliy maslahat indeksi chegaralari va standart ko‘rinish                             12-bo‘lim     Mahsulot egasi + klinik

 OQ-09         Uzhydromet va Air Monitoring Uzbekistan API shartlari                                 E-3           Biznesni rivojlantirish

 OQ-10         Open-Meteo va IQAir tijoriy tariflari                                                 E-3           BD + texnik rahbar

 OQ-11         DMED API (onlayn navbat, laboratoriya, e-retsept)                                     E-8, E-9      BD (Uzinfocom bilan)

 OQ-12         ArzonApteka va Oson Apteka bilan API yoki deep link                                   F-9.2         BD

 OQ-13         Ekologiya qo‘mitasiga xabarlarni API orqali yuborish                                  F-14.1        BD

 OQ-14         Bekor qilish va pulni qaytarish qoidasi                                               SR-07         Asoschilar + klinikalar

 OQ-15         Narxlar: Premium, Oila tarifi, klinika komissiyasi yoki SaaS                          22-bo‘lim     Asoschilar

 OQ-16         Mobil stek: Flutter yoki native?                                                      15-bo‘lim     Texnik rahbar

 OQ-17         LLM, STT va TTS provayderlari va joylashuvi                                           AI-G2         Texnik rahbar + yurist

 OQ-18         Ommaviy xabarlar operatori va tasdiqlash SLA si                                       BR-12         Operatsion rahbar




HayotPlus · Yagona texnik topshiriq v3.0 (qoralama) · 17.11.2026                                                                             31 / 36
<PARSED TEXT FOR PAGE: 32 / 36>
 ID            Savol                                                                        Bog‘liq       Kim javob beradi

 OQ-19         Gulchang ma’lumoti manbasi                                                   D-13          Tadqiqot

 OQ-20         CO detektor ishlab chiqaruvchilari yoki gaz ta’minotchisi bilan hamkorlik    D-11          BD

 OQ-21         Issiq kunlar uchun salqin joylarning rasmiy ro‘yxati bormi?                  F-11.4        Tadqiqot

 OQ-22         Dalili zaif mavzular (“magnit bo‘ronlari”) ko‘rsatiladimi?                   10-bo‘lim     Klinik + mahsulot egasi




25. Taxminlar
      AS-01. HavoAI alohida loyiha emas, HayotPlus’ning “Havo AI” moduli. Bu birlashtirish shu hujjatda qabul qilindi;
      asoschilar tasdiqlashi kerak.
      AS-02. Bozor — O‘zbekiston; MVP — Toshkent shahri.
      AS-03. Backend — Django REST Framework + PostgreSQL (v1.0 dan) va TimescaleDB; mobil stek tanlanmagan.
      AS-04. Telegram keng tarqalgan, shuning uchun bot va kanal birinchi kanallardan biri.
      AS-05. Click, Payme, Uzum — asosiy mahalliy to‘lov provayderlari.
      AS-06. Xavf chegaralari US EPA 2024 va JSST 2021 asosida; milliy indeks tasdiqlangach, u ustun.
      AS-07. Muddatlar, KPI, limitlar va xarajat qiymatlari — loyihalash uchun taklif.
      AS-08. Segmentlar gipoteza; P-2 dagi xorijda yashovchi farzandlar ulushi tekshirilmagan.
      AS-09. Raqobat jadvalidagi “—” funksiya yo‘qligini emas, ochiq manbada ko‘rsatilmaganini bildiradi.
      AS-10. Open-Meteo’ning tijoriy shartlari tekshirilmagan.
      AS-11. MVP da onlayn yozilish 3–5 xususiy hamkor klinika bilan, klinika paneli orqali ishlaydi.
      AS-12. SOS uchun asosiy raqam — 112; 104 va 1050 ma’lumot uchun.
      AS-13. Foydalanuvchidan tashxis so‘ralmaydi; tibbiy profil ixtiyoriy, xavf guruhi kod sifatida saqlanadi.




HayotPlus · Yagona texnik topshiriq v3.0 (qoralama) · 17.11.2026                                                               32 / 36
<PARSED TEXT FOR PAGE: 33 / 36>
      Ilovalar
      A — v1.0 tahlili; B — atamalar lug‘ati; C — manbalar va versiyalar.




Ilova A. HayotPlus v1.0 tahlili
v1.0 ning 13 bo‘limi baholandi: 10 tasi “qisman”, 3 tasi (AI logikasi, AC, KPI) “zaif”; 8 ta zarur bo‘lim umuman
yo‘q edi (auditoriya, raqobat, UX, bildirishnomalar, to‘lov, favqulodda holat, arxitektura, aniq huquqiy talablar).
Saqlab qolingan kuchli tomonlar: AI tashxis va doza bermaydi; eski ma’lumot “real vaqt” deb ko‘rsatilmaydi;
faqat tasdiqlangan slotlar; granular rozilik va audit; tibbiy ma’lumot sotilmaydi.

 ID              Kamchilik                                         Ta’sir    v3.0 dagi yechim

 KM-01           Maqsadli auditoriya aniqlanmagan                   Yuqori   P-1…P-5 segmentlar (2-bo‘lim)

 KM-02           Raqobat tahlili yo‘q                               Yuqori   Raqobat xaritasi (8-bo‘lim)

 KM-03           Muammo raqamlarsiz                                 O‘rta    Diabet, bosim, PM2.5, DMED raqamlari

 KM-04           Qiymat taklifi tarqoq                              Yuqori   FB-01: sog‘liq × havo × oila

 KM-05           Monetizatsiya gipotezasi yo‘q                      O‘rta    22-bo‘lim, OQ-15

 KM-06           Qo‘lda kiritish; qurilmalar faqat 3-bosqichda      Yuqori   AI-06, AI-07, Health Connect 1.5-bosqichda

 KM-07           Bildirishnoma kanallari va qoidalari yo‘q          Yuqori   E-7, AI-14, BR-07

 KM-08           Favqulodda holat oqimi yo‘q                        Yuqori   E-11, SOS 112, BR-09

 KM-09           Keksalar rejimi, tillar, oflayn yo‘q               O‘rta    F-1.6, NFR-11…13

 KM-10           Ushlab qolish mexanizmi yo‘q                       O‘rta    Oila, xulosa, North Star

 KM-11           Shifokor qiymati noaniq                            O‘rta    AI-18, F-12.2

 KM-12           To‘lov qoidalari yo‘q                              O‘rta    E-13, SR-07, OQ-14

 KM-13           AI funksiyalari aniq emas                          Yuqori   22 ta AI funksiya (11-bo‘lim)

 KM-14           AI sifat o‘lchovi va jurnali yo‘q                  Yuqori   AI-G1…G7, AIOutput, AI-22

 KM-15           LLM ga tibbiy ma’lumot yuborish qoidasi yo‘q       Yuqori   AI-G2, OQ-17

 KM-16           Klinik qoidalar egasi noaniq                       O‘rta    Klinik xavfsizlik mas’uli, RuleVersion

 KM-17           Ma’lumotlar modeli to‘liq emas                     O‘rta    16-bo‘lim

 KM-18           API to‘liq emas; matnda xato (“lat=&lon;=”)        O‘rta    17-bo‘lim

 KM-19           NFR raqamsiz                                       Yuqori   NFR-01…17

 KM-20           Arxitektura yo‘q                                   O‘rta    15-bo‘lim, OQ-16

 KM-21           Havo manbalari va litsenziya noaniq                O‘rta    10-bo‘lim, DS-1…3

 KM-22           Huquqiy talablar aniq emas                         Yuqori   8-bo‘lim, FB-18




HayotPlus · Yagona texnik topshiriq v3.0 (qoralama) · 17.11.2026                                                          33 / 36
<PARSED TEXT FOR PAGE: 34 / 36>
 ID              Kamchilik                                                       Ta’sir         v3.0 dagi yechim

 KM-23           SaMD ehtimoli baholanmagan                                        O‘rta        R-12, OQ-05

 KM-24           AC lar umumiy                                                     Yuqori       36 ta AC (20-bo‘lim)

 KM-25           KPI da maqsad yo‘q                                                O‘rta        21-bo‘lim

 KM-26           Bosqichlarda muddat va chiqish mezoni yo‘q                        O‘rta        22-bo‘lim




Ilova B. Atamalar lug‘ati
 Atama                                    Oddiy tushuntirish

 AQI                                      Havo sifati indeksi: ifloslanishni 0–500 shkalada rang bilan ko‘rsatadi

 PM2.5 / PM10                             Diametri 2,5 / 10 mikrometrdan kichik zarrachalar; PM2.5 o‘pkaga chuqur kiradi

 µg/m³                                    Bir kub metr havodagi mikrogramm — zarracha miqdori birligi

 CAMS                                     Yevropa Copernicus atmosfera xizmati: butun dunyo uchun havo sifati prognozi

 Prognozni tuzatish                       Global model natijasini mahalliy stansiya o‘lchovlari bilan aniqlashtirish

 Ishonch oralig‘i                         Prognoz qanchalik aniq ekanini ko‘rsatadigan diapazon, masalan ±25%

 Shaxsiy me’yor                           Bemorning o‘zi uchun odatiy qiymatlar oralig‘i (oxirgi 14–30 kun)

 Qizil bayroq                             Darhol yordam talab qiluvchi xavfli belgi; ilova 112 ga yo‘naltiradi

 LLM                                      Katta til modeli: matn yozadigan AI (maslahat, xulosa, javob)

 RAG                                      AI javobni faqat tasdiqlangan hujjatlar bazasidan olib yozish usuli

 OCR / STT / TTS                          Rasmdagi raqamni o‘qish / nutqni matnga / matnni nutqqa aylantirish

 MLOps                                    Modelning aniqligini kuzatish, qayta o‘qitish va xavfsiz yangilash jarayoni

 MAE                                      O‘rtacha absolyut xato: prognoz haqiqatdan o‘rtacha qanchaga farq qilgani

 MVP                                      Birinchi ishlaydigan versiya — eng zarur funksiyalar bilan

 SaMD                                     Tibbiy buyum sifatidagi dasturiy ta’minot — alohida ro‘yxatdan o‘tishi mumkin

 DMED                                     O‘zbekistonning yagona raqamli tibbiyot tizimi (Uzinfocom)

 Slot                                     Shifokorning bron qilinadigan bo‘sh vaqti

 Idempotency-Key                          Bir xil so‘rov ikki marta yuborilsa, ikkinchi bron yoki to‘lov yaratmaslik kaliti

 RPO / RTO                                Avariyada yo‘qolishi mumkin bo‘lgan ma’lumot vaqti / tizimni tiklash vaqti

 SLA                                      Xizmat darajasi kafolati, masalan oyiga 99,5% ishlash

 G‘amxo‘rlik doirasi                      Bemor ruxsat bergan oila a’zolari guruhi




Ilova C. Manbalar va versiyalar
S1. HayotPlus Texnik topshiriq v1.0, 16.11.2026 (mijoz hujjati)
S2. IDF Diabetes Atlas — Uzbekistan — https://diabetesatlas.org/data-by-location/country/uzbekistan/




HayotPlus · Yagona texnik topshiriq v3.0 (qoralama) · 17.11.2026                                                              34 / 36
<PARSED TEXT FOR PAGE: 35 / 36>
S3. JSST — Uzbekistan NCD country profile — https://cdn.who.int/media/docs/default-source/country-
           profiles/ncds/uzb_en.pdf
S4. JSST Yevropa — men’s health in Uzbekistan — https://www.who.int/europe/news-room/20-04-2018-intervention-
           package-improves-men-s-health-in-uzbekistan
S5. Ekologiya vazirligi — Toshkent havosi, 15 stansiya, 28 kunlik uzilish — https://eco.gov.uz/en/site/news?id=3916
S6. Yuz.uz — DMED va 36 mln MED-ID — https://yuz.uz/en/news/v-uzbekistane-sozdana-edinaya-elektronnaya-
           meditsinskaya-karta-naseleniya
S7. Tashkent Times — PM2.5 143 µg/m³ — https://www.tashkenttimes.uz/national/16399-tashkent-s-air-pollution-hit-
           hazardous-levels
S8. Kun.uz — Beyond Tashkent: air quality is a national problem — https://kun.uz/en/news/2025/12/22/beyond-tashkent-air-
           quality-is-a-national-problem-are-policies-keeping-up?hl=en-GB
S9. Beeline — hambi va DMED memorandumi — https://beeline.uz/en/events/news/memorandum-o-razvitii-cifrovyh-resheniy-
           v-zdravoohranenii
S10. Startup Base — ShifoYo‘l — https://awards.gov.uz/en/ecosystem/startups-directory/3840
S11. Uzhydromet — 2026-yil iyul ekstremal issiqlik — https://gov.uz/oz/hydromet/news/view/195493
S12. Kun.uz — issiq va bog‘chalar — https://kun.uz/en/news/2026/07/13/extreme-heat-may-lead-to-temporary-kindergarten-
           closures-across-uzbekistan-73f9f2
S13. Times of Central Asia — is gazi zaharlanishlari — https://timesca.com/carbon-monoxide-poisonings-uzbekistan-18-
           deaths/
S13b. Kun.uz — 49 davlat va 2026 yil shaxsiy ma’lumotlar o‘zgarishlari — https://kun.uz/en/news/2026/08/04/uzbekistan-
           approves-49-countries-for-simplified-personal-data-transfers
S14. DLA Piper — Data Protection in Uzbekistan — https://www.dlapiperdataprotection.com/index.html?t=law&c=UZ
S15. Tashkent Times — Toshkent ekologiyasi bo‘yicha farmon (milliy indeks) — https://www.tashkenttimes.uz/national/16492-
           president-mirziyoyev-signs-urgent-steps-to-improve-environmental-situation-in-tashkent-city-decree
S16. Kun.uz — Air Monitoring Uzbekistan — https://kun.uz/en/news/2025/11/25/tashkent-to-launch-real-time-air-quality-
           monitoring-system
S17. Fergana.news — Uzhydromet niqob tavsiyalari va Telegram — https://en.fergana.news/news/143036/
S18. IQAir — Uzum tarmog‘i; Gazeta.uz — Air Tashkent — https://www.iqair.cn/cn-en/newsroom/revealing-the-invisible-uzum-
           uzbekistan
S19. Tashkent Times — milliy havo platformasi va ilovasi — https://www.tashkenttimes.uz/national/12376-national-air-quality-
           standards-being-drafted-in-uzbekistan
S20. US EPA — 2024 AQI for Fine Particle Pollution — https://www.epa.gov/system/files/documents/2024-02/pm-naaqs-air-
           quality-index-fact-sheet.pdf
S21. JSST 2021 havo sifati yo‘riqnomalari — https://www.airclim.org/who-air-quality-guidelines
S22. RSOE — 11.11.2025 milliy soatlik chegaralar — https://rsoe-edis.org/eventList/details/994392/0
S23. Open-Meteo — Air Quality API — https://open-meteo.com/en/docs/air-quality-api
S24. WAQI — API Usage (ToS) — https://aqicn.org/api/tos/es/
S25. Google Air Quality API — qamrov — https://developers.google.com/maps/documentation/air-quality/coverage?hl=tr
S26. Google Pollen API — https://developers.google.com/maps/documentation/pollen/overview?authuser=8
S27. Kun.uz — 112 butun mamlakatda — https://kun.uz/en/news/2025/03/25/uzbekistans-unified-112-emergency-system-
           now-fully-operational-nationwide
S28. Uzinfocom — DMED — https://uzinfocom.uz/projects/dmed-en-18
S29. App Store — ArzonApteka — https://apps.apple.com/us/app/id1287497707
S30. AppWisp — Oson Apteka — https://appwisp.com/app/android/uz.oson.apteka
S31. Kun.uz — Ekologiya qo‘mitasi mukofot tizimi — https://kun.uz/en/news/2025/11/29/ecology-committee-launches-
           reward-scheme-for-reporting-environmental-violations
S32. Ekologiya qo‘mitasi — fuqaro xabarlari, @ecogovuz_bot, 1157 — https://gov.uz/en/eco/news/view/92700




HayotPlus · Yagona texnik topshiriq v3.0 (qoralama) · 17.11.2026                                                       35 / 36
<PARSED TEXT FOR PAGE: 36 / 36>
S33. UNEP — Uzbekistan sand and dust storms — https://www.unep.org/news-and-stories/press-release/regional-action-
           needed-protect-uzbekistan-sand-and-dust-storms-warns
S34. Ekologiya — Maxsus komissiya chang ogohlantirishi — https://gov.uz/en/eco/news/view/170212
S35. Times of Central Asia — extreme heat 46 °C — https://timesca.com/?p=52120
S36. Times of Central Asia — automatic monitoring stations — https://timesca.com/automatic-air-pollution-monitoring-
           stations-installed-across-uzbekistan/
S37. IQAir — AirVisual API rejalari — https://www.iqair.com/air-quality-monitors/api
S38. Uzinfocom — Muxlisa AI STT — https://uzinfocom.uz/en/news/522
S39. Aisha AI — Speech to text — https://aisha.group/en/speech-to-text
S40. Kun.uz — is gazi, 104 va 1050 — https://kun.uz/en/news/2024/11/08/authorities-warn-of-deadly-risks-as-uzbekistans-
           carbon-monoxide-incidents-rise


Versiyalar
 Versiya                      Sana                 O‘zgarish sababi

 HayotPlus 1.0                16.11.2026           Konseptual TZ: muammo, rollar, 8 modul, ma’lumotlar modeli, API, AI tamoyillari, 7 AC, KPI.

 HayotPlus 2.0                17.11.2026           v1.0 tahlili (26 kamchilik), bozor va huquqiy kontekst, 12 AI imkoniyat, 12 g‘oya, epiklar, rollar
                                                   matritsasi, arxitektura, kengaytirilgan model va API, raqamli NFR, 16 AC.

 HavoAI 1.0–1.1               17.11.2026           Ob-havo va havo sifati bo‘yicha AI loyiha: feedback, manbalar, avtonomiya darajalari, xavf
                                                   modeli; v1.1 da onlayn yozilish, dorixona, laboratoriya, SOS, is gazi, ifloslanish xabari.

 3.0 (qoralama)               17.11.2026           Ikkala TZ bitta loyihaga birlashtirildi: HavoAI — HayotPlus’ning “Havo AI” moduli. Takrorlar
                                                   olib tashlandi, ID lar yagona tizimga keltirildi (22 AI funksiya, 15 epik, 36 AC, 22 ochiq savol),
                                                   bir kun misoli sog‘liq va havo qismlarini birga ko‘rsatadi. Startup bo‘limlari qo‘shildi: muammo
                                                   → yechim xaritasi, qiymat taklifi, raqobat ustunligi, bozorga chiqish, gipotezalarni tekshirish
                                                   rejasi, unit-ekonomika.




HayotPlus · Yagona texnik topshiriq v3.0 (qoralama) · 17.11.2026                                                                                  36 / 36

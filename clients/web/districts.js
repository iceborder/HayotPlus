export const districts = [
  ['bektemir','Бектемир','Bektemir','Бектемир'],
  ['chilonzor','Чиланзар','Chilonzor','Чилонзор'],
  ['mirobod','Мирабад','Mirobod','Миробод'],
  ['mirzo-ulugbek','Мирзо-Улугбек','Mirzo Ulug‘bek','Мирзо Улуғбек'],
  ['olmazor','Алмазар','Olmazor','Олмазор'],
  ['sergeli','Сергели','Sergeli','Сергели'],
  ['shayxontohur','Шайхантахур','Shayxontohur','Шайхонтоҳур'],
  ['uchtepa','Учтепа','Uchtepa','Учтепа'],
  ['yakkasaroy','Яккасарай','Yakkasaroy','Яккасарой'],
  ['yangihayot','Янгихаёт','Yangihayot','Янгиҳаёт'],
  ['yashnobod','Яшнабад','Yashnobod','Яшнобод'],
  ['yunusobod','Юнусабад','Yunusobod','Юнусобод'],
];

const columns = { ru: 1, "uz-Latn": 2, "uz-Cyrl": 3, en: 2 };
export const districtLabelColumn = locale => columns[locale] ?? columns.ru;

const TEXT: Record<string, { az: string; en: string; ru: string }> = {
  "invalid name": {
    az: "Ad ən azı 2 hərf olmalıdır.",
    en: "Enter a name of at least 2 characters.",
    ru: "Введите имя не короче 2 символов.",
  },
  "invalid phone": {
    az: "Telefon nömrəsi düzgün deyil.",
    en: "The phone number is not valid.",
    ru: "Номер телефона неверный.",
  },
  "notes too long": {
    az: "Qeyd çox uzundur.",
    en: "The note is too long.",
    ru: "Заметка слишком длинная.",
  },
  "order type disabled": {
    az: "Bu sifariş növü aktiv deyil.",
    en: "This order type is not enabled.",
    ru: "Этот тип заказа выключен.",
  },
  "orders disabled": {
    az: "Sifariş qəbulu hazırda bağlıdır.",
    en: "Orders are currently closed.",
    ru: "Заказы сейчас закрыты.",
  },
  "table number required": {
    az: "Masa nömrəsi lazımdır.",
    en: "A table number is required.",
    ru: "Нужен номер стола.",
  },
  "invalid items": {
    az: "Sifariş tərkibi düzgün deyil.",
    en: "The order contents are not valid.",
    ru: "Состав заказа неверный.",
  },
  "invalid quantity": {
    az: "Miqdar 1 ilə 20 arasında olmalıdır.",
    en: "Quantity must be between 1 and 20.",
    ru: "Количество должно быть от 1 до 20.",
  },
  "unavailable product": {
    az: "Məhsullardan biri artıq mövcud deyil. Sifariş yazılmadı.",
    en: "One of the items is no longer available. The order was not saved.",
    ru: "Одной из позиций больше нет. Заказ не сохранён.",
  },
  "variant required": {
    az: "Seçim etmədən bu məhsulu əlavə etmək olmaz.",
    en: "Choose an option before adding this item.",
    ru: "Сначала выберите вариант.",
  },
  "invalid variant": {
    az: "Seçilmiş variant tapılmadı.",
    en: "The selected option was not found.",
    ru: "Выбранный вариант не найден.",
  },
  "product has no price": {
    az: "Məhsulun qiyməti yoxdur.",
    en: "This item has no price.",
    ru: "У позиции нет цены.",
  },
  "reservations disabled": {
    az: "Rezervasiya hazırda bağlıdır.",
    en: "Reservations are currently closed.",
    ru: "Бронирование сейчас закрыто.",
  },
  "closed day": {
    az: "Bu gün rezervasiya üçün bağlıdır.",
    en: "That day is closed for reservations.",
    ru: "В этот день бронирование закрыто.",
  },
  "blocked date": {
    az: "Bu tarix bağlanıb.",
    en: "That date is blocked.",
    ru: "Эта дата закрыта.",
  },
  "blocked slot": {
    az: "Bu saat mövcud deyil.",
    en: "That time is not available.",
    ru: "Это время недоступно.",
  },
  "inside lead time": {
    az: "Bu saat üçün artıq gecdir.",
    en: "That time is inside the booking lead time.",
    ru: "На это время уже поздно бронировать.",
  },
  "too many guests": {
    az: "Qonaq sayı limitdən çoxdur.",
    en: "The guest count is above the limit.",
    ru: "Слишком много гостей.",
  },
  "slot full": {
    az: "Bu saat doludur.",
    en: "That time is full.",
    ru: "Это время уже занято.",
  },
  "date in past": {
    az: "Tarix düzgün deyil.",
    en: "That date is not valid.",
    ru: "Дата неверная.",
  },
  "reservation not cancellable": {
    az: "Rezervasiya tapılmadı və ya artıq ləğv edilə bilməz.",
    en: "The reservation was not found or can no longer be cancelled.",
    ru: "Бронь не найдена или её уже нельзя отменить.",
  },
  "not staff": {
    az: "Bu əməliyyat yalnız işçi hesabı ilə mümkündür.",
    en: "Only a staff account can do this.",
    ru: "Это доступно только сотруднику.",
  },
  "not manager": {
    az: "Bu əməliyyat üçün idarəçi icazəsi lazımdır.",
    en: "A manager permission is required.",
    ru: "Нужны права менеджера.",
  },
  "not signed in": {
    az: "Əvvəlcə hesaba daxil olun.",
    en: "Sign in first.",
    ru: "Сначала войдите.",
  },
  "phone taken": {
    az: "Bu telefon nömrəsi artıq başqa kartdadır.",
    en: "This phone number already belongs to a card.",
    ru: "Этот телефон уже привязан к карте.",
  },
  "invalid card": {
    az: "Kart kodu tanınmadı.",
    en: "The card code was not recognized.",
    ru: "Код карты не распознан.",
  },
  "no active campaign": {
    az: "Aktiv kampaniya yoxdur. Ştamp yazılmadı.",
    en: "There is no active campaign. No stamp was added.",
    ru: "Нет активной кампании. Печать не добавлена.",
  },
  "purchase below minimum": {
    az: "Məbləğ kampaniyanın minimumundan azdır. Ştamp yazılmadı.",
    en: "The amount is below the campaign minimum. No stamp was added.",
    ru: "Сумма ниже минимума кампании. Печать не добавлена.",
  },
  "already stamped this visit": {
    az: "Bu ziyarət üçün ştamp artıq vurulub.",
    en: "This visit already has a stamp.",
    ru: "За этот визит печать уже поставлена.",
  },
  "duplicate purchase reference": {
    az: "Bu çek nömrəsi artıq istifadə olunub.",
    en: "That receipt reference was already used.",
    ru: "Этот номер чека уже использован.",
  },
  "invalid amount": {
    az: "Məbləğ düzgün deyil.",
    en: "The amount is not valid.",
    ru: "Сумма неверная.",
  },
  "invalid stamp amount": {
    az: "Ştamp sayı düzgün deyil.",
    en: "The stamp amount is not valid.",
    ru: "Количество печатей неверное.",
  },
  "category not eligible": {
    az: "Bu kateqoriya kampaniyaya daxil deyil.",
    en: "That category is not eligible.",
    ru: "Эта категория не участвует.",
  },
  "negative balance": {
    az: "Balans mənfi olardı. Əvvəl açılmış mükafatı həll edin. Tarixçə silinmədi.",
    en: "The balance would become negative. Resolve the unlocked reward first. History was not deleted.",
    ru: "Баланс стал бы отрицательным. Сначала разберите награду. История не удалена.",
  },
  "already reversed": {
    az: "Bu əməliyyat artıq geri alınıb.",
    en: "This transaction was already reversed.",
    ru: "Эта операция уже отменена.",
  },
  "reward not redeemable": {
    az: "Mükafat istifadə üçün hazır deyil.",
    en: "This reward is not ready to redeem.",
    ru: "Эту награду нельзя погасить.",
  },
  "already redeemed": {
    az: "Bu mükafat artıq istifadə olunub.",
    en: "This reward was already redeemed.",
    ru: "Эта награда уже погашена.",
  },
  "token expired": {
    az: "Mükafat kodunun vaxtı bitib. Yenidən kod alın.",
    en: "The reward code expired. Request a new one.",
    ru: "Код награды истёк. Запросите новый.",
  },
  "invalid token": {
    az: "Mükafat kodu tanınmadı.",
    en: "The reward code was not recognized.",
    ru: "Код награды не распознан.",
  },
  "reward expired": {
    az: "Mükafatın müddəti bitib.",
    en: "The reward has expired.",
    ru: "Срок награды истёк.",
  },
  "last owner": {
    az: "Son aktiv sahibkarı söndürmək olmaz.",
    en: "The last active owner cannot be disabled.",
    ru: "Нельзя отключить последнего владельца.",
  },
  "not found": {
    az: "Qeyd tapılmadı.",
    en: "The record was not found.",
    ru: "Запись не найдена.",
  },
  "invalid status": {
    az: "Status düzgün deyil.",
    en: "That status is not valid.",
    ru: "Неверный статус.",
  },
  "example campaign": {
    az: "Nümunə kampaniya ştamp vermir.",
    en: "The example campaign cannot award stamps.",
    ru: "Пример кампании не выдаёт печати.",
  },
};

export function mapError(message: string, lang: "az" | "en" | "ru") {
  const clean = message.replace(/^.*ERROR:\s*/, "").split("\n")[0].trim();
  for (const [key, value] of Object.entries(TEXT)) {
    if (clean.includes(key)) return value[lang];
  }
  return clean || message;
}
